# Night Sky Habits: PRD (v1)

**Status:** Draft 3, approved to build · **Owner:** Divakar · **Build machine:** Windows laptop + iPad (no Mac)

## Why
Night Sky Habits is a calm habit tracker. Each habit is a star I light, the moon rises and fills as the day gets done, and lit stars never go out, so missing a day never feels like failure. Most trackers punish you with broken streaks or turn habits into an RPG. This one feels like a quiet night sky that keeps growing.

v1 is an installable web app (PWA), hosted on GitHub Pages, that works well on Android phones, Windows desktops and iPads.

## Release plan
| Phase | Who | Goal | Move on when |
|---|---|---|---|
| **1. Personal** | Me | Use it daily for at least 7 days and fix what annoys me | I've used it a full week without hitting a bug |
| **2. Friends beta** | 5–10 friends | They install it and track their own habits, then give feedback | Most testers still open it after a week and the top issues are fixed |
| **3. Public** | Anyone | Release it for the world, including a Play Store listing | Phase 2 feedback is handled |

Every user's data stays on their own device, so the same app works for me, my friends and the public. No accounts are needed in phases 1 and 2.

## Platforms (in priority order)
1. **Android phones** (Chrome): install from the browser menu
2. **Windows desktop** (Chrome or Edge): install as an app, with mouse and keyboard
3. **iPad** (Safari): Add to Home Screen
4. **iPhone and macOS**: should work, tested last

It must work well on a 360 px phone screen, a wide desktop window, and an iPad in either orientation.

## 1. Scope

### v1 (must ship)
| Area | What it does |
|---|---|
| **Installable** | Installs from the browser on Android, Windows and iPad, with its own icon, opens full screen and works offline. |
| **Hosting** | GitHub Pages from this repo. Updating the app means merging into `main`. |
| **The sky** | Today's stars, the constellation line joining lit stars, a lifetime star count, and background stars that grow with every star lit. Only the star that changed is redrawn, so its animation plays smoothly. |
| **Rising moon** | The moon moves along a gentle arc across the sky, one step and one phase per habit completed. It starts as a thin crescent low in the sky and reaches full moon at the top when all of today's habits are done. Steps scale to however many habits there are. Movement is slow and calm, and the moon's path never covers the stars or the constellation line. |
| **Delight moments** | Lighting a star: a glow, a ring and a shooting star. All habits done: a full-moon moment with a short message. Undoing a star reverses the moon by one step. |
| **Lo-fi music** | Soft, royalty-free lo-fi background music with a simple on/off toggle. **Off by default** and never autoplays. It remembers the choice and fades in and out gently. Tracks are bundled with the app and their licences are listed in the README. |
| **Reminder times** | Each habit has a time. The Tonight screen shows what's due next and anything overdue, updated every minute while open. The app sends no notifications in v1; users set alerts in their phone or computer's own reminders app. |
| **Week grid** | The 7-day grid. Tap a past day to fix it. |
| **Habits** | Add, rename, set the time, reorder, archive, and delete with undo. An archived habit leaves today's list and the constellation line, but its stars stay in the background sky and the lifetime count. |
| **Day boundary** | "Today" runs until 3 am, so a late-night habit counts for the right night. |
| **Data and backup** | Saved in the app's own storage on the device, with persistent storage requested. **Export** saves everything as a JSON file; **Import** shows a summary and asks before replacing. A quiet line shows the last backup, with a gentle nudge after 7 days. |
| **First open** | A short welcome explaining the idea in one screen, how to install on this device, and a choice: "Import a backup" or "Start with example habits". Friendly enough that a friend can set it up without me. |
| **Feedback (beta)** | A small "Send feedback" link in settings that opens an email or form, for the friends beta. |
| **Privacy** | No accounts, analytics or data sent anywhere. A one-line privacy note: "Your habits stay on this device." |
| **Calm motion** | Animations use transform and opacity only. Reduce Motion swaps movement for gentle fades. |

### Later (not in v1)
- Real scheduled reminders (needs a push server or a native app wrapper)
- Play Store listing (wrap the PWA as an Android app) — phase 3
- Sync across devices and optional accounts
- Month view, sky panning between screens, rolling automatic backups
- Habits counted in amounts (8 glasses of water as 8 small stars), weekly targets
- Seasonal skies, named constellations for milestones (100 stars, 365 stars)
- More music tracks and ambient sounds (rain, crickets)
- Widgets, a native iPad/iPhone app (needs a Mac or a cloud build service)

## 2. Design
- **Mood:** a deep night sky, calm and a little magical. The kind of screen you want to open before bed.
- **Colour:** deep night blue-green background, soft gold for stars and moon, one accent colour for overdue items and buttons.
- **Type:** no more than two fonts, bundled with the app.
- **Touch and mouse:** tap targets at least 44 px; hover and keyboard focus states on desktop.
- **Layout:** phone portrait has the sky on top and the list below. Wide screens put the sky on the left and the list on the right.
- **Show me first:** before building every screen, share a screenshot or short description of the Tonight screen (with the rising moon) for my approval.

## 3. Screens and navigation
One calm page with a slim header linking to three sections: **Tonight · Week · Habits**.

1. **Tonight.** Date, stars-lit count, the sky with the rising moon and lifetime count, today's habit list, and "Next: Yoga at 7:30 am" with overdue habits in the accent colour. Music toggle in the corner.
2. **This week.** The 7-day grid, with past days fixable.
3. **Habits and settings.** Habit editor, archived habits, Backup (Export, Import, last backup), music toggle, privacy note, and Send feedback.
4. **First open.** The welcome and install guide described above.

## 4. Tech stack
**Plain HTML, CSS and JavaScript as a PWA. No framework and no build step, deployed by GitHub Pages.**

- `index.html`, `app.js` (split into small modules), `styles.css`
- `manifest.webmanifest` with name, colours, icons and `display: standalone`
- `sw.js`, a service worker that caches the app (music included) for offline use
- `icons/` (180, 192 and 512 px) drawn from the star and moon
- `fonts/` and `audio/` bundled locally
- Data in `localStorage` under `nightsky-v1`, versioned as `{schemaVersion, habits, log, settings, lastExport}`
- Each release bumps the service worker cache version and shows a small "Updated, tap to refresh" note
- Tested in headless Chromium at phone, desktop and iPad sizes, then on real devices

## 5. Limits and caveats
- **No notifications in v1.** Scheduled reminders need a server or a native app. Users use their device's own reminders app for now.
- **Data stays on one device.** Using it on a phone and a laptop means two separate skies until sync arrives. Export/Import moves data between them.
- **Uninstalling the app or clearing site data deletes the data.** Export is the safety net.
- **iPad storage is separate from Safari's.** Ticks in Safari don't appear in the installed app; export from one and import into the other.
- **Audio rules:** browsers only play sound after a tap, which is why music is off by default.
- **Public address:** anyone with the link can open the app, but they only get their own empty sky.

## Decisions
- No Mac, so v1 is a PWA. Native apps move to Later.
- Platform priority: Android, then Windows, then iPad, then iPhone/macOS.
- Day boundary fixed at 3 am.
- One reminder only, no repeat (applies once notifications exist).
- Archived habits stay in the background sky and lifetime count only.
- Music is off by default.
- Release in three phases: me, then friends, then the public.

## How to build
1. Replace `docs/PRD.md` with this document.
2. Work on a branch, never directly on `main`.
3. Build the Tonight screen first and show it for approval.
4. Build the rest, then open a pull request. I'll review and merge it myself.
5. Finish with a short checklist: how to test it, export my old data from the current page, install it on each platform, and import.
