// Event alerts while the app is open (and any missed since it was last open).
// Web apps cannot wake themselves up when closed, so for alerts that must arrive
// with the app closed, an event can also be added to the device's Calendar app.
import * as store from './store.js';
import { cal, occurrences, alertAt, startLabel } from './calendar.js';

let timer = null;
let shown = new Set();
let showBanner = () => {};

export const notificationsSupported = () => 'Notification' in self && 'serviceWorker' in navigator;
export const notificationsAllowed = () => notificationsSupported() && Notification.permission === 'granted';

export async function askNotificationPermission() {
  if (!notificationsSupported()) return 'unsupported';
  try { return await Notification.requestPermission(); } catch { return 'denied'; }
}

async function check() {
  if (!cal.loaded) return;
  const now = new Date();
  const from = new Date(now); from.setDate(from.getDate() - 1);
  const to = new Date(now); to.setDate(to.getDate() + 8);
  const due = [];
  for (const occ of occurrences(from, to)) {
    if (occ.done) continue;
    const at = alertAt(occ);
    if (!at || at > now || now - at > 24 * 3600000) continue;   // only alerts due in the last day
    const key = `${occ.event.id}|${occ.date}|${occ.event.alert}`;
    if (shown.has(key)) continue;
    shown.add(key);
    due.push(occ);
  }
  if (!due.length) return;
  await store.set('alertsShown', [...shown].slice(-400));
  for (const occ of due) {
    showBanner(occ);
    if (notificationsAllowed() && document.visibilityState !== 'visible') {
      const reg = await navigator.serviceWorker.ready.catch(() => null);
      reg?.showNotification(occ.event.title || 'Chapters of Mine', {
        body: `${startLabel(occ)} \u00B7 ${occ.day.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}`,
        tag: `${occ.event.id}|${occ.date}`, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: './#calendar' }
      }).catch(() => {});
    }
  }
}

/** Starts watching for alerts. `onAlert(occurrence)` shows the in-app banner. */
export async function startAlerts(onAlert) {
  showBanner = onAlert;
  shown = new Set(await store.get('alertsShown', []));
  clearInterval(timer);
  timer = setInterval(check, 30000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  setTimeout(check, 1500);
}

export const checkAlertsNow = () => check();
