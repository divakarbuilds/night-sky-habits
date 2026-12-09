// Habits and settings: edit habits, archived habits, backup, sound and motion, install, about.

import { exportBackup, importBackup } from './backup.js';
import { toast } from './toast.js';
import { installTip, isStandalone, isIOS } from './platform.js';
import { canPromptInstall, promptInstall, onInstallChange } from './pwa.js';
import { APP_VERSION, FEEDBACK_URL, BACKUP_NUDGE_DAYS } from './config.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ICON = {
  up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
  archive: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4"/></svg>',
  restore: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5"/></svg>',
  trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
};

export function initHabits(store, { music, parallax }) {
  const ed = $('editor');

  // ---------------- editor ----------------
  function rowHTML(h, i, n) {
    return `<li class="ed-row glass" data-id="${esc(h.id)}">
      <div class="ed-move">
        <button type="button" class="icon-btn" data-act="up" aria-label="Move ${esc(h.name)} up"${i === 0 ? ' disabled' : ''}>${ICON.up}</button>
        <button type="button" class="icon-btn" data-act="down" aria-label="Move ${esc(h.name)} down"${i === n - 1 ? ' disabled' : ''}>${ICON.down}</button>
      </div>
      <label class="ed-name"><span class="sr">Habit name</span>
        <input data-f="name" value="${esc(h.name)}" maxlength="60" autocomplete="off" enterkeyhint="done"></label>
      <label class="ed-time"><span class="sr">Time for ${esc(h.name)}</span>
        <input data-f="time" type="time" value="${esc(h.time || '')}"></label>
      <div class="ed-acts">
        <button type="button" class="icon-btn" data-act="archive" aria-label="Archive ${esc(h.name)}" title="Archive">${ICON.archive}</button>
        <button type="button" class="icon-btn" data-act="delete" aria-label="Delete ${esc(h.name)}" title="Delete">${ICON.trash}</button>
      </div>
    </li>`;
  }

  function renderEditor() {
    const active = store.activeHabits();
    ed.innerHTML = active.length
      ? active.map((h, i) => rowHTML(h, i, active.length)).join('')
      : '<li class="empty">No habits yet. Add your first one below.</li>';
    renderArchived();
  }

  function renderArchived() {
    const arch = store.state.habits.filter(h => h.archived);
    const box = $('archived');
    box.hidden = !arch.length;
    $('archived-count').textContent = arch.length;
    $('archived-list').innerHTML = arch.map(h => `<li class="arch-row" data-id="${esc(h.id)}">
        <span><b>${esc(h.name)}</b><small>${store.starsFor(h.id)} stars, still in your sky</small></span>
        <button type="button" class="btn ghost small" data-act="restore">${ICON.restore}Restore</button>
        <button type="button" class="icon-btn" data-act="delete" aria-label="Delete ${esc(h.name)}" title="Delete">${ICON.trash}</button>
      </li>`).join('');
  }

  const nameOf = id => store.state.habits.find(h => h.id === id)?.name || 'habit';

  function act(kind, id, btn) {
    if (kind === 'up' || kind === 'down') {
      store.moveHabit(id, kind === 'up' ? -1 : 1);
      // keep focus on the moved habit's same button, or its other one at the ends
      const row = ed.querySelector(`.ed-row[data-id="${CSS.escape(id)}"]`);
      const same = row?.querySelector(`[data-act="${kind}"]`);
      (same && !same.disabled ? same : row?.querySelector('[data-act="up"]:not([disabled]), [data-act="down"]:not([disabled])'))?.focus();
    } else if (kind === 'archive') {
      const name = nameOf(id);
      store.setArchived(id, true);
      toast(`Archived “${name}”. Its stars stay in your background sky.`, { action: 'Undo', onAction: () => store.setArchived(id, false) });
    } else if (kind === 'restore') {
      store.setArchived(id, false);
      toast(`“${nameOf(id)}” is back on tonight's list.`);
    } else if (kind === 'delete') {
      const name = nameOf(id);
      const undo = store.deleteHabit(id);
      toast(`Deleted “${name}”. The stars it earned stay lit.`, { action: 'Undo', onAction: undo, duration: 8000 });
    }
  }

  for (const host of [ed, $('archived-list')]) {
    host.addEventListener('click', e => {
      const b = e.target.closest('[data-act]');
      if (b && !b.disabled) act(b.dataset.act, b.closest('[data-id]').dataset.id, b);
    });
  }
  ed.addEventListener('change', e => {
    const f = e.target.dataset.f;
    if (!f) return;
    const id = e.target.closest('[data-id]').dataset.id;
    store.updateHabit(id, { [f]: e.target.value });
    if (f === 'name') e.target.value = nameOf(id);
  });
  ed.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.f === 'name') e.target.blur(); });

  $('add-habit').addEventListener('click', () => {
    const h = store.addHabit();
    const input = ed.querySelector(`.ed-row[data-id="${CSS.escape(h.id)}"] input[data-f=name]`);
    input?.focus();
    input?.select();
  });

  // ---------------- backup ----------------
  function renderBackup() {
    const last = store.state.lastExport;
    const age = last ? (Date.now() - new Date(last)) / 864e5 : Infinity;
    const when = last
      ? new Date(last).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
      : 'never';
    const el = $('backup-status');
    el.innerHTML = `Last backup: <b>${when}</b>${age >= BACKUP_NUDGE_DAYS && store.lifetime() ? '<br><span class="nudge-inline">It has been a while. A fresh backup keeps your sky safe.</span>' : ''}`;
  }
  $('export').addEventListener('click', () => exportBackup(store));
  $('import').addEventListener('click', () => importBackup(store));

  // ---------------- switches: music and tilt ----------------
  const setSwitch = (el, on) => el.setAttribute('aria-checked', String(!!on));
  const musicSwitch = $('music-switch'), tiltSwitch = $('tilt-switch');
  musicSwitch.addEventListener('click', () => toggleMusic());
  tiltSwitch.addEventListener('click', async () => {
    const on = tiltSwitch.getAttribute('aria-checked') !== 'true';
    const result = await parallax.toggleTilt(on);
    setSwitch(tiltSwitch, result);
    if (on && !result) toast('Motion access was not allowed, so the stars stay still.');
  });

  function toggleMusic() {
    const on = !store.state.settings.music;
    store.setSetting('music', on);
    if (on) music.play(); else music.stop();
  }

  // ---------------- install ----------------
  function renderInstall() {
    const el = $('install');
    if (isStandalone()) { el.innerHTML = '<p>Installed on this device. <span class="ok">✓</span></p>'; return; }
    el.innerHTML = canPromptInstall()
      ? '<p>Install Night Sky Habits so it opens like an app and works offline.</p><button type="button" class="btn" id="install-btn">Install app</button>'
      : `<p>${installTip()}</p>`;
    $('install-btn')?.addEventListener('click', promptInstall);
  }
  onInstallChange(renderInstall);

  // ---------------- about ----------------
  const fb = $('feedback');
  if (FEEDBACK_URL) {
    fb.innerHTML = `<a class="btn ghost" href="${esc(FEEDBACK_URL)}" target="_blank" rel="noopener">Send feedback</a>`;
  } else {
    fb.innerHTML = '<span class="placeholder" title="Add the Google Form link in js/config.js">Send feedback: form coming soon</span>';
  }
  $('version').textContent = `Version ${APP_VERSION}`;

  // ---------------- wiring ----------------
  function renderSettings() {
    setSwitch(musicSwitch, store.state.settings.music);
    setSwitch(tiltSwitch, parallax.wantsTilt());
    $('tilt-note').hidden = !isIOS();
  }

  store.onChange(ch => {
    if (ch.type === 'habit-edit') { renderArchived(); return; }    // keep focus in the field being edited
    if (ch.type === 'settings') { renderSettings(); return; }
    if (ch.type === 'backup') { renderBackup(); return; }
    if (ch.type === 'toggle') { renderArchived(); renderBackup(); return; }
    renderEditor(); renderBackup(); renderSettings();
  });

  renderEditor(); renderBackup(); renderSettings(); renderInstall();
  return { toggleMusic };
}

