/**
 * Square POS App Switch and Deep Link Diagnostics Utility
 * Hook & Chain slow-fashion artisan studio custom payment diagnostic suite
 */

export interface DeepLinkDiagnosticReport {
  detectedEnvironment: string;
  isIframe: boolean;
  screenWidth: number;
  screenHeight: number;
  maxTouchPoints: number;
  recommendations: string[];
  iosDeepLink: string;
  androidDeepLink: string;
  timestamp?: string;
  userAgent?: string;
  platform?: string;
}

/**
 * Generate iOS Deep Link Payload (using params wrapper as requested)
 */
export function buildSquareIosDeepLink(params: {
  amountInCents: number;
  clientId: string;
  callbackUrl: string;
  notes: string;
}): string {
  const parameters = {
    amount_money: {
      amount: params.amountInCents,
      currency_code: "USD"
    },
    callback_url: params.callbackUrl,
    client_id: params.clientId,
    version: "1.3",
    notes: params.notes,
    options: {
      supported_tender_types: ["CREDIT_CARD", "SQUARE_GIFT_CARD", "CARD_ON_FILE"]
    }
  };
  const encoded = encodeURIComponent(JSON.stringify(parameters));
  return `square-commerce-v1://payment/create?data=${encoded}`;
}

/**
 * Generate Android Intent Deep Link Payload
 */
export function buildSquareAndroidDeepLink(params: {
  amountInCents: number;
  clientId: string;
  callbackUrl: string;
  notes: string;
}): string {
  return `intent:#Intent;action=com.squareup.pos.action.CHARGE;package=com.squareup;S.com.squareup.pos.CLIENT_ID=${encodeURIComponent(params.clientId)};S.com.squareup.pos.API_VERSION=v2.0;i.com.squareup.pos.TOTAL_AMOUNT=${params.amountInCents};S.com.squareup.pos.CURRENCY_CODE=USD;S.com.squareup.pos.TENDER_TYPES=com.squareup.pos.TENDER_CARD,com.squareup.pos.TENDER_CARD_ON_FILE;S.com.squareup.pos.NOTE=${encodeURIComponent(params.notes)};S.com.squareup.pos.CALLBACK_URL=${encodeURIComponent(params.callbackUrl)};end`;
}

/**
 * Escape Iframe container context if possible, or trigger scheme
 */
export function triggerTopLevelDeepLink(url: string): void {
  try {
    if (window.top && window.top !== window.self) {
      window.top.location.href = url;
    } else {
      window.location.href = url;
    }
  } catch (e) {
    window.location.href = url;
  }
}

/**
 * Perform comprehensive run-time checks on the browser's context
 */
export function runDeepLinkDiagnostics(
  amountInCents: number,
  clientId: string,
  callbackUrl: string,
  notes = "Hook & Chain Square Diagnostic Test"
): DeepLinkDiagnosticReport {
  if (typeof navigator === "undefined" || typeof window === "undefined") {
    return {
      detectedEnvironment: "Unknown Node context",
      isIframe: false,
      screenWidth: 0,
      screenHeight: 0,
      maxTouchPoints: 0,
      recommendations: ["Navigator context unavailable."],
      iosDeepLink: "",
      androidDeepLink: ""
    };
  }

  const ua = navigator.userAgent || "";
  const isIOS = /iPad|iPhone|iPod/i.test(ua) || 
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isIframe = window.self !== window.top;

  let detectedEnvironment = "Desktop PC";
  if (isIOS) detectedEnvironment = "iOS Device (iPhone/iPad)";
  else if (isAndroid) detectedEnvironment = "Android Device";

  const recommendations: string[] = [];

  if (isIframe) {
    recommendations.push(
      "Running inside an iframe container (such as AI Studio preview frame). Browsers block programmatic app switches when sandboxed."
    );
    if (isIOS) {
      recommendations.push(
        "iOS security requires you to tap the Safari Compass icon (🧭) in the bottom right corner of your screen to open Hook & Chain in native Safari for Square App switches."
      );
    } else {
      recommendations.push(
        "On Android Chrome, please copy the URL and open it directly in a full browser tab if auto-launch fails."
      );
    }
  }

  if (!isIOS && !isAndroid) {
    recommendations.push(
      "Tap to Pay via App Switch requires a mobile device with the Square Point of Sale app installed. Please use 'Square Link' on desktop."
    );
  } else {
    recommendations.push(
      "Ensure the 'Square Point of Sale' application is installed on this device and you are logged into your merchant account."
    );
  }

  const iosDeepLink = buildSquareIosDeepLink({
    amountInCents,
    clientId,
    callbackUrl,
    notes
  });

  const androidDeepLink = buildSquareAndroidDeepLink({
    amountInCents,
    clientId,
    callbackUrl,
    notes
  });

  return {
    detectedEnvironment,
    isIframe,
    screenWidth: window.innerWidth || 0,
    screenHeight: window.innerHeight || 0,
    maxTouchPoints: navigator.maxTouchPoints || 0,
    recommendations,
    iosDeepLink,
    androidDeepLink,
    timestamp: new Date().toISOString(),
    userAgent: navigator.userAgent || "",
    platform: navigator.platform || ""
  };
}
