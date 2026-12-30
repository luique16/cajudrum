import type { ArrangementSnapshot, SerialisedArrangement } from './types/snapshots.js';
import { deserialiseArrangement } from './serialisation/deserialisers.js';
import { serialiseArrangementSnapshot } from './serialisation/serialisers.js';


// A named library of beats kept in the browser (localStorage), separate
// from session-recovery's single autosaved beat and from share links.
// Everything lives under one versioned key so the schema can evolve:
//
//   cajudrum.saves.v1 -> {version: 1, saves: [{id, name, createdAt,
//                         updatedAt, snapshot, snapshotTrackIds,
//                         snapshotPolyrhythmIds}]}
// The snapshot uses the share-link composition format; ID arrays retain
// editor-only identities. Raw ArrangementSnapshots remain readable.
//
// The store is deliberately defensive: corrupted JSON, an unexpected
// shape or individually broken saves read back as "no saves" (or just
// the intact ones) instead of crashing the app, and a full storage
// quota comes back as a result the UI can show, never as a throw that
// loses the saves that were already there.

export const BEAT_SAVES_STORAGE_KEY = 'cajudrum.saves.v1';

const SCHEMA_VERSION = 1;
const MAX_NAME_LENGTH = 80;
// Sanity caps so a hand-edited or corrupted save cannot make the loader
// chew through absurd amounts of data. Real beats are far below these.
const MAX_TRACKS = 128;
const MAX_NOTES_PER_TRACK = 100_000;
const MAX_POLYRHYTHMS_PER_TRACK = 10_000;
const MAX_SERIALISED_LENGTH = 2_000_000;

interface StoredBeatSave extends Omit<BeatSave, 'snapshot'> {
  snapshot: SerialisedArrangement
  snapshotTrackIds: number[]
  snapshotPolyrhythmIds: number[][]
}


export interface BeatSave {
  id: string
  name: string
  createdAt: number
  updatedAt: number
  snapshot: ArrangementSnapshot
}

// The slice of the Web Storage API we need. Injectable so tests (and
// any future non-browser host) can pass an in-memory storage.
export interface BeatSaveStorage {
  getItem(key:string): string | null
  setItem(key:string, value:string): void
  removeItem(key:string): void
}

export type BeatSavesResult<T> =
  | {ok: true, value: T}
  | {ok: false, error: BeatSavesError}

export type BeatSavesError =
  | 'storage-full'      // setItem threw (quota) — existing saves untouched
  | 'storage-unavailable' // no storage at all (e.g. blocked cookies/storage)
  | 'invalid-snapshot'  // snapshot failed validation, nothing was written
  | 'not-found';        // no save with that id


export interface BeatSavesStore {
  // Most recently updated first. Always fresh clones: mutating a
  // returned save never mutates the stored one.
  list(): BeatSave[]
  get(id:string): BeatSave | null
  create(name:string, snapshot:ArrangementSnapshot): BeatSavesResult<BeatSave>
  // Keeps id and createdAt, bumps updatedAt. Pass a name to rename while
  // overwriting; omit it to keep the current name.
  overwrite(id:string, snapshot:ArrangementSnapshot, name?:string): BeatSavesResult<BeatSave>
  rename(id:string, name:string): BeatSavesResult<BeatSave>
  duplicate(id:string): BeatSavesResult<BeatSave>
  remove(id:string): BeatSavesResult<boolean>
  // The whole library as a JSON string (the on-disk schema), for backup.
  exportJson(): string
  // Merges an exported library into this one. Saves whose id already
  // exists here get a fresh id, so importing never overwrites anything.
  importJson(json:string): BeatSavesResult<{imported:number, skipped:number}>
}


export function createBeatSavesStore(
  storage?: BeatSaveStorage | null,
  now: () => number = Date.now,
  generateId: () => string = defaultGenerateId
): BeatSavesStore {
  const resolvedStorage = storage === undefined ? defaultStorage() : storage;

  return {list, get, create, overwrite, rename, duplicate, remove, exportJson, importJson};


  function list(): BeatSave[] {
    return readSaves()
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map(cloneSave);
  }

  function get(id:string): BeatSave | null {
    const save = readSaves().find(candidate => candidate.id === id);
    return save ? cloneSave(save) : null;
  }

  function create(name:string, snapshot:ArrangementSnapshot): BeatSavesResult<BeatSave> {
    if (!isValidArrangementSnapshot(snapshot))
      return {ok: false, error: 'invalid-snapshot'};

    const timestamp = now();
    const save: BeatSave = {
      id: uniqueId(readSaves()),
      name: cleanName(name),
      createdAt: timestamp,
      updatedAt: timestamp,
      snapshot: cloneSnapshot(snapshot)
    };
    const saves = readSaves();
    saves.push(save);
    return writeSaves(saves, cloneSave(save));
  }

  function overwrite(id:string, snapshot:ArrangementSnapshot, name?:string): BeatSavesResult<BeatSave> {
    if (!isValidArrangementSnapshot(snapshot))
      return {ok: false, error: 'invalid-snapshot'};

    const saves = readSaves();
    const save = saves.find(candidate => candidate.id === id);
    if (!save)
      return {ok: false, error: 'not-found'};

    save.snapshot = cloneSnapshot(snapshot);
    if (name !== undefined)
      save.name = cleanName(name);
    // Invariant: a save's name and its snapshot title are the same
    // thing, so loading it titles the beat the way the library shows
    // it (and the unsaved-changes comparison has a stable reference),
    // even if the caller passed a snapshot titled something else.
    save.snapshot = {...save.snapshot, title: save.name};
    save.updatedAt = now();
    return writeSaves(saves, cloneSave(save));
  }

  function rename(id:string, name:string): BeatSavesResult<BeatSave> {
    const saves = readSaves();
    const save = saves.find(candidate => candidate.id === id);
    if (!save)
      return {ok: false, error: 'not-found'};

    save.name = cleanName(name);
    // Keep the snapshot title in step with the save name, so loading the
    // save later titles the beat the way the library shows it.
    save.snapshot = {...save.snapshot, title: save.name};
    save.updatedAt = now();
    return writeSaves(saves, cloneSave(save));
  }

  function duplicate(id:string): BeatSavesResult<BeatSave> {
    const saves = readSaves();
    const original = saves.find(candidate => candidate.id === id);
    if (!original)
      return {ok: false, error: 'not-found'};

    const timestamp = now();
    const copy: BeatSave = {
      id: uniqueId(saves),
      name: duplicateName(original.name, saves),
      createdAt: timestamp,
      updatedAt: timestamp,
      snapshot: cloneSnapshot(original.snapshot)
    };
    copy.snapshot = {...copy.snapshot, title: copy.name};
    saves.push(copy);
    return writeSaves(saves, cloneSave(copy));
  }

  function remove(id:string): BeatSavesResult<boolean> {
    const saves = readSaves();
    const remaining = saves.filter(candidate => candidate.id !== id);
    if (remaining.length === saves.length)
      return {ok: false, error: 'not-found'};
    return writeSaves(remaining, true);
  }

  function exportJson(): string {
    return JSON.stringify({version: SCHEMA_VERSION, saves: list().map(encodeSave)}, null, 2);
  }

  function importJson(json:string): BeatSavesResult<{imported:number, skipped:number}> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(json);
    } catch {
      return {ok: false, error: 'invalid-snapshot'};
    }

    const incoming = extractSaveArray(parsed);
    if (!incoming)
      return {ok: false, error: 'invalid-snapshot'};

    const saves = readSaves();
    let imported = 0;
    let skipped = 0;
    for (const candidate of incoming) {
      const save = sanitiseSave(candidate);
      if (!save) {
        skipped++;
        continue;
      }
      if (saves.some(existing => existing.id === save.id))
        save.id = uniqueId(saves);
      saves.push(save);
      imported++;
    }
    return writeSaves(saves, {imported, skipped});
  }


  // --- storage plumbing ---

  function readSaves(): BeatSave[] {
    if (!resolvedStorage)
      return [];

    let raw: string | null;
    try {
      raw = resolvedStorage.getItem(BEAT_SAVES_STORAGE_KEY);
    } catch {
      return []; // Storage blocked: behave as an empty library.
    }
    if (!raw)
      return [];

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return []; // Corrupted JSON: empty library, never a crash.
    }

    const candidates = extractSaveArray(parsed);
    if (!candidates)
      return [];

    const saves: BeatSave[] = [];
    const seenIds = new Set<string>();
    for (const candidate of candidates) {
      const save = sanitiseSave(candidate);
      if (save && !seenIds.has(save.id)) {
        seenIds.add(save.id);
        saves.push(save);
      }
    }
    return saves;
  }

  function writeSaves<T>(saves:BeatSave[], value:T): BeatSavesResult<T> {
    if (!resolvedStorage)
      return {ok: false, error: 'storage-unavailable'};

    let serialisedSaves: string;
    try {
      serialisedSaves = JSON.stringify({version: SCHEMA_VERSION, saves: saves.map(encodeSave)});
    } catch {
      return {ok: false, error: 'invalid-snapshot'};
    }

    try {
      resolvedStorage.setItem(BEAT_SAVES_STORAGE_KEY, serialisedSaves);
    } catch {
      // Quota full (or storage revoked mid-session). The previous value
      // is still in storage, so existing saves survive; the UI tells
      // the user to delete something or export a backup.
      return {ok: false, error: 'storage-full'};
    }
    return {ok: true, value};
  }

  function uniqueId(saves:BeatSave[]): string {
    let id = generateId();
    for (let attempt = 0; saves.some(save => save.id === id) && attempt < 100; attempt++)
      id = generateId();
    return id;
  }
}


// Which name an overwrite should end up with. The beat's current title
// wins, so renaming the beat on the page and then saving (Ctrl+S)
// renames the open save too, instead of the save's old name silently
// reverting the rename. A blank title never renames a save to blank:
// the existing name is kept.
export function resolveOverwriteName(currentTitle:string, existingName:string): string {
  return currentTitle.trim() || existingName;
}


// Minimal shape validation, strict enough that a broken save cannot
// break the loader, loose enough for snapshots from older versions.
export function isValidArrangementSnapshot(value:unknown): value is ArrangementSnapshot {
  if (!isRecord(value))
    return false;
  if (typeof value.title !== 'string')
    return false;

  const timeParams = value.timeParams;
  if (!isRecord(timeParams))
    return false;
  if (typeof timeParams.timeSignature !== 'string' || typeof timeParams.pulse !== 'string')
    return false;
  if (!isPositiveFinite(timeParams.tempo) || !isPositiveFinite(timeParams.stepResolution))
    return false;
  if (!Number.isInteger(timeParams.length) || (timeParams.length as number) < 1)
    return false;

  if (!Array.isArray(value.tracks) || value.tracks.length > MAX_TRACKS)
    return false;

  return value.tracks.every(isValidTrackSnapshot);
}


function isValidTrackSnapshot(value:unknown): boolean {
  if (!isRecord(value))
    return false;
  if (typeof value.id !== 'number' || !Number.isFinite(value.id))
    return false;
  if (typeof value.instrumentId !== 'string' || value.instrumentId.length === 0)
    return false;
  if (!Array.isArray(value.notes) || value.notes.length > MAX_NOTES_PER_TRACK)
    return false;
  if (!value.notes.every(note => typeof note === 'string'))
    return false;
  if (!Array.isArray(value.polyrhythms) || value.polyrhythms.length > MAX_POLYRHYTHMS_PER_TRACK)
    return false;
  return value.polyrhythms.every(polyrhythm =>
    isRecord(polyrhythm)
    && typeof polyrhythm.id === 'number' && Number.isFinite(polyrhythm.id)
    && Number.isInteger(polyrhythm.start) && (polyrhythm.start as number) >= 0
    && Number.isInteger(polyrhythm.end) && (polyrhythm.end as number) >= 0
    && Number.isInteger(polyrhythm.length) && (polyrhythm.length as number) >= 1
  );
}


// Accepts the versioned envelope, and a bare array for hand-made files.
function extractSaveArray(parsed:unknown): unknown[] | null {
  if (Array.isArray(parsed))
    return parsed;
  if (isRecord(parsed) && Array.isArray(parsed.saves))
    return parsed.saves;
  return null;
}


function sanitiseSave(candidate:unknown): BeatSave | null {
  if (!isRecord(candidate))
    return null;
  if (typeof candidate.id !== 'string' || candidate.id.length === 0)
    return null;

  const snapshot = decodeSnapshot(candidate.snapshot, candidate.snapshotTrackIds, candidate.snapshotPolyrhythmIds);
  if (!snapshot)
    return null;

  const createdAt = isFiniteNumber(candidate.createdAt) ? candidate.createdAt : 0;
  const updatedAt = isFiniteNumber(candidate.updatedAt) ? candidate.updatedAt : createdAt;
  return {
    id: candidate.id,
    name: cleanName(typeof candidate.name === 'string' ? candidate.name : ''),
    createdAt,
    updatedAt,
    snapshot
  };
}


function encodeSave(save:BeatSave): StoredBeatSave {
  return {
    ...save,
    snapshot: serialiseArrangementSnapshot(save.snapshot),
    snapshotTrackIds: save.snapshot.tracks.map(track => track.id),
    snapshotPolyrhythmIds: save.snapshot.tracks.map(track =>
      track.polyrhythms.map(polyrhythm => polyrhythm.id)
    )
  };
}


function decodeSnapshot(
  value:unknown,
  trackIds:unknown,
  polyrhythmIds:unknown
): ArrangementSnapshot | null {
  if (isValidArrangementSnapshot(value))
    return cloneSnapshot(value);
  if (!isSerialisedArrangement(value))
    return null;

  let snapshot: ArrangementSnapshot;
  try {
    snapshot = deserialiseArrangement(value);
  } catch {
    return null;
  }
  if (!isValidArrangementSnapshot(snapshot))
    return null;

  if (Array.isArray(trackIds) && trackIds.length === snapshot.tracks.length
      && trackIds.every(isFiniteNumber)) {
    snapshot.tracks.forEach((track, trackIndex) => {
      track.id = trackIds[trackIndex];
    });
  }
  if (Array.isArray(polyrhythmIds) && polyrhythmIds.length === snapshot.tracks.length) {
    snapshot.tracks.forEach((track, trackIndex) => {
      const ids = polyrhythmIds[trackIndex];
      if (Array.isArray(ids) && ids.length === track.polyrhythms.length
          && ids.every(isFiniteNumber)) {
        track.polyrhythms.forEach((polyrhythm, polyrhythmIndex) => {
          polyrhythm.id = ids[polyrhythmIndex];
        });
      }
    });
  }
  return snapshot;
}


function isSerialisedArrangement(value:unknown): value is SerialisedArrangement {
  return isRecord(value)
    && typeof value.title === 'string'
    && typeof value.composition === 'string'
    && value.composition.length <= MAX_SERIALISED_LENGTH
    && (value.version === 1 || value.version === 2);
}


function cleanName(name:string): string {
  const trimmed = name.trim().slice(0, MAX_NAME_LENGTH);
  return trimmed || 'Beat sem nome';
}


function duplicateName(name:string, saves:BeatSave[]): string {
  const taken = new Set(saves.map(save => save.name));
  const firstChoice = cleanName(`${name} (cópia)`);
  if (!taken.has(firstChoice))
    return firstChoice;
  for (let suffix = 2; ; suffix++) {
    const choice = cleanName(`${name} (cópia ${suffix})`);
    if (!taken.has(choice))
      return choice;
  }
}


function cloneSave(save:BeatSave): BeatSave {
  return {...save, snapshot: cloneSnapshot(save.snapshot)};
}


function cloneSnapshot(snapshot:ArrangementSnapshot): ArrangementSnapshot {
  // Snapshots are plain JSON by design, so this is a safe deep clone
  // that also drops anything non-serialisable a caller snuck in.
  return JSON.parse(JSON.stringify(snapshot)) as ArrangementSnapshot;
}


function defaultStorage(): BeatSaveStorage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null; // Accessing localStorage itself can throw when blocked.
  }
}


function defaultGenerateId(): string {
  // Same approach as session-recovery's generateSessionId.
  const cryptoObject = typeof crypto !== 'undefined' ? crypto : undefined;
  if (cryptoObject?.randomUUID)
    return cryptoObject.randomUUID();
  const randomNumber = Math.floor(Math.random() * 10_000_000_000);
  return `${randomNumber}-${Date.now()}`;
}


function isRecord(value:unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}


function isFiniteNumber(value:unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}


function isPositiveFinite(value:unknown): boolean {
  return isFiniteNumber(value) && value > 0;
}
