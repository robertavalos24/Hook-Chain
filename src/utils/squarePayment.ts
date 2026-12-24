import { within } from '../lib/timeLimit';

declare global {
  interface Window {
    Square?: any;
  }
}

interface SquareConfig {
  applicationId: string;
  locationId: string;
  environment: string;
}

let config: SquareConfig | null = null;
let loading: Promise<void> | null = null;

/** The shop's settings for Square's card form. Only ones that can be used are kept. */
async function squareConfig(): Promise<SquareConfig> {
  if (config) return config;
  const settings = await (await fetch('/api/config/square')).json();
  if (!settings.applicationId || !settings.locationId) throw new Error('The server has no Application ID or Location ID for Square.');
  return (config = settings);
}

/** Puts Square's script in the page, once. One that doesn't load is taken out again, so that the next try starts afresh. */
function loadSquare(environment: string): Promise<void> {
  if (window.Square) return Promise.resolve();
  if (!loading) {
    const tag = document.createElement('script');
    tag.src = `https://${String(environment).toLowerCase() === 'sandbox' ? 'sandbox.' : ''}web.squarecdn.com/v1/square.js`;
    const loaded = new Promise<void>((resolve, reject) => {
      tag.onload = () => resolve();
      tag.onerror = () => reject(new Error('Square’s script didn’t load.'));
    });
    document.head.appendChild(tag);
    loading = within(30_000, loaded).catch((err) => {
      tag.remove();
      loading = null;
      throw err;
    });
  }
  return loading;
}

/** Square's card form and wallet buttons, ready to be put in the page. Throws when they can't be loaded; it can be tried again. */
export async function initializeSquarePayments(): Promise<{ payments: any }> {
  const { applicationId, locationId, environment } = await squareConfig();
  await loadSquare(environment);
  return { payments: await window.Square.payments(applicationId, locationId) };
}
