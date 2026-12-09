// Offline support and installing: registers the service worker, offers updates, and keeps the
// browser's install prompt (Android and desktop Chrome/Edge) for our own Install buttons.

import { toast } from './toast.js';

let deferredPrompt = null;
const installListeners = new Set();
export const canPromptInstall = () => !!deferredPrompt;
export const onInstallChange = fn => installListeners.add(fn);
const notifyInstall = () => installListeners.forEach(fn => fn());

addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredPrompt = e;
  notifyInstall();
});
addEventListener('appinstalled', () => {
  deferredPrompt = null;
  notifyInstall();
  toast('Installed. You can open Night Sky Habits from your apps now.');
});

export async function promptInstall() {
  if (!deferredPrompt) return false;
  const e = deferredPrompt;
  deferredPrompt = null;
  e.prompt();
  const { outcome } = await e.userChoice;
  notifyInstall();
  return outcome === 'accepted';
}

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshing) return;
    refreshing = true;
    location.reload();
  });

  navigator.serviceWorker.register('sw.js', { scope: './' }).then(reg => {
    const offer = worker => {
      // Only when a previous version is running: the very first install needs no refresh.
      if (!navigator.serviceWorker.controller) return;
      toast('Updated. Tap to refresh.', {
        action: 'Refresh', duration: 0,
        onAction: () => worker.postMessage('skip-waiting'),
      });
    };
    if (reg.waiting) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); });
    });
    // Look for a new version whenever the app comes back to the screen.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => { /* offline support is a bonus; the app still works without it */ });
}
