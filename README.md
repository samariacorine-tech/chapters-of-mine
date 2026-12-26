# Chapters of Mine (web app)

*My Life. My Growth. My Chapters.*

A private iPad binder that runs in Safari and installs to the Home Screen. Entries are saved only in the app's own storage on the device (IndexedDB). Nothing is sent to a server.

## Install on the iPad
1. Open the link in Safari.
2. Tap Share, then Add to Home Screen.
3. Open Chapters of Mine from its new icon. It works without internet from then on.

## Phase 1 (version 0.1)
Six themes with light and dark versions, binder tabs (labeled, icons, hidden), floating glass menu, Home with greeting, date, featured Bible study and daily overview, featured study editor with eight cover designs and three card styles (earlier studies are kept), full appearance settings, offline support, app icon.

## Files
- `index.html`, `manifest.webmanifest`, `sw.js` (offline copy; bump VERSION on every release)
- `css/` styles and bundled fonts (SIL Open Font License)
- `js/themes.js` theme engine, `js/textures.js` drawn cheetah, leather, linen and cover art
- `js/store.js` on-device storage, `js/state.js` app state, `js/featured.js` featured study
- `js/ui/` binder shell, Home, featured study card and editor, Settings, chapter pages, dialogs
