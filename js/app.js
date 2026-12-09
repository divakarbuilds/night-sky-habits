// Night Sky Habits: start-up. Each part lives in its own module.
import { createStore, requestPersistence } from './store.js';
import { initBackdrop } from './backdrop.js';
import { initTonight } from './tonight.js';
import { initWeek } from './week.js';
import { initHabits } from './habits.js';
import { initParallax } from './parallax.js';
import { createMusic } from './music.js';
import { maybeWelcome } from './welcome.js';
import { registerServiceWorker } from './pwa.js';

const store = createStore();
initBackdrop();
const parallax = initParallax(store);
const music = createMusic();

initTonight(store);
initWeek(store);
const habits = initHabits(store, { music, parallax });
maybeWelcome(store);
registerServiceWorker();

// Ask once, on the first real interaction, for storage the browser won't clear on its own.
addEventListener('pointerdown', requestPersistence, { once: true });

// The music button in the sky mirrors the switch in Settings.
const skyMusic = document.getElementById('music');
const syncMusic = () => {
  const on = !!store.state.settings.music;
  skyMusic.setAttribute('aria-pressed', String(on));
  skyMusic.title = on ? 'Music on' : 'Music off';
};
skyMusic.addEventListener('click', () => habits.toggleMusic());
store.onChange(ch => { if (ch.type === 'settings' || ch.type === 'replace') syncMusic(); });
music.onState(state => {
  skyMusic.classList.toggle('loading', state === 'loading');
  if (state === 'error') {
    store.setSetting('music', false);
    import('./toast.js').then(m => m.toast("The music couldn't load. Try again once you're online."));
  }
});
syncMusic();

// Music never autoplays. If it was left on last time, it starts softly at your first tap.
if (store.state.settings.music) {
  const resume = e => {
    if (e.target.closest?.('#music, #music-switch')) return;   // those buttons handle themselves
    if (store.state.settings.music) music.play();
  };
  addEventListener('pointerdown', resume, { once: true });
}

// Highlight the section in view in the header.
const links = [...document.querySelectorAll('.nav a')];
const navObserver = new IntersectionObserver(entries => {
  for (const e of entries) if (e.isIntersecting) {
    links.forEach(a => a.toggleAttribute('aria-current', a.hash === '#' + e.target.id));
  }
}, { rootMargin: '-45% 0px -50% 0px' });
['tonight', 'week', 'habits'].forEach(id => navObserver.observe(document.getElementById(id)));
