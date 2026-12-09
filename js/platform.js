// What kind of device and browser this is, for install tips and small behaviour differences.

export const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

/** iPadOS Safari reports itself as a Mac, so also check for touch. */
export const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export const isAndroid = () => /Android/i.test(navigator.userAgent);

export function installTip() {
  if (isStandalone()) return null;
  if (isIOS()) {
    const device = /iPhone|iPod/.test(navigator.userAgent) ? 'iPhone' : 'iPad';
    return `In Safari, tap <b>Share</b> <span aria-hidden="true">(the square with an arrow)</span>, then <b>Add to Home Screen</b>. Open Night Sky Habits from your ${device}'s Home Screen after that.`;
  }
  if (isAndroid()) return 'In Chrome, tap the <b>⋮</b> menu, then <b>Install app</b> (or <b>Add to Home screen</b>).';
  return 'In Chrome or Edge, click the <b>install</b> icon at the right of the address bar, or open the browser menu and choose <b>Install Night Sky Habits</b>.';
}
