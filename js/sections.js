// The binder's sections, in tab order. Icons are drawn inline (no icon files).

export const SECTIONS = [
  { id: 'home', title: 'Home', phase: 1, motto: 'My Life. My Growth. My Chapters.', icon: 'home', features: [] },
  { id: 'calendar', title: 'Calendar', phase: 2, motto: 'Every day holds a page worth keeping.', icon: 'calendar',
    features: ['Month, week and day views', 'Appointments, birthdays, anniversaries, reminders and deadlines',
      'Recurring events and color-coded categories', 'A daily overview that gathers everything from that date', 'Attachments on any event'] },
  { id: 'journal', title: 'My Journal', phase: 3, motto: 'Write it down. It is part of your story.', icon: 'journal',
    features: ['Entries that look like notebook pages', 'Diary, free writing, guided reflections and gratitude',
      'Mood, accomplishments, difficult moments and lessons learned', 'Photos and documents on any page', 'Search, sort, filter, export and print'] },
  { id: 'wellness', title: 'Wellness', phase: 4, motto: 'Listen to your body with kindness.', icon: 'leaf',
    features: ['Period start and end dates and cycle history', 'Symptoms, mood, energy and personal notes',
      'Next-cycle estimates, always labeled as estimates', 'Calendar integration, kept private'] },
  { id: 'nutrition', title: 'Nutrition', phase: 4, motto: 'Nourish the life you are building.', icon: 'cup',
    features: ['Breakfast, lunch, dinner and snacks', 'Water, ingredients and portion sizes',
      'Optional calories, protein, carbohydrates and fat', 'Food photos', 'Daily and weekly summaries'] },
  { id: 'fitness', title: 'Fitness', phase: 5, motto: 'Strength, one chapter at a time.', icon: 'dumbbell',
    features: ['Exercise library by muscle group', 'Front and rear anatomy with the target muscles highlighted',
      'Weekly routine builder', 'Weights, reps and completed workouts', 'Progress and strength trends'] },
  { id: 'bible', title: 'Bible Study', phase: 6, motto: 'Thy word is a lamp unto my feet. (Psalm 119:105)', icon: 'bible',
    features: ['Weekly and monthly studies with custom covers', 'Scripture references, notes and highlights',
      'Prayer journal and prayer requests', 'Lessons learned', 'One study featured on Home at a time'] },
  { id: 'lists', title: 'My Lists', phase: 6, motto: 'A clear list, a calm mind.', icon: 'list',
    features: ["Today's to-do list", 'Grocery list', 'Things to buy'] },
  { id: 'budget', title: 'Budget', phase: 6, motto: 'Every cent with a purpose.', icon: 'wallet',
    features: ['Each paycheck', 'A plan for where every cent goes', 'Monthly summary'] },
  { id: 'files', title: 'My Files', phase: 3, motto: 'Every keepsake, safely in its place.', icon: 'folder',
    features: ['Photos, PDFs and documents', 'Folders and subfolders', 'Rename, move, delete and search',
      'Previews', 'Attach files to events, entries and workouts'] },
  { id: 'settings', title: 'Settings', phase: 1, motto: 'Make this binder your own.', icon: 'gear', features: [] }
];

export const sectionById = id => SECTIONS.find(s => s.id === id) || SECTIONS[0];
export const sectionIndex = id => Math.max(0, SECTIONS.findIndex(s => s.id === id));

const paths = {
  home: '<path d="M4 11.5 12 5l8 6.5"/><path d="M6.5 10v9h11v-9"/><path d="M10 19v-5h4v5"/>',
  calendar: '<rect x="4" y="5.5" width="16" height="14" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  journal: '<path d="M6 4h11a1.5 1.5 0 0 1 1.5 1.5v14H7.5A1.5 1.5 0 0 1 6 18V4Z"/><path d="M6 18a1.5 1.5 0 0 1 1.5-1.5h11M9.5 8h6"/>',
  leaf: '<path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14"/><path d="M5 19c3-4 6-6.5 9-8"/>',
  cup: '<path d="M7 4v6a3 3 0 0 0 6 0V4M10 4v16"/><path d="M17 4c-1.5 1-2 3-2 6h2v10"/>',
  dumbbell: '<path d="M3.5 12h17M6 8v8M3.5 9.5v5M18 8v8M20.5 9.5v5"/>',
  bible: '<path d="M6 4h11.5v16H7.5A1.5 1.5 0 0 1 6 18.5V4Z"/><path d="M11.75 7.5v6M9.5 9.5h4.5"/>',
  folder: '<path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4l2 2h8a1.5 1.5 0 0 1 1.5 1.5V18a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18V7.5Z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M6 18l1.6-1.6M16.4 7.6 18 6"/>',
  book: '<path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5Z"/><path d="M12 6.5v13"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  chevronLeft: '<path d="M14 6l-6 6 6 6"/><path d="M19 6l-6 6 6 6" opacity=".55"/>',
  chevronRight: '<path d="M10 6l6 6-6 6"/><path d="M5 6l6 6-6 6" opacity=".55"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  pencil: '<path d="M15.5 5.5l3 3L8 19H5v-3L15.5 5.5Z"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16Z"/><path d="M10 20.5h4"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
  gift: '<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M3.5 9h17M12 9v11M12 9c-1-3-5-4-5-1.5S12 9 12 9Zm0 0c1-3 5-4 5-1.5S12 9 12 9Z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  shield: '<path d="M12 3.5 5 6v6c0 4.5 3 7.5 7 8.5 4-1 7-4 7-8.5V6l-7-2.5Z"/><path d="M9 12l2 2 4-4"/>',
  share: '<path d="M12 4v11M8 8l4-4 4 4"/><path d="M6 11v8h12v-8"/>',
  heart: '<path d="M12 19.5s-7.5-4.6-7.5-10A4 4 0 0 1 12 7a4 4 0 0 1 7.5 2.5c0 5.4-7.5 10-7.5 10Z"/>',
  flag: '<path d="M6 20.5V4.5M6 5h11l-2.5 4L17 13H6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12.5h8L17 7M10.5 10.5v6M13.5 10.5v6"/>',
  clip: '<path d="M19 11.5l-7 7a4.5 4.5 0 0 1-6.4-6.4l7.6-7.6a3 3 0 0 1 4.2 4.2l-7.4 7.4a1.5 1.5 0 0 1-2.1-2.1L14.5 7.5"/>',
  prev: '<path d="M14.5 6l-6 6 6 6"/>',
  next: '<path d="M9.5 6l6 6-6 6"/>',
  pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.3"/>',
  download: '<path d="M12 4v11M8 11l4 4 4-4"/><path d="M5 19.5h14"/>',
  upload: '<path d="M12 15.5v-11M8 8.5l4-4 4 4"/><path d="M5 19.5h14"/>',
  repeat: '<path d="M5 10V9a3 3 0 0 1 3-3h10l-3-3M19 14v1a3 3 0 0 1-3 3H6l3 3"/>',
  tag: '<path d="M4 4h7.5l8.5 8.5-7.5 7.5L4 11.5V4Z"/><circle cx="8.5" cy="8.5" r="1.4"/>',
  list: '<path d="M9.5 7h10M9.5 12h10M9.5 17h10"/><path d="m4 7 1.2 1.2L7.5 6M4 12l1.2 1.2L7.5 11"/><circle cx="5.5" cy="17" r="1.2"/>',
  wallet: '<path d="M4.5 7.5A2 2 0 0 1 6.5 5.5h10v3"/><rect x="4.5" y="8.5" width="15" height="11" rx="2"/><path d="M15 14h4.5"/><circle cx="15.8" cy="14" r=".6"/>',
  cart: '<path d="M3.5 5h2l2 10h10l2-7H7"/><circle cx="9.5" cy="18.5" r="1.3"/><circle cx="16.5" cy="18.5" r="1.3"/>',
  bag: '<path d="M6 8h12l-1 11.5H7L6 8Z"/><path d="M9 8V7a3 3 0 0 1 6 0v1"/>',
  lock: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>'
};

export function icon(name, size = 22, extra = '') {
  return `<svg class="ic" ${extra} width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ''}</svg>`;
}
