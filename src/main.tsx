import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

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

mountApplication();
