declare global {
  interface Window {
    Square?: any;
  }
}

export interface SquareConfig {
  applicationId: string;
  locationId: string;
  environment: string;
  success: boolean;
}

let cachedConfig: SquareConfig | null = null;

export async function fetchSquareConfig(): Promise<SquareConfig> {
  if (cachedConfig) return cachedConfig;
  try {
    const res = await fetch("/api/config/square");
    const data = await res.json();
    cachedConfig = data;
    return data;
  } catch (err: any) {
    throw new Error("Could not retrieve Square payment configuration: " + err.message);
  }
}

export async function loadSquareScript(env: string = "production"): Promise<void> {
  const isSandbox = (env || "").toLowerCase() === "sandbox";
  const scriptUrl = isSandbox
    ? "https://sandbox.web.squarecdn.com/v1/square.js"
    : "https://web.squarecdn.com/v1/square.js";

  if (window.Square) {
    return;
  }

  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src*="squarecdn.com"]`);
    if (existing) {
      if (window.Square) return resolve();
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", (e) => reject(new Error("Failed to load Square Web Payments SDK")));
      return;
    }
    const script = document.createElement("script");
    script.src = scriptUrl;
    script.type = "text/javascript";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Square Web Payments SDK script"));
    document.head.appendChild(script);
  });
}

export async function initializeSquarePayments(): Promise<{ payments: any; config: SquareConfig }> {
  const config = await fetchSquareConfig();
  if (!config.applicationId || !config.locationId) {
    throw new Error("Square credentials (Application ID or Location ID) are missing from studio settings.");
  }
  await loadSquareScript(config.environment);
  if (!window.Square) {
    throw new Error("Square Web Payments SDK is not initialized.");
  }
  const rawPayments = window.Square.payments(config.applicationId, config.locationId);
  const payments = (rawPayments && typeof rawPayments.then === "function")
    ? await rawPayments
    : rawPayments;
  return { payments, config };
}
