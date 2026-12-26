// My Files: folders and stored files. A file's bytes live in the blobs store under the file's id.
import * as store from './store.js';
import { uid } from './util.js';
import { cal, saveEvent } from './calendar.js';
import { journal, saveEntry } from './journal.js';
import { nutrition, saveMeal } from './nutrition.js';

export const library = { folders: [], files: [], loaded: false };
export const MAX_FILE = 50 * 1024 * 1024;

export async function loadFiles() {
  const [folders, files] = await Promise.all([store.records('folder'), store.records('file')]);
  library.folders = folders;
  library.files = files;
  library.loaded = true;
}

export const folderById = id => library.folders.find(f => f.id === id) || null;
export const childFolders = parentId => library.folders.filter(f => (f.parentId || null) === (parentId || null)).sort((a, b) => a.name.localeCompare(b.name));
export const filesIn = folderId => library.files.filter(f => (f.folderId || null) === (folderId || null));

/** The folder chain from the top down to `id`. */
export function pathTo(id) {
  const out = [];
  let f = folderById(id);
  while (f) { out.unshift(f); f = folderById(f.parentId); }
  return out;
}

/** Every folder inside `id`, at any depth. */
function descendants(id) {
  const out = [];
  for (const c of childFolders(id)) out.push(c, ...descendants(c.id));
  return out;
}

const uniqueName = (name, taken) => {
  if (!taken.has(name.toLowerCase())) return name;
  const dot = name.lastIndexOf('.');
  const base = dot > 0 ? name.slice(0, dot) : name, ext = dot > 0 ? name.slice(dot) : '';
  for (let i = 2; ; i++) { const n = `${base} (${i})${ext}`; if (!taken.has(n.toLowerCase())) return n; }
};

export async function createFolder(name, parentId = null) {
  const taken = new Set(childFolders(parentId).map(f => f.name.toLowerCase()));
  const folder = { id: uid(), type: 'folder', name: uniqueName(name.trim() || 'New Folder', taken), parentId, created: new Date().toISOString() };
  await store.putRecord(folder);
  library.folders.push(folder);
  return folder;
}

export async function importFile(file, folderId = null) {
  if (file.size > MAX_FILE) throw new Error(`${file.name} is over 50 MB`);
  const id = uid();
  const info = await store.putBlob(id, file);
  const taken = new Set(filesIn(folderId).map(f => f.name.toLowerCase()));
  const record = { id, type: 'file', name: uniqueName(info.name, taken), mime: info.type, size: info.size, folderId, added: info.added };
  try { await store.putRecord(record); }
  catch (err) { await store.deleteBlob(id).catch(() => {}); throw err; }
  library.files.push(record);
  return record;
}

export async function renameItem(kind, id, name) {
  const list = kind === 'folder' ? library.folders : library.files;
  const item = list.find(x => x.id === id);
  if (!item || !name.trim()) return;
  const siblings = kind === 'folder' ? childFolders(item.parentId) : filesIn(item.folderId);
  const taken = new Set(siblings.filter(x => x.id !== id).map(x => x.name.toLowerCase()));
  const next = { ...item, name: uniqueName(name.trim(), taken) };
  await store.putRecord(next);
  list.splice(list.indexOf(item), 1, next);
  if (kind === 'file') await updateReferences(id, a => ({ ...a, name: next.name }));
}

/** Folders a folder may move into (not itself or anything inside it). */
export function moveTargets(kind, id) {
  if (kind !== 'folder') return library.folders;
  const blocked = new Set([id, ...descendants(id).map(f => f.id)]);
  return library.folders.filter(f => !blocked.has(f.id));
}

export async function moveItem(kind, id, targetId) {
  const list = kind === 'folder' ? library.folders : library.files;
  const item = list.find(x => x.id === id);
  if (!item) return;
  if (kind === 'folder' && !moveTargets(kind, id).some(f => f.id === targetId) && targetId !== null) return;
  const siblings = kind === 'folder' ? childFolders(targetId) : filesIn(targetId);
  const taken = new Set(siblings.map(x => x.name.toLowerCase()));
  const next = { ...item, [kind === 'folder' ? 'parentId' : 'folderId']: targetId, name: uniqueName(item.name, taken) };
  await store.putRecord(next);
  list.splice(list.indexOf(item), 1, next);
}

/** Events and journal entries that use a stored file as an attachment. */
export function referencesTo(fileId) {
  return [
    ...cal.events.filter(e => e.attachments.some(a => a.id === fileId)).map(e => ({ kind: 'event', record: e })),
    ...journal.entries.filter(e => e.attachments.some(a => a.id === fileId)).map(e => ({ kind: 'journal', record: e })),
    ...nutrition.meals.filter(e => e.attachments.some(a => a.id === fileId)).map(e => ({ kind: 'meal', record: e }))
  ];
}

async function updateReferences(fileId, change) {
  for (const ref of referencesTo(fileId)) {
    const attachments = ref.record.attachments.map(a => a.id === fileId ? change(a) : a).filter(Boolean);
    if (ref.kind === 'event') await saveEvent({ ...ref.record, attachments });
    else if (ref.kind === 'meal') await saveMeal({ ...ref.record, attachments });
    else await saveEntry({ ...ref.record, attachments });
  }
}

/** What deleting would remove, for the confirmation message. */
export function deletionSummary(kind, id) {
  if (kind === 'file') return { files: 1, folders: 0, refs: referencesTo(id).length };
  const folders = [folderById(id), ...descendants(id)];
  const ids = new Set(folders.map(f => f.id));
  const files = library.files.filter(f => ids.has(f.folderId));
  return { files: files.length, folders: folders.length, refs: files.reduce((n, f) => n + referencesTo(f.id).length, 0) };
}

async function deleteFileRecord(id) {
  await updateReferences(id, () => null);
  await store.deleteRecord(id);
  await store.deleteBlob(id).catch(() => {});
  library.files = library.files.filter(f => f.id !== id);
}

export async function deleteItem(kind, id) {
  if (kind === 'file') return deleteFileRecord(id);
  const folders = [folderById(id), ...descendants(id)].filter(Boolean);
  const ids = new Set(folders.map(f => f.id));
  for (const f of library.files.filter(x => ids.has(x.folderId))) await deleteFileRecord(f.id);
  for (const f of folders) await store.deleteRecord(f.id);
  library.folders = library.folders.filter(f => !ids.has(f.id));
}

export function search(text) {
  const w = text.trim().toLowerCase();
  if (!w) return { folders: [], files: [] };
  return {
    folders: library.folders.filter(f => f.name.toLowerCase().includes(w)),
    files: library.files.filter(f => f.name.toLowerCase().includes(w))
  };
}

/** The attachment descriptor for a stored file. Its bytes stay owned by My Files. */
export const asAttachment = f => ({ id: f.id, name: f.name, type: f.mime, size: f.size, added: f.added, fromFiles: true });

export const sizeLabel = n => n >= 1073741824 ? `${(n / 1073741824).toFixed(1)} GB` : n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

export function kindOf(mime = '', name = '') {
  if (mime.startsWith('image/')) return 'image';
  if (mime === 'application/pdf' || name.toLowerCase().endsWith('.pdf')) return 'pdf';
  if (mime.startsWith('text/') || /\.(txt|md|csv)$/i.test(name)) return 'text';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  return 'other';
}
