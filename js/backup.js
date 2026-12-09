// Export and Import: one JSON file holds every habit and every star.

import { parseBackup, summarize, todayKey } from './store.js';
import { confirmDialog } from './dialog.js';
import { toast } from './toast.js';
import { isIOS } from './platform.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const niceDate = k => (k ? new Date(k + 'T12:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const plural = (n, one, many = one + 's') => `${n.toLocaleString()} ${n === 1 ? one : many}`;

export async function exportBackup(store) {
  const text = JSON.stringify(store.exportData(), null, 2);
  const name = `night-sky-backup-${todayKey()}.json`;
  const file = new File([text], name, { type: 'application/json' });

  // iPad and iPhone: the share sheet offers "Save to Files" (and iCloud Drive), which is the reliable route.
  if (isIOS() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Night Sky Habits backup' });
      store.markExported();
      toast('Backup saved. Keep it somewhere safe, like iCloud Drive.');
    } catch (e) {
      if (e.name !== 'AbortError') downloadFile(file, store);
    }
    return;
  }
  downloadFile(file, store);
}

function downloadFile(file, store) {
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  store.markExported();
  toast(`Backup downloaded as ${file.name}.`);
}

/** Ask for a file, show what it holds, and replace this device's data only after a yes. */
export function importBackup(store) {
  return new Promise(resolve => {
    const input = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' });
    input.addEventListener('change', async () => {
      const f = input.files?.[0];
      if (!f) return resolve(false);
      let parsed;
      try {
        parsed = parseBackup(await f.text());
      } catch (e) {
        await confirmDialog({ title: "That file didn't work", body: `<p>${esc(e.message)}</p><p>Choose a file you made with <b>Export</b>. Its name starts with <code>night-sky-backup</code>.</p>`, confirm: 'OK', cancel: '' });
        return resolve(false);
      }
      const inFile = parsed.summary, here = summarize(store.state);
      const ok = await confirmDialog({
        title: 'Restore this backup?',
        body: `<p class="dlg-file">${esc(f.name)}</p>
          <ul class="dlg-sum">
            <li><b>${plural(inFile.habits, 'habit')}</b>${inFile.archived ? ` and ${plural(inFile.archived, 'archived habit')}` : ''}</li>
            <li><b>${plural(inFile.stars, 'star')}</b>, from ${niceDate(inFile.first)} to ${niceDate(inFile.last)}</li>
          </ul>
          <p>This replaces what's on this device now (${plural(here.habits, 'habit')}, ${plural(here.stars, 'star')}).</p>`,
        confirm: 'Replace with backup',
      });
      if (!ok) return resolve(false);
      store.replaceAll(parsed.state);
      toast(`Backup restored: ${plural(inFile.stars, 'star')} back in your sky.`);
      resolve(true);
    });
    // If the picker is dismissed, browsers fire "cancel" (or nothing); either way nothing changes.
    input.addEventListener('cancel', () => resolve(false));
    input.click();
  });
}
