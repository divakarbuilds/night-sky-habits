// The Tonight screen: counts, the sky, today's habit list and what's due next.

import { Sky } from './sky.js';
import { todayKey, formatTime, nightMinutes, nowNightMinutes } from './store.js';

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
    const L = store.lifetime();
    $('lifetime').innerHTML = L
      ? `<b>${L.toLocaleString()}</b> star${L === 1 ? '' : 's'} lit since you began. They never go out.`
      : 'Your sky is waiting for its first star.';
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
    const p = document.createElement('div');
    p.className = 'fullmoon';
    p.setAttribute('role', 'status');
    p.innerHTML = '<div><strong>Full moon tonight.</strong><span>You showed up for yourself.</span></div>';
    document.body.appendChild(p);
    const done = () => p.remove();
    p.addEventListener('click', done);
    setTimeout(done, reduceMotion() ? 3000 : 4200);
  }

  function cheer(lit) {
    const m = $('cheer');
    m.textContent = lit ? CHEERS[Math.floor(Math.random() * CHEERS.length)] : 'Star put out. No harm done.';
    m.classList.remove('show'); void m.offsetWidth; m.classList.add('show');
  }

  function renderAll() {
    renderHeader(); renderList(); renderNext();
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
  return { renderAll };
}
