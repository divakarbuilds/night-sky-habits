// Night Sky Habits: start-up.
import { createStore, requestPersistence } from './store.js';
import { initTonight } from './tonight.js';

const store = createStore();
initTonight(store);

// Ask once, on the first real interaction, for storage the browser won't clear on its own.
addEventListener('pointerdown', requestPersistence, { once: true });

// Music toggle: remembers the choice. The audio itself arrives in the next step.
const music = document.getElementById('music');
const syncMusic = () => {
  const on = !!store.state.settings.music;
  music.setAttribute('aria-pressed', on);
  music.title = on ? 'Music on' : 'Music off';
};
music.addEventListener('click', () => {
  store.state.settings.music = !store.state.settings.music;
  store.save();
  syncMusic();
});
syncMusic();

// Highlight the section in view in the header.
const links = [...document.querySelectorAll('.nav a')];
const navObserver = new IntersectionObserver(entries => {
  for (const e of entries) if (e.isIntersecting) {
    links.forEach(a => a.toggleAttribute('aria-current', a.hash === '#' + e.target.id));
  }
}, { rootMargin: '-45% 0px -50% 0px' });
['tonight', 'week', 'habits'].forEach(id => navObserver.observe(document.getElementById(id)));
