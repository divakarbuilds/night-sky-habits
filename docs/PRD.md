# Night Sky Habits for iPad: PRD (v1)

**Status:** Draft, waiting for approval · **Owner:** just me · **Device:** my iPad

## Why
The web page already has the idea right: each habit is a star, the moon fills as the day gets done, and lit stars never go out. Three things keep it from being a daily app. It can't send a real reminder, its data lives in Safari's storage, and it can't be installed like an app. v1 fixes those three and keeps the sky.

## 1. Scope

### v1 (must ship)
| Area | What it does |
|---|---|
| **Reminders** | Each habit has one or more times, and optionally weekdays (yoga Mon/Wed/Fri). The iPad schedules them itself, with no server and no internet. A reminder is cancelled once that habit's star is lit for the day, so nothing nags about finished work. A calm custom chime replaces the default sound. |
| **Reliable data** | Data lives in the app's own storage, not the browser's, so clearing Safari can't touch it. The app writes it safely (temp file, then rename) and keeps a rolling 7 days of backups, all included in the normal iCloud device backup. Export and import as a JSON file through the Files app. A one-time import brings over the ticks I already have in the web page. |
| **The sky** | Today's stars, the moon phase, the constellation line, a lifetime star count, and background stars that grow with every star I light. Lighting a star animates it from the list up into the sky. A full moon gets its own small moment. |
| **History** | The week grid as it is now, plus a month view. I can fix a past day. |
| **Habits** | Add, rename, reorder and archive. Archiving takes a habit off today's list, but its stars stay in the sky. Deleting stays possible, with undo. |
| **Day boundary** | A setting for when "today" ends (default 3 am), so a habit like "phone down by midnight" counts for the right night. |
| **Offline and private** | Fonts are bundled with the app. No network calls, accounts or analytics. |
| **Calm motion** | Smooth 60–120 fps animation. Reduce Motion swaps movement for gentle fades. |

### Later (not in v1)
- iCloud sync across devices (CloudKit)
- Home Screen and Lock Screen widgets showing tonight's moon (needs a small native Swift extension)
- "Mark done" straight from a notification without opening the app
- Habits counted in amounts (8 glasses of water as 8 small stars), weekly targets
- Seasonal skies, named constellations for milestones (100 stars, 365 stars)
- Apple Health (for example, logging a workout automatically), Shortcuts and Siri
- iPhone layout and App Store release

## 2. Screens and navigation
A small floating dock with three icons: moon, constellation, gear. The sky stays behind every screen. Switching screens pans the sky slowly instead of swapping pages, which keeps the app from feeling like a generic tracker with tabs.

1. **Tonight (home).** The sky with its moon, stars and lifetime count, plus today's star list. In landscape the sky sits on the left and the list on the right; in portrait the sky is on top. A tap lights a star, and a second tap puts it out.
2. **Constellations (history).** Week grid and month view. Tap a past day to fix it. Shows the lifetime count and when each habit was first lit.
3. **Habits and reminders (gear).** Edit habits, times, weekdays and order. Shows whether notifications are allowed, with a "send a test reminder" button. Also holds the day boundary, export and import, and the backups list.
4. **First launch (one time).** One calm screen that explains why reminders need permission, then the system prompt, then an offer to import data from the old web page.

It has to work in Split View, Slide Over and Stage Manager windows at any size.

## 3. Tech stack: recommendation
**Capacitor (a native iOS app shell) + TypeScript + Vite, with the sky kept as SVG/CSS.**

- **Why Capacitor:** it gives a real iPad app with real local notifications and its own private storage, while reusing almost all of the current HTML, CSS and SVG. The sky's look doesn't change. Native Swift widgets can be added to the same project later.
- **Plugins:** `@capacitor/local-notifications` for scheduled reminders, `@capacitor/filesystem` for the data file and backups, `@capacitor/share` for export, and `@capacitor/app` to reschedule reminders whenever the app opens.
- **Code:** plain TypeScript modules, no framework. The app is small, and a framework would add weight without making it calmer. The one structural change: today `render()` rebuilds the whole sky on every tap, which makes it jump. The new version updates only the star that changed, so its transition actually plays. Animations move elements with transform and opacity only, which the iPad's GPU draws smoothly.
- **Data:** one versioned JSON document (`habits`, `log`, `settings`, `schemaVersion`). It is small, easy to read, and easy to back up. SQLite would be overkill at this size.

**Why not the other two options**
- *Home Screen web app (PWA):* iPadOS can't schedule notifications locally from a web app. It only supports Web Push, which needs a server running all the time to send each reminder, and delivery isn't guaranteed. Storage still belongs to WebKit: deleting the icon wipes it, and the system can clear it when space runs low. That fails two of the four must-haves.
- *Rewrite in SwiftUI:* the best result long term, but it throws away the current design and means rebuilding the sky from scratch. Worth reconsidering only if widgets become the main way I use the app.

**What I need from you to build and install it:**
- A **Mac with Xcode** to build the app and put it on the iPad (cable or Wi-Fi). The web part can be built and tested here in the cloud, but iOS apps can only be signed and installed from a Mac.
- An **Apple Developer account**:
  - Free Apple ID: works, but the installed app stops opening after **7 days** and has to be reinstalled from Xcode.
  - Paid Developer Program ($99 a year): installs last a year, and TestFlight makes updates easy. **Recommended** for an app I'll open every day.

## 4. iPad limits and caveats
- **No local reminders without a native app.** As explained in section 3, a web app on iPad can't schedule notifications on the device. This is the main reason for Capacitor.
- **64 pending notifications at most per app.** "Skip the reminder when the habit is already done" means scheduling each day's reminders one by one, not as one repeating alarm. The app schedules a rolling window (about 7–12 days, sized to fit under 64) and refills it every time it opens. If I don't open it for longer than the window, reminders stop until I do. The last scheduled reminder will gently say so.
- **No background work I can rely on.** iPadOS decides when, or whether, background tasks run. Reminders don't depend on them, because they are all scheduled in advance.
- **Focus modes and Notification Summary** can delay or silence reminders. I can allow the app through my Focus. "Time Sensitive" reminders that break through Focus are possible, but I'd keep that off to stay calm.
- **No haptics.** iPads don't have the vibration motor iPhones use, so a tap gives no buzz. The animations and chime have to carry the feeling on their own.
- **Notification sound** must be a short bundled file (under 30 seconds).
- **Data safety depends on backups.** Deleting the app deletes its data, like any iOS app. The safety nets are iCloud device backups, the rolling backups, and JSON export. Real sync comes with CloudKit later.
- **7-day expiry** on a free developer account (see section 3).
- **Moving from the web page:** the old page's data sits in Safari's storage, which the app can't read. The old page gets a one-tap "Export my sky" button, and the app imports that file.

## Open questions (please answer when you approve)
1. Do you have a Mac with Xcode? Free or paid Apple Developer account?
2. Day boundary: is 3 am right?
3. When a reminder goes unanswered, one reminder only, or a gentle repeat 30 minutes later?
4. Should archived habits' stars stay in the constellation line, or only in the background sky?
