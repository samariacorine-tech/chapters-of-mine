// Keeps a copy of the app on the device so it opens without internet.
// Your entries are not here: they live in the app's own storage on the device.
const VERSION = 'chapters-v1.2.0';
const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/fonts.css',
  'css/app.css',
  'js/app.js',
  'js/store.js',
  'js/state.js',
  'js/themes.js',
  'js/textures.js',
  'js/sections.js',
  'js/util.js',
  'js/bible.js',
  'js/featured.js',
  'js/calendar.js',
  'js/alerts.js',
  'js/backup.js',
  'js/ics.js',
  'js/journal.js',
  'js/files.js',
  'js/print.js',
  'js/wellness.js',
  'js/nutrition.js',
  'js/exercises.js',
  'js/anatomy.js',
  'js/fitness.js',
  'js/demos.js',
  'js/prayer.js',
  'js/lists.js',
  'js/budget.js',
  'js/lock.js',
  'js/board.js',
  'js/stickers.js',
  'js/sync.js',
  'js/cloud-config.js',
  'js/ui/shell.js',
  'js/ui/home.js',
  'js/ui/featured-ui.js',
  'js/ui/settings.js',
  'js/ui/chapter.js',
  'js/ui/dialogs.js',
  'js/ui/calendar.js',
  'js/ui/event-editor.js',
  'js/ui/attachments.js',
  'js/ui/journal.js',
  'js/ui/entry-editor.js',
  'js/ui/files.js',
  'js/ui/wellness.js',
  'js/ui/nutrition.js',
  'js/ui/fitness.js',
  'js/ui/workout.js',
  'js/ui/bible.js',
  'js/ui/lists.js',
  'js/ui/budget.js',
  'js/ui/lock.js',
  'js/ui/today.js',
  'js/ui/board.js',
  'js/ui/account.js',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'fonts/bodoni-moda-italic-400.woff2',
  'fonts/bodoni-moda-normal-400.woff2',
  'fonts/dm-serif-display-italic-400.woff2',
  'fonts/dm-serif-display-normal-400.woff2',
  'fonts/fraunces-italic-400.woff2',
  'fonts/fraunces-normal-400.woff2',
  'fonts/inter-normal-400.woff2',
  'fonts/lora-italic-400.woff2',
  'fonts/lora-normal-400.woff2',
  'fonts/montserrat-italic-400.woff2',
  'fonts/montserrat-normal-400.woff2',
  'fonts/nunito-italic-400.woff2',
  'fonts/nunito-normal-400.woff2',
  'fonts/playfair-display-italic-400.woff2',
  'fonts/playfair-display-normal-400.woff2',
  'fonts/cormorant-garamond-latin-400-normal.woff2',
  'fonts/cormorant-garamond-latin-400-italic.woff2',
  'fonts/cormorant-garamond-latin-500-normal.woff2',
  'fonts/cormorant-garamond-latin-600-normal.woff2',
  'fonts/source-serif-4-latin-400-normal.woff2',
  'fonts/source-serif-4-latin-400-italic.woff2',
  'fonts/source-serif-4-latin-600-normal.woff2'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network first for the page itself (so updates arrive), cache first for everything else.
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(VERSION).then(c => c.put('index.html', copy));
        return res;
      }).catch(() => caches.match('index.html'))
    );
    return;
  }
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(VERSION).then(c => c.put(req, copy));
      }
      return res;
    }))
  );
});

// Tapping an event notification opens (or brings forward) the app at the Calendar.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || './', self.registration.scope).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const open = list.find(c => c.url.startsWith(self.registration.scope));
    if (open) { open.navigate(url).catch(() => {}); return open.focus(); }
    return self.clients.openWindow(url);
  }));
});
