// This week: a 7-night grid of stars, with a small moon per night. Tap any cell to fix a tick.

import { todayKey, dayFromToday, ymd } from './store.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** A tiny moon whose lit share matches how much of that night got done. */
function moonIcon(frac) {
  const R = 9, lit = frac <= 0 ? 0 : 0.1 + 0.9 * frac;
  let d = '';
  if (lit >= 0.995) d = `M0 ${-R}A${R} ${R} 0 1 1 0 ${R}A${R} ${R} 0 1 1 0 ${-R}Z`;
  else if (lit > 0) {
    const rx = (Math.abs(1 - 2 * lit) * R).toFixed(1);
    d = `M0 ${-R}A${R} ${R} 0 0 1 0 ${R}A${rx} ${R} 0 0 ${lit > 0.5 ? 1 : 0} 0 ${-R}Z`;
  }
  return `<svg viewBox="-11 -11 22 22" aria-hidden="true"><circle r="${R}" fill="#16343b"/>${d ? `<path d="${d}" fill="#f6e7b8"/>` : ''}</svg>`;
}

export function initWeek(store) {
  const grid = $('grid');

  function render() {
    const today = todayKey();
    const days = [-6, -5, -4, -3, -2, -1, 0].map(k => dayFromToday(k));
    const habits = store.activeHabits();
    grid.style.setProperty('--days', days.length);

    if (!habits.length) {
      grid.innerHTML = '<p class="empty">Add a habit and its stars will gather here, night by night.</p>';
      return;
    }
    const head = days.map(d => {
      const k = ymd(d), lit = store.litIds(k).filter(id => habits.some(h => h.id === id)).length;
      const isToday = k === today;
      return `<div class="wk-day${isToday ? ' today' : ''}" role="columnheader">
        <span class="wk-dow">${isToday ? 'Tonight' : d.toLocaleDateString(undefined, { weekday: 'short' })}</span>
        <span class="wk-date">${d.getDate()}</span>
        <span class="wk-moon" title="${lit} of ${habits.length} lit">${moonIcon(lit / habits.length)}</span>
      </div>`;
    }).join('');

    const rows = habits.map(h => `<div class="wk-row" role="row">
        <div class="wk-name" role="rowheader" title="${esc(h.name)}">${esc(h.name)}</div>
        ${days.map(d => {
          const k = ymd(d), on = store.isLit(h.id, k);
          const label = `${h.name}, ${d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}: ${on ? 'lit' : 'not lit'}`;
          return `<button class="wk-cell${on ? ' on' : ''}${k === today ? ' today' : ''}" data-id="${esc(h.id)}" data-day="${k}"
            aria-pressed="${on}" aria-label="${esc(label)}"><i aria-hidden="true"></i></button>`;
        }).join('')}
      </div>`).join('');

    grid.innerHTML = `<div class="wk-row wk-head" role="row"><div role="columnheader"><span class="sr">Habit</span></div>${head}</div>${rows}`;
  }

  grid.addEventListener('click', e => {
    const c = e.target.closest('.wk-cell');
    if (!c) return;
    const focusKey = c.dataset.id + '|' + c.dataset.day;
    store.toggle(c.dataset.id, c.dataset.day);
    // keep keyboard focus on the same cell after the redraw
    const again = [...grid.querySelectorAll('.wk-cell')].find(b => b.dataset.id + '|' + b.dataset.day === focusKey);
    again?.focus({ preventScroll: true });
  });

  store.onChange(ch => { if (ch.type !== 'settings' && ch.type !== 'backup') render(); });
  let day = todayKey();
  setInterval(() => { if (todayKey() !== day) { day = todayKey(); render(); } }, 60_000);
  render();
}
