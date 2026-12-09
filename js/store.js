// Data, dates and saving. Everything lives in localStorage on this device.

export const KEY = 'nightsky-v1';
const LEGACY_BACKUP_KEY = 'nightsky-legacy-backup';
export const SCHEMA_VERSION = 2;
export const DAY_START_HOUR = 3; // "today" runs until 3 am

export const EXAMPLE_HABITS = [
  { name: 'Workout', time: '07:00' },
  { name: 'Yoga', time: '07:30' },
  { name: 'Drink 8 glasses of water', time: '13:00' },
  { name: 'Read 10 pages', time: '22:30' },
  { name: 'Phone down by midnight', time: '23:45' },
];

const newId = () => 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export const ymd = d =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** The habit-day a moment belongs to: before 3 am counts as the previous night. */
export function todayKey(now = new Date()) {
  const d = new Date(now);
  d.setHours(d.getHours() - DAY_START_HOUR);
  return ymd(d);
}

/** A Date at noon on the habit-day `offset` days from today (negative = past). */
export function dayFromToday(offset, now = new Date()) {
  const [y, m, d] = todayKey(now).split('-').map(Number);
  return new Date(y, m - 1, d + offset, 12);
}

/** Minutes since 3 am, so 00:30 sorts after 23:00 (it belongs to the same night). */
export function nightMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return (h * 60 + m - DAY_START_HOUR * 60 + 1440) % 1440;
}
export function nowNightMinutes(now = new Date()) {
  return nightMinutes(`${now.getHours()}:${now.getMinutes()}`);
}

export function formatTime(hhmm) {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

function freshState(withExamples) {
  return {
    schemaVersion: SCHEMA_VERSION,
    habits: withExamples ? EXAMPLE_HABITS.map(h => ({ id: newId(), ...h, archived: false })) : [],
    log: {},
    settings: { music: false, tilt: true, welcomed: !withExamples },
    lastExport: null,
  };
}

/** Bring any older or partial shape up to the current schema without losing ticks. */
export function migrate(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const s = freshState(false);
  s.habits = Array.isArray(raw.habits)
    ? raw.habits
        .filter(h => h && h.id)
        .map(h => ({
          id: String(h.id),
          name: String(h.name || 'Untitled').slice(0, 60),
          time: /^\d{2}:\d{2}$/.test(h.time || '') ? h.time : '',
          archived: !!h.archived,
        }))
    : [];
  if (raw.log && typeof raw.log === 'object') {
    for (const [day, ids] of Object.entries(raw.log)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(day) && Array.isArray(ids)) {
        const clean = [...new Set(ids.map(String))];
        if (clean.length) s.log[day] = clean;
      }
    }
  }
  s.settings = { music: false, tilt: true, welcomed: true, ...(raw.settings || {}) };
  s.lastExport = typeof raw.lastExport === 'string' ? raw.lastExport : null;
  return s;
}

export function load() {
  let text = null;
  try { text = localStorage.getItem(KEY); } catch { /* storage blocked */ }
  if (!text) return { state: freshState(true), isNew: true };
  try {
    const raw = JSON.parse(text);
    if (raw && !raw.schemaVersion) {
      // First run after the old single-page version: keep an untouched copy, just in case.
      try { if (!localStorage.getItem(LEGACY_BACKUP_KEY)) localStorage.setItem(LEGACY_BACKUP_KEY, text); } catch {}
    }
    const state = migrate(raw);
    if (state) return { state, isNew: false };
  } catch { /* fall through */ }
  return { state: freshState(true), isNew: true };
}

export function createStore() {
  const { state, isNew } = load();
  const listeners = new Set();
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* full or blocked */ }
  };
  if (!isNew) save(); // write back the migrated shape

  const api = {
    state,
    isNew,
    save,
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    emit(change) { save(); listeners.forEach(fn => fn(change)); },

    activeHabits: () => state.habits.filter(h => !h.archived),
    litIds: day => state.log[day] || [],
    isLit: (id, day) => (state.log[day] || []).includes(id),
    lifetime: () => Object.values(state.log).reduce((n, ids) => n + ids.length, 0),
    starsFor: id => Object.values(state.log).reduce((n, ids) => n + (ids.includes(id) ? 1 : 0), 0),

    /** Light or put out a star. Lit order is kept: it draws the constellation line. */
    toggle(id, day) {
      const ids = state.log[day] || (state.log[day] = []);
      const i = ids.indexOf(id);
      const lit = i < 0;
      if (lit) ids.push(id); else ids.splice(i, 1);
      if (!ids.length) delete state.log[day];
      api.emit({ type: 'toggle', id, day, lit });
      return lit;
    },

    // ----- habits -----
    addHabit(name = 'New habit', time = '21:00') {
      const h = { id: newId(), name, time, archived: false };
      state.habits.push(h);
      api.emit({ type: 'habits' });
      return h;
    },
    /** Rename or retime. Emits "habit-edit" so the editor can keep focus instead of redrawing. */
    updateHabit(id, patch) {
      const h = state.habits.find(x => x.id === id);
      if (!h) return;
      if ('name' in patch) patch.name = String(patch.name).trim().slice(0, 60) || 'Untitled';
      Object.assign(h, patch);
      api.emit({ type: 'habit-edit', id });
    },
    /** Move among active habits by one place (dir -1 up, +1 down). */
    moveHabit(id, dir) {
      const active = api.activeHabits();
      const i = active.findIndex(h => h.id === id), j = i + dir;
      if (i < 0 || j < 0 || j >= active.length) return false;
      const a = state.habits.indexOf(active[i]), b = state.habits.indexOf(active[j]);
      [state.habits[a], state.habits[b]] = [state.habits[b], state.habits[a]];
      api.emit({ type: 'habits' });
      return true;
    },
    setArchived(id, archived) {
      const h = state.habits.find(x => x.id === id);
      if (!h) return;
      h.archived = archived;
      api.emit({ type: 'habits' });
    },
    /** Delete a habit. Its past stars stay in the log, so the sky never loses them. Returns an undo. */
    deleteHabit(id) {
      const i = state.habits.findIndex(x => x.id === id);
      if (i < 0) return () => {};
      const [h] = state.habits.splice(i, 1);
      api.emit({ type: 'habits' });
      return () => {
        if (state.habits.some(x => x.id === h.id)) return;
        state.habits.splice(Math.min(i, state.habits.length), 0, h);
        api.emit({ type: 'habits' });
      };
    },

    setSetting(key, value) {
      state.settings[key] = value;
      api.emit({ type: 'settings', key });
    },

    // ----- backup -----
    exportData() {
      return {
        app: 'night-sky-habits',
        exportedAt: new Date().toISOString(),
        schemaVersion: state.schemaVersion,
        habits: state.habits,
        log: state.log,
        settings: state.settings,
      };
    },
    markExported() {
      state.lastExport = new Date().toISOString();
      api.emit({ type: 'backup' });
    },
    /** Replace everything with an imported backup. Keeps the previous data in a spare key. */
    replaceAll(next) {
      try { localStorage.setItem('nightsky-before-import', JSON.stringify(state)); } catch {}
      const keepExport = state.lastExport;
      for (const k of Object.keys(state)) delete state[k];
      Object.assign(state, next, { settings: { ...next.settings, welcomed: true } });
      state.lastExport = next.lastExport || keepExport;
      api.emit({ type: 'replace' });
    },
  };
  return api;
}

/** Ask the browser to keep our storage even when space runs low. Harmless if refused. */
export function requestPersistence() {
  try { navigator.storage?.persist?.(); } catch {}
}

/** Read a backup file's text. Returns { state, summary } or throws a friendly Error. */
export function parseBackup(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { throw new Error("This file isn't a Night Sky Habits backup (it isn't valid JSON)."); }
  if (!raw || !Array.isArray(raw.habits) || typeof raw.log !== 'object' || raw.log === null) {
    throw new Error("This file isn't a Night Sky Habits backup (no habits or stars found).");
  }
  const state = migrate(raw);
  return { state, summary: summarize(state) };
}

export function summarize(state) {
  const days = Object.keys(state.log).sort();
  return {
    habits: state.habits.filter(h => !h.archived).length,
    archived: state.habits.filter(h => h.archived).length,
    stars: Object.values(state.log).reduce((n, ids) => n + ids.length, 0),
    first: days[0] || null,
    last: days[days.length - 1] || null,
  };
}
