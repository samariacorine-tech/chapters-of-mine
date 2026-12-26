# Chapters of Mine (web app)

*My Life. My Growth. My Chapters.*

A private iPad binder that runs in Safari and installs to the Home Screen. Entries are saved only in the app's own storage on the device (IndexedDB). Nothing is sent to a server.

## Install on the iPad
1. Open the link in Safari.
2. Tap Share, then Add to Home Screen.
3. Open Chapters of Mine from its new icon. It works without internet from then on.

## Phase 1 (version 0.1)
Six themes with light and dark versions, binder tabs (labeled, icons, hidden), floating glass menu, Home with greeting, date, featured Bible study and daily overview, featured study editor with eight cover designs and three card styles (earlier studies are kept), full appearance settings, offline support, app icon.

## Version 0.2
Works in phone browsers, crisper cheetah print, each theme brings its own fonts and bolder colors, animated theme switch.

## Phase 2 (version 0.3)
Calendar with month, week and day views; appointments, birthdays, anniversaries, reminders and deadlines; repeating events (daily, weekdays, weekly, every 2 weeks, monthly, yearly, with an optional last date; delete one date or all); color categories with filters; alerts while the app is open, plus "Add to Calendar App" (.ics) for alerts when it is closed; photo and file attachments; reminders you can tick off; live calendar cards on Home. Backups: one `.chapters` file with everything, optionally locked with a password (AES-GCM, PBKDF2-SHA256 310,000 rounds); restore replaces everything in one step.

## Files
- `index.html`, `manifest.webmanifest`, `sw.js` (offline copy; bump VERSION on every release)
- `css/` styles and bundled fonts (SIL Open Font License)
- `js/themes.js` theme engine, `js/textures.js` drawn cheetah, leather, linen and cover art
- `js/store.js` on-device storage (settings, records, attachment files), `js/calendar.js` events, categories and repeats, `js/alerts.js` event alerts, `js/ics.js` calendar files, `js/backup.js` backup and restore, `js/state.js` app state, `js/featured.js` featured study
- `js/ui/` binder shell, Home, Calendar, event editor, featured study card and editor, Settings, chapter pages, dialogs
