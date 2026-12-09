// Gentle parallax for background stars: follows the mouse on desktop and tilt on phones and tablets.
// Sets --px and --py (each -1..1, eased) on <html>; CSS moves each star layer a few pixels by them.

import { isIOS } from './platform.js';

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function initParallax(store) {
  const root = document.documentElement.style;
  let tx = 0, ty = 0, x = 0, y = 0, raf = 0, tiltOn = false, base = null;

  const tick = () => {
    x += (tx - x) * 0.05;
    y += (ty - y) * 0.05;
    root.setProperty('--px', x.toFixed(3));
    root.setProperty('--py', y.toFixed(3));
    raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.002 ? requestAnimationFrame(tick) : 0;
  };
  let enabled = false;   // the "Drifting stars" setting: covers both mouse and tilt
  const aim = (ax, ay) => {
    if (reduceMotion() || !enabled) { tx = ty = 0; }
    else { tx = clamp(ax, -1, 1); ty = clamp(ay, -1, 1); }
    if (!raf) raf = requestAnimationFrame(tick);
  };

  // Mouse (fine pointers only, so taps on touch screens don't jolt the sky).
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    aim((e.clientX / innerWidth - 0.5) * 2, (e.clientY / innerHeight - 0.5) * 2);
  }, { passive: true });
  document.documentElement.addEventListener('mouseleave', () => aim(0, 0));

  // Tilt: measured from how the device was held when we started, slowly re-centring.
  function onOrient(e) {
    if (!tiltOn || e.beta == null) return;
    const angle = (screen.orientation?.angle ?? window.orientation ?? 0) % 360;
    let gx = e.gamma, gy = e.beta;
    if (angle === 90) [gx, gy] = [e.beta, -e.gamma];
    else if (angle === 270 || angle === -90) [gx, gy] = [-e.beta, e.gamma];
    if (!base) base = { gx, gy };
    base.gx += (gx - base.gx) * 0.01;
    base.gy += (gy - base.gy) * 0.01;
    aim((gx - base.gx) / 18, (gy - base.gy) / 18);
  }
  addEventListener('deviceorientation', onOrient);

  const needsPermission = () => typeof DeviceOrientationEvent !== 'undefined' &&
    typeof DeviceOrientationEvent.requestPermission === 'function';

  /** Tilt setting: null means "automatic" (on where no permission prompt is needed, off on iPad/iPhone). */
  const wantsTilt = () => store.state.settings.tilt ?? !isIOS();

  async function setTilt(on, fromTap = false) {
    if (on && needsPermission()) {
      if (!fromTap) return false;   // iOS only lets us ask during a tap
      try {
        if (await DeviceOrientationEvent.requestPermission() !== 'granted') on = false;
      } catch { on = false; }
    }
    tiltOn = on;
    base = null;
    if (!on) aim(0, 0);
    return on;
  }

  function setEnabled(on) {
    enabled = on;
    if (!on) aim(0, 0);
  }

  // Start: on Android and desktop straight away; on iOS (if chosen before) at the first tap.
  setEnabled(wantsTilt());
  if (wantsTilt()) {
    setTilt(true).then(ok => {
      if (!ok && needsPermission()) addEventListener('pointerdown', () => setTilt(true, true), { once: true });
    });
  }

  return {
    wantsTilt,
    needsPermission,
    /** Called from the settings switch (a tap), so iOS can ask for motion access. */
    async toggleTilt(on) {
      let result = await setTilt(on, true);
      // Without motion access, mouse drift on a desktop is still welcome.
      if (on && !result && !isIOS()) result = true;
      setEnabled(result);
      store.setSetting('tilt', result);
      return result;
    },
  };
}
