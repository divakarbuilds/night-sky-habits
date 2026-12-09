// The page's own night sky behind every glass card: two layers of tiny stars for parallax.

const frac = x => x - Math.floor(x);

export function initBackdrop() {
  const host = document.getElementById('backdrop');
  const layer = (cls, count, seed, rMin, rMax, twinkleEvery) => {
    const stars = Array.from({ length: count }, (_, i) => {
      const x = (frac(Math.sin((i + seed) * 78.233) * 43758.5) * 100).toFixed(2);
      const y = (frac(Math.sin((i + seed) * 12.989) * 24634.6) * 100).toFixed(2);
      const r = (rMin + frac(Math.sin((i + seed) * 3.7) * 999) * (rMax - rMin)).toFixed(2);
      const tw = i % twinkleEvery === 0 ? ` class="tw" style="animation-delay:${(i % 7) * 0.6}s"` : '';
      return `<circle cx="${x}%" cy="${y}%" r="${r}"${tw}/>`;
    }).join('');
    return `<svg class="${cls}" aria-hidden="true" focusable="false">${stars}</svg>`;
  };
  host.innerHTML = layer('bd-far', 140, 1, 0.5, 1.0, 6) + layer('bd-near', 45, 500, 0.9, 1.7, 4);
}
