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

## Phase 3 (version 0.4)
My Journal: notebook pages in seven kinds (diary, free writing, guided reflection, gratitude, accomplishment, difficult moment, lesson learned) with guided prompts, mood, lined, dotted, grid or blank paper, favorites, photos and files; search, filter by kind and mood, sort; print or save as PDF (one entry or the filtered list); asks before discarding unsaved writing. My Files: folders and subfolders, import, rename, move, delete (with a summary of what goes and which attachments it affects), search, image thumbnails, viewer for photos, PDFs, text, audio and video, storage use. Any saved file can be attached to events and journal entries. Journal pages appear on Home and in the Calendar's day view.

## Phase 4 (version 0.5)
Wellness: period start and end, history with period and cycle lengths, daily mood, energy, flow, symptoms and notes (saved as you tap), a cycle ring, and the next period and fertile window shown as estimates (averages of up to six recent cycles, 28 days until there are two periods; not medical advice or birth control). Privacy: small unlabeled period marks on the Calendar (can be turned off) and no cycle details on Home unless turned on. Nutrition: breakfast, lunch, dinner and snacks with portion, ingredients, optional calories and macros, notes and food photos; water glasses; optional goals; daily totals and a seven-day chart. Meals and water show in the Calendar's day view and on Home.

## Phase 5 (version 0.6)
Fitness: a library of 43 exercises (plus your own) by muscle group, each with step-by-step instructions and front and back body drawings with the worked muscles highlighted; tap a muscle to find exercises for it. Weekly routines with days, sets, reps and weights. A workout logger that saves each set as you go, shows what you did last time, and lets you add sets and exercises. Progress: workouts this week and month, streak, sets per week, a body map of muscles worked in the last seven days, and a strength trend per exercise (estimated one-rep max, or best reps for body-weight moves). Every built-in exercise has a drawn, moving demonstration (made in code, no downloaded images; pause button, still by default when the device asks for reduced motion), a difficulty level and a suggested number of sets, reps and rest. Routines keep a rest time for each exercise. Pounds or kilograms. Workouts and planned routines show in the Calendar's day view and on Home.

## Phase 6 (version 0.7)
Bible Study: a library of weekly and monthly studies, each with a custom cover, colors, artwork, title, book, chapter and verses. Every study has a notebook: scripture text, study notes, personal reflections, lessons learned and a prayer (saved as you write), scripture highlights in five colors with notes, a dated study journal, linked prayer requests, and printing or saving as a PDF. One study is featured on Home; featuring another never deletes the others. Prayer Journal: prayer requests (with the person, and the date and way each was answered), written prayers and thanksgiving, with filters and search. Highlights from every study gather in one place. Study notes and prayers show in the Calendar's day view.

## Lists and Budget (version 0.8)
My Lists: a to-do list for each day (optional times, notes, unfinished tasks can move to today), a grocery list sorted by aisle automatically, and a To Buy list with prices, store, and need or want. Budget: log each paycheck and give every cent a job, starting from a reusable plan of categories with fixed amounts or percentages. Every line can be renamed, re-priced, added or removed per paycheck, with a live "left to plan" count and a one-tap "put the rest in" option. Lines can be checked off when paid or moved. A monthly summary shows income, planned money and where it goes. Today's to-dos show on Home; to-dos and paychecks show in the Calendar's day view.

## Files
- `index.html`, `manifest.webmanifest`, `sw.js` (offline copy; bump VERSION on every release)
- `css/` styles and bundled fonts (SIL Open Font License)
- `js/themes.js` theme engine, `js/textures.js` drawn cheetah, leather, linen and cover art
- `js/store.js` on-device storage (settings, records, attachment files), `js/calendar.js` events, categories and repeats, `js/alerts.js` event alerts, `js/ics.js` calendar files, `js/backup.js` backup and restore, `js/journal.js` journal entries, `js/files.js` folders and files, `js/print.js` printing, `js/wellness.js` cycle and daily logs, `js/nutrition.js` meals and water, `js/exercises.js` exercise library, `js/demos.js` exercise demonstrations, `js/anatomy.js` body drawings, `js/fitness.js` routines, workouts and progress, `js/state.js` app state, `js/featured.js` Bible studies and the featured study, `js/prayer.js` prayer journal, `js/lists.js` to-dos and shopping lists, `js/budget.js` paychecks and the budget plan
- `js/ui/` binder shell, Home, Calendar, event editor, Journal, entry editor, My Files, Wellness, Nutrition, Fitness and workout sheets, Bible Study, Lists, Budget, shared attachments, featured study card and editor, Settings, chapter pages, dialogs

## Phase 7: App Lock (0.9)

- Settings > App Lock: 4-digit, 6-digit or letters-and-numbers passcode. Only a PBKDF2-SHA256 hash (310,000 rounds, random salt) is kept, in kv `security`.
- Face ID (or Touch ID) through the device's built-in authenticator (WebAuthn). Only the public key is kept; each unlock checks a fresh challenge, the "user verified" flag and the signature. The passcode always works too.
- Auto-lock: immediately, 1, 5, 15 or 60 minutes away or idle, or only by hand. While away, a privacy cover hides the page.
- Five wrong tries start a wait (30 s, 1 min, 5 min, 15 min). Locking removes the page from the screen, not just covers it.
- Forgot passcode: erase everything on this device after typing ERASE, then restore a backup.
- `security` is never put in a backup, and a restore keeps the device's own lock.
- A brand-new notebook asks for the person's name. Notebooks made before 0.9 keep the name "Samaria".
- Test: /home/user/tools/lock.js (uses a virtual authenticator for Face ID).

## Phase 8: Today (1.0)

- A "Today" tab after Home: a board of cards that stands in for Home Screen widgets (web apps cannot make real widgets). Cards: Daily Agenda, Monthly Calendar, Upcoming Events, Daily Reminders, Featured Scripture, Workout Schedule, Water, Journal, Wellness, Budget.
- Edit Cards: add, remove, move, and size (Small, Medium, Large). Saved in kv `todaySettings`. Optional "Open the app to Today".
- Journal, Wellness and Budget cards hide private details unless "Show private details" is on.
- Backup reminder on Home once 7 days pass since the last backup (new notebooks: since kv `notebookStarted`; older notebooks are reminded right away). "Remind Me Tomorrow" snoozes (kv `backupSnooze`).
- Test: /home/user/tools/td.js

## Phase 9: Testing and polish (1.0.1)

- Sweep of every section in all 6 themes, light and dark, at iPad and phone sizes: no script errors, no sideways overflow, no axe-core accessibility violations (contrast included). Script: /home/user/tools/sweep.js (writes /tmp/sweep-<size>.json).
- Fixes: calendar day buttons and week dates read the full date to VoiceOver; tab buttons no longer carry a stray aria-checked; the Today card titles are proper headings; safer handling of older wellness data.
- Nutrition "The Week" now shows calories and water as two separate small charts, each with its own scale and goal line, plus a "Show as a table" view.
- Backup round trip with every record type and a file: /home/user/tools/rt.js.

## Vision Board (1.1)

- New "Vision Board" tab after My Journal. Several boards; each is one record (type `board`) with items (photo, note, sticker, text) laid out on a 1000 x 700 grid scaled with container query units.
- Photos are shrunk to 1400 px JPEG before saving (blobs). Stickers are drawn SVG (js/stickers.js) or emoji.
- Backgrounds (Cream and Gold default, Golden Cork, Ivory Linen, Cream Marble, Blush Silk, Cheetah, Noir and Gold, Espresso Leather), borders (Gold Leaf, Ornate Gold, Double Line, Pearls, Walnut, Cheetah Band, Satin Ribbon, none) and pins (gold, pearl, ruby, washi tape, gold clip, none).
- Drag to move, corner handles to turn and resize, arrow keys to nudge, Remove with Undo. A Vision Board card can be added to Today.
- Test: /home/user/tools/vb.js

## Sign-in and sync (1.2)

- Firebase project `chapters-of-mine` (Samaria's Google account, free Spark plan). Config in js/cloud-config.js (not secret). Email/password sign-in through the Identity Toolkit REST API; data in Firestore through its REST API (no SDK, no build step).
- End-to-end encrypted: a random 256-bit notebook key encrypts every item (AES-GCM, document id as associated data). That key is stored online only after being encrypted with a key derived from the password (PBKDF2-SHA256, 310,000 rounds). Document ids are hashes, so even setting names are hidden.
- Layout under `users/{uid}/`: `meta/key`, `items/{hash}` (with `t` change time and `u` server time), `chunks/{hash}_{n}` for files in 700 KB pieces. Firestore rules: only the signed-in owner can read or write their own path.
- Sync: local changes are queued (kv `cloudState`, device only), pushed in batches, and newer changes pulled by server time. Later change wins. Deletions are encrypted tombstones. Restoring a backup makes the online notebook match it. Device-only settings: app lock, sign-in, backup reminders.
- Signing in on a device with its own entries asks: combine (online settings win, entries are added) or use only the online notebook. Password change re-locks the notebook key; after an email reset, a device that was signed in (or the old password) re-locks it.
- Tests: /home/user/tools/sync.js against the Firebase emulators (/home/user/fb, needs Java 25: `JAVA_HOME=/usr/lib/jvm/java-25-openjdk-amd64 npx firebase emulators:start --only auth,firestore --project demo-chapters`), and /home/user/tools/real.js for one real round trip with a throwaway account that it deletes.
