import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { showOwnCopies } from './lib/photoCopies';
import { PENDING_SALE_KEY, readPendingSale, squareReturnDestination } from './lib/registerSale';

// Ensure standard React instances are available globally for atelier auxiliary modules and staging bar
if (typeof window !== 'undefined') {
  (window as any).React = React;
  (window as any).ReactDOM = ReactDOM;
  (window as any).HookAndChainReact = React;

  const originalError = console.error;
  console.error = (...args: any[]) => {
    if (typeof args[0] === 'string' && args[0].includes('Support for defaultProps will be removed from function components')) {
      return;
    }
    originalError(...args);
  };

  // Automatic Bearer auth token attachment for admin and studio management endpoints
  try {
    const originalFetch = window.fetch ? window.fetch.bind(window) : null;
    if (originalFetch) {
      const interceptedFetch = async function (input: RequestInfo | URL, init?: RequestInit) {
        let url = '';
        if (typeof input === 'string') {
          url = input;
        } else if (input instanceof URL) {
          url = input.toString();
        } else if (input && typeof (input as Request).url === 'string') {
          url = (input as Request).url;
        }

        try {
          const token = sessionStorage.getItem('hc_admin_token');
          if (token && url.startsWith('/api/') && !url.startsWith('/api/public/')) {
            init = init ? { ...init } : {};
            const headers = new Headers(init.headers || {});
            if (!headers.has('Authorization')) {
              headers.set('Authorization', `Bearer ${token}`);
            }
            init.headers = headers;
          }
        } catch (_) {}

        return originalFetch(input, init);
      };

      try {
        Object.defineProperty(window, 'fetch', {
          value: interceptedFetch,
          writable: true,
          configurable: true
        });
      } catch (_) {
        try {
          (window as any).fetch = interceptedFetch;
        } catch (_) {}
      }
    }
  } catch (err) {
    console.warn("Notice: Window fetch interceptor unavailable:", err);
  }
}

function mountApplication() {
  const rootElement = document.getElementById('root');
  if (rootElement) {
    if (!(rootElement as any)._reactRoot) {
      const root = ReactDOM.createRoot(rootElement);
      (rootElement as any)._reactRoot = root;
      root.render(
        <React.StrictMode>
          <App />
        </React.StrictMode>
      );
    }
  } else {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', mountApplication, { once: true });
    } else {
      setTimeout(mountApplication, 20);
    }
  }
}

/**
 * After a sale in the Square app, Square sends the seller back to the shop's front page.
 * When this device has a sale waiting on Square, go on to the register, which saves it.
 */
function goToRegisterAfterSquare(): boolean {
  try {
    const waiting = readPendingSale(window.localStorage.getItem(PENDING_SALE_KEY)) !== null;
    const destination = squareReturnDestination(window.location.pathname, window.location.search, waiting);
    if (destination) {
      window.location.replace(destination);
      return true;
    }
  } catch (_) {}
  return false;
}

showOwnCopies(window);

if (goToRegisterAfterSquare()) {
  // On the way to the register. Should the page somehow stay, show the site instead of a blank screen.
  window.setTimeout(mountApplication, 4000);
} else {
  mountApplication();
}
