# Night Sky Habits for iPad: PRD (v1)

**Status:** Draft 2, waiting for approval · **Owner:** just me · **Device:** my iPad · **Build machine:** none (Windows laptop only, no Mac)

## Why
The web page already has the idea right: each habit is a star, the moon fills as the day gets done, and lit stars never go out. v1 makes it an app I can install on my iPad's Home Screen and open every day. It runs offline, keeps its data in its own storage, and lets me back that data up to a file. There is no Mac, so v1 is a web app (PWA) hosted on GitHub Pages, not a native app.

## 1. Scope

### v1 (must ship)
| Area | What it does |
|---|---|
| **Installable** | Added from Safari with Share → Add to Home Screen. Opens full screen with its own icon and splash colour, without Safari's toolbars. Works with no internet once installed. |
| **Hosting** | GitHub Pages from this repo (already public, Pages already on). Updating the app is just pushing to `main`. |
| **Reminder times, not alerts** | Each habit shows its time. The sky screen shows what's due next and anything overdue, updated every minute. The app sends no notifications; real alerts come from the iPad Reminders app. Each habit with a time gets a small "Add to Reminders" hint so the two stay in step. |
| **Data** | Saved in the app's own storage on the iPad. The app asks iPadOS to keep that storage permanently. **Export** saves everything as one JSON file through the share sheet (Save to Files or iCloud Drive), and **Import** restores from a file, after showing what it contains and asking first. A quiet line says when I last backed up and gives a gentle nudge after 7 days. |
| **The sky** | Today's stars, the moon phase, the constellation line, a lifetime star count, and background stars that grow with every star I light. Lighting a star plays a glow, a ring and a shooting star, and a full moon gets its own small moment. Only the star that changed is redrawn, so its animation actually plays instead of jumping. |
| **Week grid** | The 7-day grid as it is now. Tap a past day to fix it. |
| **Habits** | Add, rename, set the time, reorder, archive, and delete with undo. An archived habit leaves today's list and the constellation line, but its stars stay in the background sky and the lifetime count. |
| **Day boundary** | "Today" runs until **3 am**, so a 1 am "phone down by midnight" still counts for the night before. Fixed at 3 am in v1. |
| **Offline and private** | Fonts are bundled with the app. A small service worker caches the app so it opens with no connection. No accounts, analytics or network calls for data. |
| **Calm motion** | Animations move elements with transform and opacity only, which keeps them smooth. Reduce Motion swaps movement for gentle fades. |
| **iPad layout** | Landscape puts the sky on the left and today's list on the right; portrait puts the sky on top. Works in Split View and Stage Manager, and respects the safe areas around the screen edges. |

### Later (not in v1)
- **Native app (Capacitor)** with real scheduled reminders, once a Mac or a cloud Mac build service is available
- Month view in history
- Sky panning between screens
- Rolling automatic backups
- Custom reminder chime
- iCloud sync, widgets, "mark done" from a notification, habits counted in amounts, Health, Siri and Shortcuts
- A day boundary I can change in settings

## 2. Screens and navigation
v1 stays one calm, scrolling page, like today, because there are only a few areas. A slim header with three anchors (Tonight · Week · Habits) jumps between them. If moving around feels heavy in use, a small dock comes in Later.

1. **Tonight.** The date, the stars-lit count, the sky with its moon and lifetime count, and today's star list. Tap a habit to light its star; tap again to put it out. Below the list: "Next: Yoga at 7:30 am", with overdue habits shown in coral.
2. **This week's constellation.** The 7-day grid, where past days can be fixed.
3. **Habits and reminder times.** The habit editor (name, time, order, archive, delete), an "Archived" section that can be expanded, and the **Backup** card with Export, Import and when I last backed up.
4. **First open (one time).** In Safari it shows a short "Add to Home Screen" guide. Once installed, if the storage is empty, it offers "Import a backup" or "Start fresh with example habits".

## 3. Tech stack
**Plain HTML, CSS and JavaScript as a PWA. No framework and no build step, deployed by GitHub Pages.**

- **Why:** everything can be built and tested here and run on the iPad without a Mac or Windows tools. Editing on the laptop or in GitHub's web editor stays possible, and the current code carries over almost unchanged.
- **Files:**
  - `index.html` and `app.js`, the current page split into modules
  - `manifest.webmanifest` (name, colours, icons, `display: standalone`)
  - `sw.js`, the service worker that caches the app so it works offline
  - `icons/`, with a 180 px Apple touch icon and 192/512 px icons drawn from the star and moon
  - `fonts/`, with Space Grotesk and Manrope stored locally
- **Storage:**
  - The data stays in `localStorage` under the same key as today, `nightsky-v1`, moved into a versioned structure: `{schemaVersion, habits, log, settings, lastExport}`.
  - The app requests permanent storage with `navigator.storage.persist()`.
  - The data is tiny (years of ticks are well under 1 MB), so IndexedDB adds nothing on iPad.
- **Export and import:**
  - Export sends a `.json` file through the share sheet (`navigator.share` with a file) and falls back to a normal download.
  - Import uses a file picker, checks the file, shows a summary ("5 habits, 412 stars, last tick 6 Dec"), and replaces the data only after I confirm.
- **Updates:** each release changes the service worker's cache version. The app picks up the new version the next time it opens, with a small "Updated, tap to refresh" note.
- **Testing:** headless Chromium here at iPad sizes in both orientations, plus a final check on the real iPad.

## 4. iPad limits and caveats
- **No reminders from the app in v1.** Use the Reminders app for alerts. iPadOS does let installed web apps receive Web Push, but only from a server that is always running. That's out of scope, and the native app in Later solves it properly.
- **Home Screen storage is separate from Safari's.**
  - Ticks made in Safari don't appear in the installed app, and the other way round. Use only the Home Screen app.
  - **Moving data in:** your existing ticks are in Safari. Open the new version in Safari once, tap Export, then add it to the Home Screen and Import.
  - Clearing Safari's history and website data shouldn't touch the installed app's storage, but Apple doesn't guarantee that in writing. Export is the safety net.
- **Deleting the Home Screen icon deletes its data.** So can the system, rarely, when the iPad is very low on space, even with permanent storage requested. Export regularly; the 7-day nudge is there for this.
- **No iCloud backup of web app data.** An iPad backup or restore may not bring the data along. The exported JSON file in iCloud Drive is the real backup.
- **The address is public.** The GitHub Pages URL can be opened by anyone, but they only get the empty app. Your data never leaves the iPad.
- **Install only works from Safari.** Add to Home Screen must be done in Safari on the iPad.
- **No vibration.** iPads have no vibration motor, so the glow and motion have to carry the feeling.
- **The app doesn't run in the background.** "What's due next" updates while the app is open and refreshes when it returns to the screen.

## Decisions (from your answers)
- No Mac, so v1 is a PWA. The Capacitor native app moves to Later.
- The day boundary is fixed at 3 am.
- One reminder only, with no repeat. This applies to the native app in Later; v1 sends no notifications.
- Archived habits stay in the background sky and the lifetime count, but leave the constellation line and today's list.
