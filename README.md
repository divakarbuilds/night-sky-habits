# Night Sky Habits

A calm habit tracker where every habit is a star. Tap a habit when it's done and its star lights up;
the moon rises and fills as the day gets done; and lit stars never go out, so missing a day never
feels like failure.

It's an installable web app (PWA): it works offline, installs on Android, Windows and iPad, and keeps
every habit on your own device. No accounts, no analytics, nothing sent anywhere.

- **Live app:** published by GitHub Pages from the `main` branch.
- **Product plan:** [docs/PRD.md](docs/PRD.md)
- **Launch checklist** (testing, moving your old data, installing): [docs/CHECKLIST.md](docs/CHECKLIST.md)

## What's in v1

- **Tonight:** a sky with a rising moon that steps up its arc and fills with each habit done, star labels
  that wrap (never cut off), a constellation line, a full-moon moment, what's due next and overdue,
  and "Your sky so far" (lifetime stars, this week, nights with a star).
- **This week:** a 7-night grid with a little moon per night; tap any night to fix a missed tick.
- **Habits:** add, rename, set a time, reorder, archive (stars stay in the sky), delete with undo.
- **Backup:** Export to one JSON file and Import it on any device (with a summary before replacing).
- **Lo-fi music:** an original, soft loop. Off by default; it never autoplays.
- **Drifting stars:** gentle parallax on mouse move and device tilt. Respects Reduce Motion.
- "Today" runs until **3 am**.

## Files

```
index.html             the page
styles.css             all styles (glass cards, sky, layout)
manifest.webmanifest   install details: name, colours, icons
sw.js                  service worker: caches the app so it opens offline
js/                    small ES modules, no build step
  app.js               start-up
  store.js             data, dates (3 am boundary), saving, import/export parsing
  sky.js               the sky: moon, stars, labels, constellation line, animations
  tonight.js week.js habits.js welcome.js backup.js music.js parallax.js pwa.js …
  config.js            version number and the feedback form link ← placeholder
fonts/                 Manrope and Space Grotesk (bundled)
audio/moonrise.mp3     the music loop
icons/                 app icons (icon.svg is the source)
tools/compose_lofi.py  composes audio/moonrise.mp3
tests/smoke.mjs        end-to-end test in a headless browser
```

## Run it on your computer

Any static web server works. With Python: `python -m http.server 8765` in this folder, then open
<http://localhost:8765>. (Opening `index.html` straight from disk won't work: browsers block modules
and service workers on `file://`.)

## Test

With the server above running, and Node.js installed:

```
npm i -D playwright && npx playwright install chromium
node tests/smoke.mjs
```

It runs about 55 checks end to end: first open, lighting and undoing stars, the full-moon panel,
label layout at phone/tablet/desktop sizes, the week grid, habit editing, export and import,
music, migration of old data, the 3 am boundary, reduced motion, and opening offline.

## Release a new version

1. Change `APP_VERSION` in `js/config.js` **and** `VERSION` in `sw.js` to the same new number
   (the test checks they match). If you add a file, add it to the `ASSETS` list in `sw.js`.
2. Merge into `main`. GitHub Pages publishes it in a minute or two.
3. Open apps show **"Updated. Tap to refresh."** the next time they come to the screen.

## Feedback link (to do)

`FEEDBACK_URL` in `js/config.js` is an empty **placeholder**. Paste the Google Form link there;
until then Settings shows "Send feedback: form coming soon".

## Licences and credits

| What | Licence |
|---|---|
| App code | © the project owner. All rights reserved unless a licence file is added. |
| **Music: "Moonrise"** (`audio/moonrise.mp3`) | Original composition made for this app by `tools/compose_lofi.py`: synthesised in code, no samples or third-party recordings. Released under **CC0 1.0** (public domain dedication). |
| Font: **Manrope** | SIL Open Font License 1.1, see `fonts/OFL-Manrope.txt` |
| Font: **Space Grotesk** | SIL Open Font License 1.1, see `fonts/OFL-SpaceGrotesk.txt` |
| Icons and illustrations | Original, drawn for this app (`icons/icon.svg`) |

To remake the music (needs Python with numpy and scipy, and ffmpeg): `python3 tools/compose_lofi.py`.
