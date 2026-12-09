// The Tonight screen: counts, the sky, today's habit list and what's due next.

import { Sky } from './sky.js';
import { todayKey, dayFromToday, ymd, formatTime, nightMinutes, nowNightMinutes } from './store.js';
import { BACKUP_NUDGE_DAYS } from './config.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const CHEERS = ['Star lit.', 'Your sky grew.', 'One more light in the dark.', 'That counts.', 'Future you says thanks.'];

const STAR_ICON = `<svg viewBox="0 0 40 40" aria-hidden="true"><circle class="i-glow" cx="20" cy="20" r="18"/><path class="i-star" d="M20 4C21.6 15.4 24.6 18.4 36 20C24.6 21.6 21.6 24.6 20 36C18.4 24.6 15.4 21.6 4 20C15.4 18.4 18.4 15.4 20 4Z"/></svg>`;

export function initTonight(store) {
  let day = todayKey();
  const sky = new Sky($('sky'), { reduceMotion, onFullMoon: showFullMoon });

  const model = () => {
    const active = store.activeHabits();
    const activeIds = new Set(active.map(h => h.id));
    return {
      stars: active.map(h => ({ id: h.id, name: h.name, lit: store.isLit(h.id, day) })),
      order: store.litIds(day).filter(id => activeIds.has(id)),
      lifetime: store.lifetime(),
    };
  };

  function renderHeader() {
    const active = store.activeHabits();
    const done = active.filter(h => store.isLit(h.id, day)).length;
    const [y, m, d] = day.split('-').map(Number);
    $('date').textContent = new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
    $('count').innerHTML = `<b>${done}</b><span>/${active.length}</span>`;
    $('count').setAttribute('aria-label', `${done} of ${active.length} stars lit tonight`);
    renderStats();
  }

  /** "Your sky so far": fills the space under the list and keeps the lifetime count close. */
  function renderStats() {
    const L = store.lifetime();
    const week = [0, -1, -2, -3, -4, -5, -6].reduce((n, k) => n + store.litIds(ymd(dayFromToday(k))).length, 0);
    const days = Object.keys(store.state.log).sort();
    const first = days[0] ? new Date(days[0] + 'T12:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : null;
    $('stats').innerHTML = `
      <p class="stats-big"><b>${L.toLocaleString()}</b> ${L === 1 ? 'star' : 'stars'} lit since you began</p>
      <p class="stats-sub">${L ? 'They never go out.' : 'Your sky is waiting for its first star.'}</p>
      <dl class="stats-row">
        <div><dt>This week</dt><dd>${week}</dd></div>
        <div><dt>Nights with a star</dt><dd>${days.length}</dd></div>
        <div><dt>First star</dt><dd>${first || '—'}</dd></div>
      </dl>
      ${backupNudge()}`;
  }

  function backupNudge() {
    const last = store.state.lastExport;
    const age = last ? (Date.now() - new Date(last)) / 864e5 : Infinity;
    if (!store.lifetime() || age < BACKUP_NUDGE_DAYS) return '';
    const when = last ? `${Math.floor(age)} days ago` : 'never';
    return `<p class="nudge">Last backup: ${when}. <a href="#backup">Back up your sky</a></p>`;
  }

  function itemStatus(h) {
    if (store.isLit(h.id, day)) return { text: 'Lit tonight', cls: '' };
    if (!h.time) return { text: 'Any time', cls: '' };
    const overdue = nightMinutes(h.time) <= nowNightMinutes();
    return overdue ? { text: `Overdue · ${formatTime(h.time)}`, cls: 'overdue' } : { text: formatTime(h.time), cls: '' };
  }

  function itemHTML(h) {
    const lit = store.isLit(h.id, day), st = itemStatus(h), n = store.starsFor(h.id);
    return `<button class="hab${lit ? ' on' : ''}" data-id="${esc(h.id)}" aria-pressed="${lit}">
      <span class="hab-star">${STAR_ICON}</span>
      <span class="hab-text"><span class="hab-name">${esc(h.name)}</span>
      <span class="hab-time ${st.cls}">${esc(st.text)}</span></span>
      <span class="hab-total" title="Stars lit for this habit, ever">${n}<small>${n === 1 ? 'star' : 'stars'}</small></span>
    </button>`;
  }

  function renderList() {
    const active = store.activeHabits();
    $('list').innerHTML = active.length
      ? active.map(itemHTML).join('')
      : `<p class="empty">No habits yet. Add one in Habits below and your first star will appear here.</p>`;
  }

  function updateItem(id) {
    const h = store.state.habits.find(x => x.id === id);
    const btn = $('list').querySelector(`.hab[data-id="${CSS.escape(id)}"]`);
    if (!h || !btn) return renderList();
    const lit = store.isLit(id, day), st = itemStatus(h), n = store.starsFor(id);
    btn.classList.toggle('on', lit);
    btn.setAttribute('aria-pressed', lit);
    const t = btn.querySelector('.hab-time');
    t.textContent = st.text;
    t.className = 'hab-time ' + st.cls;
    btn.querySelector('.hab-total').innerHTML = `${n}<small>${n === 1 ? 'star' : 'stars'}</small>`;
  }

  function renderNext() {
    const now = nowNightMinutes();
    const open = store.activeHabits()
      .filter(h => h.time && !store.isLit(h.id, day))
      .map(h => ({ h, m: nightMinutes(h.time) }))
      .sort((a, b) => a.m - b.m);
    const active = store.activeHabits();
    const el = $('next');
    if (active.length && active.every(h => store.isLit(h.id, day))) {
      el.innerHTML = 'Every star is lit. Sleep well.';
      return;
    }
    const overdue = open.filter(o => o.m <= now), next = open.find(o => o.m > now);
    const parts = [];
    if (overdue.length) {
      const names = overdue.map(o => esc(o.h.name));
      parts.push(`<span class="part overdue">Overdue: ${names.length > 2 ? `${names[0]}, ${names[1]} and ${names.length - 2} more` : names.join(' and ')}</span>`);
    }
    if (next) parts.push(`<span class="part">Next: <b>${esc(next.h.name)}</b> at ${formatTime(next.h.time)}</span>`);
    el.innerHTML = parts.join('') || 'Nothing else is scheduled tonight.';
  }

  function showFullMoon() {
    document.querySelector('.fullmoon')?.remove();
    const p = document.createElement('div');
    p.className = 'fullmoon';
    p.setAttribute('role', 'status');
    p.innerHTML = `<div class="fm-panel glass">
        <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="url(#fm-g)"/><defs><radialGradient id="fm-g"><stop offset=".55" stop-color="#f6e7b8"/><stop offset="1" stop-color="#f6e7b8" stop-opacity="0"/></radialGradient></defs><circle cx="32" cy="32" r="16" fill="#f6e7b8"/><circle cx="27" cy="28" r="3" fill="#0b1d22" opacity=".1"/><circle cx="37" cy="37" r="4" fill="#0b1d22" opacity=".08"/></svg>
        <strong>Full moon tonight.</strong>
        <span>You showed up for yourself.</span>
        <small>Tap anywhere to close</small>
      </div>`;
    document.body.appendChild(p);
    const close = () => {
      if (!p.isConnected || p.classList.contains('out')) return;
      p.classList.add('out');
      setTimeout(() => p.remove(), 600);
      removeEventListener('keydown', onKey);
    };
    const onKey = e => e.key === 'Escape' && close();
    addEventListener('keydown', onKey);
    p.addEventListener('click', close);
    setTimeout(close, 5200);
  }

  function cheer(lit) {
    const m = $('cheer');
    m.textContent = lit ? CHEERS[Math.floor(Math.random() * CHEERS.length)] : 'Star put out. No harm done.';
    m.classList.remove('show'); void m.offsetWidth; m.classList.add('show');
  }

  function renderAll() {
    renderHeader(); renderList(); renderNext();
    $('sky').parentElement.style.setProperty('--n', store.activeHabits().length);
    sky.render(model());
  }

  $('list').addEventListener('click', e => {
    const b = e.target.closest('.hab');
    if (b) store.toggle(b.dataset.id, day);
  });

  store.onChange(change => {
    if (change.type === 'toggle' && change.day === day) {
      renderHeader(); updateItem(change.id); renderNext();
      sky.update(model(), change);
      cheer(change.lit);
    } else if (change.type === 'settings') {
      // nothing on Tonight depends on settings
    } else if (change.type === 'backup') {
      renderStats();
    } else {
      renderAll();
    }
  });

  // Every minute: refresh what's due, and roll over to a new night at 3 am.
  const tick = () => {
    if (todayKey() !== day) { day = todayKey(); renderAll(); }
    else { renderNext(); store.activeHabits().forEach(h => updateItem(h.id)); }
  };
  setInterval(tick, 60_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });

  renderAll();
  document.fonts?.ready.then(() => sky.render(model()));
  return { renderAll, refreshStats: renderStats };
}
