import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Tier-1 Google Maps Platform quota & auth failure listener
(window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};
const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  origConsoleError.apply(console, args);
  const msg = args.map((a) => String(a)).join(' ');
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
};

const SW_RELOAD_GUARD_KEY = 'santhitmyay_sw_reloaded_once';

function isPreviewOrEmbedded(): boolean {
  let isInIframe = false;
  try {
    isInIframe = window.self !== window.top;
  } catch {
    isInIframe = true;
  }
  const host = window.location.hostname || '';
  const isPreviewOrLocal =
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host.endsWith('.local') ||
    host.includes('ai.studio') ||
    host.includes('aistudio') ||
    host.startsWith('ais-dev-') ||
    host.startsWith('ais-pre-') ||
    host.endsWith('.scf.usercontent.goog');

  return isInIframe || isPreviewOrLocal;
}

if ('serviceWorker' in navigator) {
  if (!import.meta.env.PROD || isPreviewOrEmbedded()) {
    // Ensure any stale SW is unregistered in dev, iframe, or AI Studio preview
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => {
        registrations.forEach((reg) => {
          void reg.unregister();
        });
      })
      .catch(() => {});
  } else {
    const hadController = Boolean(navigator.serviceWorker.controller);

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController) return;
      try {
        if (sessionStorage.getItem(SW_RELOAD_GUARD_KEY) === '1') return;
        sessionStorage.setItem(SW_RELOAD_GUARD_KEY, '1');
      } catch {
        return;
      }
      window.location.reload();
    });

    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .then((registration) => {
          if (registration.waiting) {
            registration.waiting.postMessage({ type: 'SKIP_WAITING' });
          }
          registration.addEventListener('updatefound', () => {
            const newWorker = registration.installing;
            if (!newWorker) return;
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                newWorker.postMessage({ type: 'SKIP_WAITING' });
              }
            });
          });
          void registration.update().catch(() => {});
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
              void registration.update().catch(() => {});
            }
          });
        })
        .catch(() => {});
    });
  }
}

createRoot(document.getElementById('root')!).render(<App />);
