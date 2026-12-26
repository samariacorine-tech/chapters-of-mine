// Builds a standard calendar file (.ics) for one event, so it can be added to the
// iPad or iPhone Calendar app, which then gives real alerts even when this app is closed.
import { REPEATS, ALERTS } from './calendar.js';

const pad = n => String(n).padStart(2, '0');
const dateValue = iso => iso.replaceAll('-', '');
const escapeText = s => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');

/** Folds long lines at 75 bytes, as the calendar format requires. */
function fold(line) {
  const out = [];
  let rest = line;
  while (new TextEncoder().encode(rest).length > 75) {
    let cut = 74;
    while (new TextEncoder().encode(rest.slice(0, cut)).length > 74) cut--;
    out.push(rest.slice(0, cut));
    rest = ' ' + rest.slice(cut);
  }
  out.push(rest);
  return out.join('\r\n');
}

function addDaysISO(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(y, m - 1, d + n);
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
}

export function eventToICS(e) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Chapters of Mine//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${e.id}@chapters-of-mine`,
    `DTSTAMP:${stamp}`,
    `SUMMARY:${escapeText(e.title || 'Untitled')}`
  ];
  if (e.allDay) {
    lines.push(`DTSTART;VALUE=DATE:${dateValue(e.date)}`, `DTEND;VALUE=DATE:${dateValue(addDaysISO(e.date, 1))}`);
  } else {
    // Floating local time: the event stays at the same clock time wherever the device is.
    lines.push(`DTSTART:${dateValue(e.date)}T${e.start.replace(':', '')}00`, `DTEND:${dateValue(e.date)}T${(e.end || e.start).replace(':', '')}00`);
  }
  const rule = REPEATS[e.repeat];
  if (rule?.freq) {
    const parts = [`FREQ=${rule.freq.toUpperCase()}`];
    if (rule.interval > 1) parts.push(`INTERVAL=${rule.interval}`);
    if (rule.days) parts.push(`BYDAY=${rule.days.map(d => ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'][d]).join(',')}`);
    if (e.until) parts.push(`UNTIL=${dateValue(e.until)}${e.allDay ? '' : 'T235959'}`);
    lines.push(`RRULE:${parts.join(';')}`);
    for (const x of e.exceptions || []) {
      lines.push(e.allDay ? `EXDATE;VALUE=DATE:${dateValue(x)}` : `EXDATE:${dateValue(x)}T${e.start.replace(':', '')}00`);
    }
  }
  if (e.location) lines.push(`LOCATION:${escapeText(e.location)}`);
  if (e.notes) lines.push(`DESCRIPTION:${escapeText(e.notes)}`);
  const minutes = ALERTS[e.alert]?.minutes;
  if (minutes != null) {
    // All-day alerts are counted from 9:00 AM on the day, as in the app.
    const offset = e.allDay ? minutes - 540 : minutes;
    const trigger = offset >= 0 ? `-PT${offset}M` : `PT${-offset}M`;
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(e.title || 'Reminder')}`, `TRIGGER:${trigger}`, 'END:VALARM');
  }
  lines.push('END:VEVENT', 'END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
