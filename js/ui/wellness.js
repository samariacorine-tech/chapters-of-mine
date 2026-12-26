// Wellness: cycle overview, today's log, period history. Private by default.
import { esc, roman, $, localISODate, parseLocalDate } from '../util.js';
import { sectionIndex, icon } from '../sections.js';
import { state, render as rerender } from '../state.js';
import { wellness, SYMPTOMS, FLOWS, MOODS, ENERGY, logOn, emptyLog, saveLog, openPeriod, savePeriod, deletePeriod,
  overlapping, cycleNow, history, saveWellnessSettings } from '../wellness.js';
import { openSheet, confirmDialog, toast } from './dialogs.js';

const fmt = (iso, o = { month: 'short', day: 'numeric' }) => parseLocalDate(iso).toLocaleDateString(undefined, o);
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

function ui() {
  if (!state.ui.wellness) state.ui.wellness = { date: localISODate() };
  return state.ui.wellness;
}

/** A ring showing the day of the cycle. */
function ring(now) {
  const len = Math.max(now.stats.cycleLength, now.day);
  const r = 62, c = 2 * Math.PI * r;
  const frac = Math.min(1, now.day / len);
  const periodFrac = Math.min(1, now.stats.periodLength / len);
  const fertileFrom = (len - 14 - 5 - 1) / len, fertileLen = 7 / len;
  const arc = (from, size, cls) => `<circle class="${cls}" cx="80" cy="80" r="${r}" stroke-dasharray="${size * c} ${c}" stroke-dashoffset="${-from * c}"/>`;
  return `
    <svg class="cycle-ring" viewBox="0 0 160 160" aria-hidden="true">
      <g transform="rotate(-90 80 80)">
        <circle class="ring-track" cx="80" cy="80" r="${r}"/>
        ${arc(0, periodFrac, 'ring-period')}
        ${fertileFrom > periodFrac ? arc(fertileFrom, fertileLen, 'ring-fertile') : ''}
        <circle class="ring-dot" cx="${80 + r * Math.cos(frac * 2 * Math.PI)}" cy="${80 + r * Math.sin(frac * 2 * Math.PI)}" r="8"/>
      </g>
      <text x="80" y="76" text-anchor="middle" class="ring-day">${now.day}</text>
      <text x="80" y="100" text-anchor="middle" class="ring-label">CYCLE DAY</text>
    </svg>`;
}

function cycleCard() {
  const now = cycleNow();
  const open = openPeriod();
  const today = localISODate();
  const action = open
    ? `<button class="btn primary" data-act="end-period">${icon('check', 18)} Period Ended Today</button>`
    : `<button class="btn primary" data-act="start-period">${icon('plus', 18)} Period Started Today</button>`;
  if (!now) {
    return `
      <section class="cycle-card">
        <div class="cycle-intro">
          <h2>Start your cycle history</h2>
          <p class="soft">Log the first day of your period. After two or more periods, the app estimates your next one from your own history.</p>
          <div class="cycle-actions">${action}<button class="btn" data-act="add-past">Add a Past Period</button></div>
        </div>
      </section>`;
  }
  const s = now.stats;
  const nextLine = now.late
    ? `Your period was estimated ${plural(now.late, 'day')} ago.`
    : now.inPeriod ? `Period day ${now.day}.`
    : now.daysUntil === 0 ? 'Your next period may start today.'
    : `Next period in about ${plural(now.daysUntil, 'day')}.`;
  return `
    <section class="cycle-card">
      ${ring(now)}
      <div class="cycle-text">
        <p class="eyebrow">${now.inPeriod ? 'On your period' : 'Your cycle'}</p>
        <h2>${esc(nextLine)}</h2>
        <dl class="cycle-facts">
          <div><dt>Next period <span class="est">Estimate</span></dt><dd>${esc(fmt(now.nextStart, { weekday: 'short', month: 'short', day: 'numeric' }))}</dd></div>
          <div><dt>Fertile window <span class="est">Estimate</span></dt><dd>${esc(fmt(now.fertileStart))} \u2013 ${esc(fmt(now.fertileEnd))}</dd></div>
          <div><dt>Average cycle</dt><dd>${plural(s.cycleLength, 'day')}</dd></div>
          <div><dt>Average period</dt><dd>${plural(s.periodLength, 'day')}</dd></div>
        </dl>
        <p class="field-note">${s.basedOnHistory ? `Based on your last ${plural(s.cyclesCounted, 'cycle')}${s.regular === false ? '. Your cycles vary by more than a week, so these estimates are less certain' : ''}.` : 'Using a typical 28-day cycle until you log a second period.'}
          Estimates are not medical advice and not birth control.</p>
        <div class="cycle-actions">${action}<button class="btn" data-act="add-past">Add a Past Period</button></div>
      </div>
    </section>`;
}

function logCard() {
  const u = ui();
  const log = logOn(u.date) || emptyLog(u.date);
  const today = localISODate();
  return `
    <section class="well-log">
      <div class="well-log-head">
        <h2>${u.date === today ? 'How are you today?' : `How were you on ${esc(fmt(u.date, { weekday: 'long', month: 'long', day: 'numeric' }))}?`}</h2>
        <label class="field narrow"><span class="sr">Day to log</span><input type="date" id="w-date" value="${esc(u.date)}" max="${today}"></label>
      </div>
      <div class="well-row"><span class="well-label">Mood</span>
        <div class="nb-moods" role="radiogroup" aria-label="Mood">
          ${Object.entries(MOODS).map(([k, m]) => `<button role="radio" aria-checked="${log.mood === k}" data-wmood="${k}"><span aria-hidden="true">${m.face}</span><small>${esc(m.name)}</small></button>`).join('')}
        </div>
      </div>
      <div class="well-row"><span class="well-label">Energy</span>
        <div class="energy" role="radiogroup" aria-label="Energy">
          ${Object.entries(ENERGY).map(([k, v]) => `<button role="radio" aria-checked="${String(log.energy) === k}" data-energy="${k}" aria-label="${esc(v)}"><i style="height:${8 + Number(k) * 5}px"></i><small>${esc(v)}</small></button>`).join('')}
        </div>
      </div>
      <div class="well-row"><span class="well-label">Flow</span>
        <div class="segmented" role="radiogroup" aria-label="Flow">
          ${Object.entries(FLOWS).map(([k, v]) => `<button role="radio" aria-checked="${(log.flow || 'none') === k}" data-flow="${k}">${esc(v)}</button>`).join('')}
        </div>
      </div>
      <div class="well-row"><span class="well-label">Symptoms</span>
        <div class="sym-chips">
          ${SYMPTOMS.map(sy => `<button class="sym${log.symptoms.includes(sy) ? ' on' : ''}" aria-pressed="${log.symptoms.includes(sy)}" data-sym="${esc(sy)}">${esc(sy)}</button>`).join('')}
        </div>
      </div>
      <label class="field"><span>Notes</span><textarea id="w-notes" rows="3" placeholder="Anything you want to remember about this day">${esc(log.notes)}</textarea></label>
      <p class="field-note" data-saved aria-live="polite">${logOn(u.date) ? 'Saved automatically.' : 'Saves as you tap.'}</p>
    </section>`;
}

function historyCard() {
  const h = history();
  const recentLogs = [...wellness.logs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10);
  return `
    <section class="well-history">
      <h2>Period History</h2>
      ${h.length ? `<ul class="period-list">
        ${h.map(x => `
          <li><button data-period="${esc(x.period.id)}">
            <span class="pdot"></span>
            <span class="ptext"><strong>${esc(fmt(x.period.start, { month: 'long', day: 'numeric', year: 'numeric' }))}</strong>
              <small>${x.period.end ? `${plural(x.periodLength, 'day')} long` : 'In progress'}${x.cycleLength ? ` \u00B7 ${plural(x.cycleLength, 'day')} cycle` : ''}</small></span>
            ${icon('next', 18)}
          </button></li>`).join('')}
      </ul>` : '<p class="empty">No periods logged yet.</p>'}
      ${recentLogs.length ? `
        <h3 class="well-sub">Recent days</h3>
        <ul class="day-logs">
          ${recentLogs.map(l => `<li><button data-logday="${esc(l.date)}">
            <strong>${esc(fmt(l.date, { weekday: 'short', month: 'short', day: 'numeric' }))}</strong>
            <span>${MOODS[l.mood] ? MOODS[l.mood].face + ' ' : ''}${ENERGY[l.energy] ? `Energy ${esc(ENERGY[l.energy].toLowerCase())}` : ''}${l.symptoms.length ? ` \u00B7 ${esc(l.symptoms.slice(0, 3).join(', '))}${l.symptoms.length > 3 ? '\u2026' : ''}` : ''}${l.flow && l.flow !== 'none' ? ` \u00B7 ${esc(FLOWS[l.flow])} flow` : ''}</span>
          </button></li>`).join('')}
        </ul>` : ''}
    </section>`;
}

export function render() {
  return `
    <section class="wellness">
      <header class="page-head">
        <p class="eyebrow">Chapter ${roman(sectionIndex('wellness') + 1)}</p>
        <h1 class="display">Wellness</h1>
        <p class="motto">Listen to your body with kindness.</p>
      </header>
      ${cycleCard()}
      ${logCard()}
      ${historyCard()}
      <section class="set-group">
        <h2>Privacy</h2>
        <div class="set-card">
          <label class="switch-row"><span>Show period days on the Calendar<br><small class="soft">A small mark on the date, with no words</small></span><input type="checkbox" class="switch" data-wset="showOnCalendar"${wellness.settings.showOnCalendar ? ' checked' : ''}></label>
          <label class="switch-row"><span>Show cycle details on Home<br><small class="soft">Off: Home only says whether today is logged</small></span><input type="checkbox" class="switch" data-wset="showOnHome"${wellness.settings.showOnHome ? ' checked' : ''}></label>
        </div>
      </section>
    </section>`;
}

function periodSheet(existing) {
  const isNew = !existing;
  const draft = existing ? { ...existing } : { start: localISODate(), end: null, notes: '' };
  openSheet({
    title: isNew ? 'Add a Period' : 'Period',
    build(sheet, close) {
      const body = $('.sheet-body', sheet);
      $('.sheet-head-end', sheet).innerHTML = `<button class="text-btn strong" data-act="save">Save</button>`;
      body.innerHTML = `
        <section class="form-group">
          <div class="field-row">
            <label class="field"><span>First day</span><input type="date" id="p-start" value="${esc(draft.start)}" max="${localISODate()}"></label>
            <label class="field"><span>Last day</span><input type="date" id="p-end" value="${esc(draft.end || '')}" max="${localISODate()}"></label>
          </div>
          <p class="field-note">Leave the last day empty if it is still going.</p>
          <label class="field"><span>Notes</span><textarea id="p-notes" rows="3">${esc(draft.notes || '')}</textarea></label>
        </section>
        ${isNew ? '' : `<button class="btn danger-outline" data-act="delete">${icon('trash', 18)} Delete This Period</button>`}`;
      sheet.addEventListener('click', async e => {
        const b = e.target.closest('[data-act]');
        if (!b) return;
        if (b.dataset.act === 'save') {
          draft.start = $('#p-start', body).value;
          draft.end = $('#p-end', body).value || null;
          draft.notes = $('#p-notes', body).value;
          if (!draft.start) { toast('Please choose the first day'); return; }
          if (draft.end && draft.end < draft.start) { toast('The last day is before the first day'); return; }
          if (!draft.end && openPeriod() && openPeriod().id !== draft.id) { toast('Another period is still open. End it first.'); return; }
          const clash = overlapping(draft);
          if (clash) { toast(`This overlaps the period from ${fmt(clash.start)}`); return; }
          await savePeriod(draft);
          close(); rerender({ keepScroll: true }); toast('Period saved');
        } else if (b.dataset.act === 'delete') {
          const ok = await confirmDialog({ title: 'Delete this period?', message: `The period from ${fmt(existing.start, { month: 'long', day: 'numeric', year: 'numeric' })} will be removed and your estimates will update. This cannot be undone.` });
          if (ok) { await deletePeriod(existing.id); close(); rerender({ keepScroll: true }); toast('Period deleted'); }
        }
      });
    }
  });
}

let notesTimer = null;

export function bind(root) {
  const u = ui();
  const current = () => logOn(u.date) || emptyLog(u.date);
  const saved = (msg = 'Saved') => { const el = root.querySelector('[data-saved]'); if (el) el.textContent = msg; };

  root.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b) return;
    const log = { ...current(), symptoms: [...current().symptoms] };
    if (b.dataset.wmood) { log.mood = log.mood === b.dataset.wmood ? null : b.dataset.wmood; await saveLog(log); rerender({ keepScroll: true }); }
    else if (b.dataset.energy) { log.energy = String(log.energy) === b.dataset.energy ? null : Number(b.dataset.energy); await saveLog(log); rerender({ keepScroll: true }); }
    else if (b.dataset.flow) { log.flow = b.dataset.flow; await saveLog(log); rerender({ keepScroll: true }); }
    else if (b.dataset.sym) {
      const sy = b.dataset.sym;
      log.symptoms = log.symptoms.includes(sy) ? log.symptoms.filter(x => x !== sy) : [...log.symptoms, sy];
      await saveLog(log); rerender({ keepScroll: true });
    }
    else if (b.dataset.act === 'start-period') {
      const today = localISODate();
      const clash = overlapping({ start: today, end: today });
      if (clash) { toast('A period is already logged for today'); return; }
      await savePeriod({ start: today, end: null });
      rerender({ keepScroll: true }); toast('Period started. Tap Period Ended when it is over.');
    } else if (b.dataset.act === 'end-period') {
      const open = openPeriod();
      if (open) { await savePeriod({ ...open, end: localISODate() }); rerender({ keepScroll: true }); toast('Period ended'); }
    } else if (b.dataset.act === 'add-past') periodSheet(null);
    else if (b.dataset.period) periodSheet(wellness.periods.find(p => p.id === b.dataset.period));
    else if (b.dataset.logday) { u.date = b.dataset.logday; rerender({ keepScroll: false }); }
  });
  root.addEventListener('change', async e => {
    const t = e.target;
    if (t.id === 'w-date' && t.value) { u.date = t.value > localISODate() ? localISODate() : t.value; rerender({ keepScroll: true }); }
    else if (t.id === 'w-notes') { clearTimeout(notesTimer); await saveLog({ ...current(), notes: t.value }); saved('Saved automatically.'); }
    else if (t.dataset.wset) { await saveWellnessSettings({ [t.dataset.wset]: t.checked }); toast('Privacy setting saved'); }
  });
  const notes = root.querySelector('#w-notes');
  notes?.addEventListener('input', () => {
    clearTimeout(notesTimer);
    saved('Saving\u2026');
    notesTimer = setTimeout(async () => { await saveLog({ ...current(), notes: notes.value }); saved('Saved automatically.'); }, 600);
  });
}
