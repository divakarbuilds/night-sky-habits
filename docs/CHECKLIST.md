# Launch checklist (phase 1: personal)

The app's address is your GitHub Pages site for this repo, normally
**https://divakarbuilds.github.io/night-sky-habits/** (check under the repo's *Settings → Pages*).

## 1. Before you merge: nothing to export yet

The old page has no Export button, and it doesn't need one. The new version reads the old page's
saved data straight from the same browser, upgrades it in place, and keeps an untouched copy as a
safety net. So **merge first, then export from the new version** (step 3).

> **Only if you used the old page as a downloaded file** (the address started with `file://`):
> that data belongs to the file, not the website. On Windows, open the old file in Chrome or Edge,
> press **F12**, choose **Console**, type `copy(localStorage.getItem('nightsky-v1'))` and press Enter.
> Paste into Notepad and save it as `old-sky.json`. You can import that file in step 4.

## 2. Merge and wait

1. Merge the pull request into `main`.
2. Wait 1–2 minutes for GitHub Pages to publish (the repo's *Actions* tab shows a green tick).

## 3. Open it where you used the old page, and export

1. Open the address in the **same browser** where you used the old page (for example Safari on the iPad).
2. Your habits and past stars should all be there. If anything is missing, stop and tell me:
   the untouched copy is still saved.
3. Go to **Habits → Backup → Export** and keep the file (iPad: *Save to Files*, ideally iCloud Drive).

## 4. Install

| Device | How | Your data |
|---|---|---|
| **Android** (Chrome) | ⋮ menu → **Install app** (or *Add to Home screen*) | Same storage as Chrome on that site: already there. |
| **Windows** (Chrome or Edge) | Install icon at the right of the address bar, or menu → **Install Night Sky Habits** | Same storage as the browser on that site: already there. |
| **iPad** (Safari) | **Share** → **Add to Home Screen** → open it from the Home Screen | **Separate from Safari.** The app opens with the welcome screen: tap **Import a backup** and choose the file from step 3. |
| iPhone (Safari) | Same as iPad | Same as iPad |

After installing on iPad, use only the Home Screen app, not the Safari tab: they don't share data.

## 5. Quick test on each device (about 5 minutes)

- [ ] Light a star: it glows, a ring pops, the line draws to it, the moon rises one step.
- [ ] Tap it again: the star goes out and the moon steps back.
- [ ] Light every habit: the full-moon panel appears in the middle; tap to close.
- [ ] Star labels in the sky are whole words, never cut off.
- [ ] **Week:** tap a past night; the star appears and the lifetime count goes up.
- [ ] **Habits:** add one, rename it, change its time, move it up, archive it, restore it, delete it and tap Undo.
- [ ] **Music:** tap the note button in the sky; music fades in. Tap again; it fades out. Close and reopen the app: it doesn't start by itself.
- [ ] **Drifting stars:** move the mouse (Windows) or tilt the device (Android; iPad after turning it on in *Sound and motion* and allowing motion access).
- [ ] **Offline:** turn on Airplane mode and open the app. Everything works, music included.
- [ ] **Backup:** Export, then Import the same file. The summary matches, and nothing is lost.
- [ ] After 3 am the list resets for the new night; before 3 am it still counts for the night before.

## 6. Reminders

The app shows times and what's due, but doesn't send alerts in v1. Add a daily repeating reminder
for each habit in Reminders (iPad), Clock or Google Calendar (Android), or Windows Clock/Calendar.

## 7. Before the friends beta (phase 2)

- [ ] Paste the Google Form link into `FEEDBACK_URL` in `js/config.js`, bump the version in
      `js/config.js` and `sw.js`, and merge.
- [ ] Back up weekly (the app nudges you after 7 days).
