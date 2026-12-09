// First open: the idea in one screen, how to install on this device, then examples or a backup.

import { importBackup } from './backup.js';
import { installTip } from './platform.js';
import { canPromptInstall, promptInstall, onInstallChange } from './pwa.js';

export function maybeWelcome(store) {
  if (store.state.settings.welcomed) return;

  const w = document.createElement('div');
  w.className = 'welcome';
  w.innerHTML = `<div class="welcome-panel glass" role="dialog" aria-modal="true" aria-labelledby="wl-title">
      <svg class="wl-moon" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="22" fill="#16343b"/><path d="M32 10A22 22 0 0 1 32 54A12 22 0 0 0 32 10Z" fill="#f6e7b8"/></svg>
      <h2 id="wl-title">Welcome to Night Sky Habits</h2>
      <p>Each habit is a star. Tap it when it's done and it lights up. The moon rises a little with every star, and lit stars stay in your sky forever, so a missed day never takes anything away.</p>
      <div class="wl-install" id="wl-install"></div>
      <p class="wl-private">Your habits stay on this device. No account, no tracking.</p>
      <div class="wl-actions">
        <button type="button" class="btn" id="wl-start">Start with example habits</button>
        <button type="button" class="btn ghost" id="wl-import">Import a backup</button>
      </div>
      <p class="wl-small">You can rename, retime or delete the examples any time in <b>Habits</b>.</p>
    </div>`;
  document.body.appendChild(w);
  document.body.classList.add('locked');

  const renderInstall = () => {
    const box = w.querySelector('#wl-install');
    const tip = installTip();
    if (!tip) { box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = canPromptInstall()
      ? '<b>Install it</b><p>So it opens like an app and works offline.</p><button type="button" class="btn ghost small" id="wl-install-btn">Install app</button>'
      : `<b>Install it on this device</b><p>${tip}</p>`;
    box.querySelector('#wl-install-btn')?.addEventListener('click', promptInstall);
  };
  renderInstall();
  onInstallChange(renderInstall);

  const close = () => {
    document.body.classList.remove('locked');
    w.classList.add('out');
    setTimeout(() => w.remove(), 500);
  };
  w.querySelector('#wl-start').addEventListener('click', () => {
    store.setSetting('welcomed', true);   // also saves the example habits for the first time
    close();
  });
  w.querySelector('#wl-import').addEventListener('click', async () => {
    if (await importBackup(store)) close();
  });
  w.querySelector('#wl-start').focus();
}
