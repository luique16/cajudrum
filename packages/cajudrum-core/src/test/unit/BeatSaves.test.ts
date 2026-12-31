// This import must stay first: it installs the AudioContext/fetch mocks
// that Library/loadAudio need when CajuDrum is imported below.
import '../lib/set-global-mocks.js';

import { describe, it, assert, beforeEach } from 'vitest';
import {
  BEAT_SAVES_STORAGE_KEY,
  createBeatSavesStore,
  isValidArrangementSnapshot,
  resolveOverwriteName,
  type BeatSaveStorage,
  type BeatSavesStore
} from '../../prod/BeatSaves.js';
import { createCajuDrum } from '../../prod/CajuDrum.js';
import { getLibrary } from '../../prod/Library.js';
import { serialiseArrangementSnapshot } from '../../prod/serialisation/serialisers.js';
import type { ArrangementSnapshot } from '../../prod/types/snapshots.js';


// In-memory storage with an optional quota, so the "storage full" path
// can be tested without a browser.
class MemoryStorage implements BeatSaveStorage {
  private data = new Map<string, string>();
  maxBytes = Infinity;

  getItem(key:string): string | null {
    return this.data.get(key) ?? null;
  }

  setItem(key:string, value:string): void {
    if (value.length > this.maxBytes) {
      const error = new Error('QuotaExceededError');
      error.name = 'QuotaExceededError';
      throw error;
    }
    this.data.set(key, value);
  }

  removeItem(key:string): void {
    this.data.delete(key);
  }
}


function makeSnapshot(title:string, tempo = 120, firstNote = '1'): ArrangementSnapshot {
  return {
    title,
    timeParams: {timeSignature: '4/4', tempo, length: 1, pulse: '1/4', stepResolution: 16},
    tracks: [{
      id: 1,
      instrumentId: 't',
      notes: [firstNote, '0', '2', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0'],
      polyrhythms: []
    }]
  };
}


function packedTestInstrument(id:string, styleCount:number, displayOrder:number) {
  return {
    id,
    displayOrder,
    displayName: id,
    icon: '',
    colourGroup: 'blue',
    packedNoteStyles: Array.from({length: styleCount}, (_, index) => ({
      id: String(index + 1),
      file: `style-${index + 1}.mp3`,
      symbol: {string: String(index + 1)}
    }))
  };
}


getLibrary().load([
  packedTestInstrument('t', 2, 0),
  packedTestInstrument('a', 2, 1),
  packedTestInstrument('b', 2, 2),
  packedTestInstrument('d', 2, 3),
  packedTestInstrument('r', 7, 4),
  packedTestInstrument('c', 4, 5),
  packedTestInstrument('h', 2, 6),
  packedTestInstrument('m', 2, 7),
  packedTestInstrument('l', 2, 8)
]);


function makeHitPattern(count:number, hits:number, styleCount:number): string[] {
  const notes = Array.from({length: count}, () => '0');
  for (let hit = 0; hit < hits; hit++)
    notes[Math.floor(hit * count / hits)] = String(hit % styleCount + 1);
  return notes;
}


function makeAcceptanceSnapshot(): ArrangementSnapshot {
  const timeParams = {
    timeSignature: '4/4',
    tempo: 130,
    length: 5,
    pulse: '1/4',
    stepResolution: 16
  };
  return {
    title: 'Teste de repique e caixa',
    timeParams,
    tracks: [
      {id: 101, instrumentId: 'a', notes: makeHitPattern(80, 12, 2), polyrhythms: []},
      {id: 102, instrumentId: 'b', notes: makeHitPattern(80, 16, 2), polyrhythms: []},
      {id: 103, instrumentId: 'd', notes: makeHitPattern(80, 16, 2), polyrhythms: []},
      {
        id: 104, instrumentId: 'r', notes: makeHitPattern(82, 60, 7),
        polyrhythms: [{id: 501, start: 2, end: 9, length: 10}]
      },
      {id: 105, instrumentId: 'c', notes: makeHitPattern(80, 32, 4), polyrhythms: []},
      {id: 106, instrumentId: 'h', notes: makeHitPattern(80, 10, 2), polyrhythms: []},
      {id: 107, instrumentId: 'm', notes: makeHitPattern(80, 4, 2), polyrhythms: []},
      {id: 108, instrumentId: 'l', notes: makeHitPattern(80, 4, 2), polyrhythms: []}
    ]
  };
}


function withoutGeneratedIds(snapshot:ArrangementSnapshot) {
  return {
    title: snapshot.title,
    timeParams: snapshot.timeParams,
    tracks: snapshot.tracks.map(track => ({
      instrumentId: track.instrumentId,
      notes: track.notes,
      polyrhythms: track.polyrhythms.map(({start, end, length}) => ({start, end, length}))
    }))
  };
}


let storage: MemoryStorage;
let clock: number;
let idCounter: number;
let store: BeatSavesStore;

function setupStore(): void {
  storage = new MemoryStorage();
  clock = 1_000;
  idCounter = 0;
  store = createBeatSavesStore(storage, () => clock, () => `save-${++idCounter}`);
}


describe('BeatSaves: named beat library in browser storage', function() {

  beforeEach(setupStore);

  it('saves and lists beats, most recently updated first', () => {
    const first = store.create('Primeiro', makeSnapshot('Primeiro'));
    clock = 2_000;
    const second = store.create('Segundo', makeSnapshot('Segundo'));
    assert.isTrue(first.ok && second.ok);
    if (!first.ok || !second.ok) return;

    const saves = store.list();
    assert.deepEqual(saves.map(save => save.name), ['Segundo', 'Primeiro']);
    assert.equal(saves[1].createdAt, 1_000);
    assert.equal(saves[1].updatedAt, 1_000);
    assert.equal(store.get(first.value.id)?.name, 'Primeiro');
    assert.isNull(store.get('nope'));

    // The on-disk shape is the versioned envelope.
    const raw = JSON.parse(storage.getItem(BEAT_SAVES_STORAGE_KEY));
    assert.equal(raw.version, 1);
    assert.lengthOf(raw.saves, 2);
    assert.deepEqual(raw.saves[0].snapshot, first.value.snapshot);
  });

  it('round-trips the many-style repique and caixa without lossy share-link conversion', () => {
    const snapshot = makeAcceptanceSnapshot();
    const created = store.create(snapshot.title, snapshot);
    assert.isTrue(created.ok);
    if (!created.ok) return;

    const raw = JSON.parse(storage.getItem(BEAT_SAVES_STORAGE_KEY));
    assert.deepEqual(raw.saves[0].snapshot, snapshot);
    const savedSnapshot = store.get(created.value.id)?.snapshot;
    assert.isNotNull(savedSnapshot);
    if (!savedSnapshot) return;
    assert.deepEqual(savedSnapshot, snapshot);
    assert.deepEqual(withoutGeneratedIds(savedSnapshot), withoutGeneratedIds(snapshot));
  });

  it('reads legacy snapshot saves and imports legacy JSON backups', () => {
    const oldSnapshot = makeSnapshot('Salvo antigo');
    const legacySave = {
      id: 'legacy',
      name: oldSnapshot.title,
      createdAt: 1,
      updatedAt: 2,
      snapshot: oldSnapshot
    };
    storage.setItem(BEAT_SAVES_STORAGE_KEY, JSON.stringify({version: 1, saves: [legacySave]}));
    assert.deepEqual(store.get('legacy')?.snapshot, oldSnapshot);
    const renamed = store.rename('legacy', 'Migrado');
    assert.isTrue(renamed.ok);
    const migrated = JSON.parse(storage.getItem(BEAT_SAVES_STORAGE_KEY));
    assert.deepEqual(migrated.saves[0].snapshot, store.get('legacy')?.snapshot);

    const importedStorage = new MemoryStorage();
    const importedStore = createBeatSavesStore(importedStorage, () => 3, () => 'imported');
    const imported = importedStore.importJson(JSON.stringify({version: 1, saves: [legacySave]}));
    assert.isTrue(imported.ok);
    assert.deepEqual(importedStore.get('legacy')?.snapshot, oldSnapshot);
    const rewritten = JSON.parse(importedStorage.getItem(BEAT_SAVES_STORAGE_KEY));
    assert.deepEqual(rewritten.saves[0].snapshot, oldSnapshot);
  });

  it('continues reading saves written with the previous share-link format', () => {
    const snapshot = makeAcceptanceSnapshot();
    storage.setItem(BEAT_SAVES_STORAGE_KEY, JSON.stringify({
      version: 1,
      saves: [{
        id: 'serialized-legacy',
        name: snapshot.title,
        createdAt: 1,
        updatedAt: 2,
        snapshot: serialiseArrangementSnapshot(snapshot),
        snapshotTrackIds: snapshot.tracks.map(track => track.id),
        snapshotPolyrhythmIds: snapshot.tracks.map(track =>
          track.polyrhythms.map(polyrhythm => polyrhythm.id)
        )
      }]
    }));

    assert.deepEqual(store.get('serialized-legacy')?.snapshot, snapshot);
  });

  it('returned saves are clones: mutating them does not touch storage', () => {
    const created = store.create('Original', makeSnapshot('Original'));
    assert.isTrue(created.ok);
    if (!created.ok) return;
    created.value.name = 'Mexido';
    created.value.snapshot.tracks[0].notes[0] = '9';
    const listed = store.list();
    assert.equal(listed[0].name, 'Original');
    assert.equal(listed[0].snapshot.tracks[0].notes[0], '1');
  });

  it('overwrite keeps id and createdAt, bumps updatedAt, replaces the beat', () => {
    const created = store.create('Beat', makeSnapshot('Beat', 120));
    assert.isTrue(created.ok);
    if (!created.ok) return;

    clock = 5_000;
    const overwritten = store.overwrite(created.value.id, makeSnapshot('Beat', 90, '2'));
    assert.isTrue(overwritten.ok);
    if (!overwritten.ok) return;
    assert.equal(overwritten.value.id, created.value.id);
    assert.equal(overwritten.value.createdAt, 1_000);
    assert.equal(overwritten.value.updatedAt, 5_000);
    assert.equal(overwritten.value.snapshot.timeParams.tempo, 90);
    assert.equal(store.get(created.value.id)?.snapshot.tracks[0].notes[0], '2');

    const missing = store.overwrite('nope', makeSnapshot('X'));
    assert.isFalse(missing.ok);
    if (!missing.ok) assert.equal(missing.error, 'not-found');
  });

  it('overwrite with a new name renames the save, snapshot title in step', () => {
    // Quito's bug: rename the beat by its title on the page, Ctrl+S,
    // and the save must adopt the new name instead of reverting it.
    const created = store.create('Nome velho', makeSnapshot('Nome velho'));
    assert.isTrue(created.ok);
    if (!created.ok) return;

    clock = 4_000;
    const overwritten = store.overwrite(
      created.value.id, makeSnapshot('Nome novo', 90, '2'), 'Nome novo'
    );
    assert.isTrue(overwritten.ok);
    if (!overwritten.ok) return;
    assert.equal(overwritten.value.id, created.value.id);
    assert.equal(overwritten.value.createdAt, 1_000);
    assert.equal(overwritten.value.updatedAt, 4_000);
    assert.equal(overwritten.value.name, 'Nome novo');
    assert.equal(overwritten.value.snapshot.title, 'Nome novo');
    assert.equal(store.get(created.value.id)?.name, 'Nome novo');

    // Even if the caller's snapshot is titled something else, the
    // stored snapshot title follows the save name.
    const retitled = store.overwrite(created.value.id, makeSnapshot('Outra coisa'));
    assert.isTrue(retitled.ok);
    if (retitled.ok) {
      assert.equal(retitled.value.name, 'Nome novo');
      assert.equal(retitled.value.snapshot.title, 'Nome novo');
    }
  });

  it('resolveOverwriteName: current title wins, blank title keeps the old name', () => {
    assert.equal(resolveOverwriteName('Nome novo', 'Nome velho'), 'Nome novo');
    assert.equal(resolveOverwriteName('  Nome novo  ', 'Nome velho'), 'Nome novo');
    assert.equal(resolveOverwriteName('', 'Nome velho'), 'Nome velho');
    assert.equal(resolveOverwriteName('   ', 'Nome velho'), 'Nome velho');
  });

  it('renames a save and keeps the snapshot title in step', () => {
    const created = store.create('Antes', makeSnapshot('Antes'));
    assert.isTrue(created.ok);
    if (!created.ok) return;

    clock = 3_000;
    const renamed = store.rename(created.value.id, '  Depois  ');
    assert.isTrue(renamed.ok);
    if (!renamed.ok) return;
    assert.equal(renamed.value.name, 'Depois');
    assert.equal(renamed.value.snapshot.title, 'Depois');
    assert.equal(renamed.value.updatedAt, 3_000);

    // Empty names fall back instead of saving a blank card.
    const blank = store.rename(created.value.id, '   ');
    assert.isTrue(blank.ok);
    if (blank.ok) assert.equal(blank.value.name, 'Beat sem nome');
  });

  it('duplicates with a fresh id and a (cópia) name', () => {
    const created = store.create('Samba', makeSnapshot('Samba'));
    assert.isTrue(created.ok);
    if (!created.ok) return;

    clock = 2_000;
    const copy = store.duplicate(created.value.id);
    assert.isTrue(copy.ok);
    if (!copy.ok) return;
    assert.notEqual(copy.value.id, created.value.id);
    assert.equal(copy.value.name, 'Samba (cópia)');
    assert.equal(copy.value.snapshot.title, 'Samba (cópia)');
    assert.deepEqual(copy.value.snapshot.tracks, created.value.snapshot.tracks);

    const copy2 = store.duplicate(created.value.id);
    assert.isTrue(copy2.ok);
    if (copy2.ok) assert.equal(copy2.value.name, 'Samba (cópia 2)');
    assert.lengthOf(store.list(), 3);
  });

  it('deletes a save', () => {
    const created = store.create('Apagar', makeSnapshot('Apagar'));
    assert.isTrue(created.ok);
    if (!created.ok) return;
    const removed = store.remove(created.value.id);
    assert.isTrue(removed.ok);
    assert.lengthOf(store.list(), 0);
    const again = store.remove(created.value.id);
    assert.isFalse(again.ok);
  });

  it('corrupted JSON reads back as an empty library, never a crash', () => {
    storage.setItem(BEAT_SAVES_STORAGE_KEY, '{not json!!');
    assert.deepEqual(store.list(), []);
    // And the library is usable again straight away.
    const created = store.create('Novo', makeSnapshot('Novo'));
    assert.isTrue(created.ok);
    assert.lengthOf(store.list(), 1);
  });

  it('unexpected shapes and broken entries are skipped, intact saves survive', () => {
    storage.setItem(BEAT_SAVES_STORAGE_KEY, JSON.stringify({version: 99, saves: 'nope'}));
    assert.deepEqual(store.list(), []);

    storage.setItem(BEAT_SAVES_STORAGE_KEY, JSON.stringify({
      version: 1,
      saves: [
        {id: 'good', name: 'Bom', createdAt: 1, updatedAt: 2, snapshot: makeSnapshot('Bom')},
        {id: 'bad-snapshot', name: 'Ruim', createdAt: 1, updatedAt: 3, snapshot: {title: 42}},
        {name: 'Sem id', snapshot: makeSnapshot('Sem id')},
        'garbage',
        {id: 'good', name: 'Duplicado', createdAt: 1, updatedAt: 4, snapshot: makeSnapshot('Duplicado')}
      ]
    }));
    const saves = store.list();
    assert.lengthOf(saves, 1);
    assert.equal(saves[0].name, 'Bom');
  });

  it('a full quota returns an error and keeps the existing saves', () => {
    const created = store.create('Guardado', makeSnapshot('Guardado'));
    assert.isTrue(created.ok);
    if (!created.ok) return;

    // Shrink the quota below what the library already occupies.
    storage.maxBytes = 10;
    const failed = store.create('Não cabe', makeSnapshot('Não cabe'));
    assert.isFalse(failed.ok);
    if (!failed.ok) assert.equal(failed.error, 'storage-full');

    const failedOverwrite = store.overwrite(created.value.id, makeSnapshot('Guardado', 60));
    assert.isFalse(failedOverwrite.ok);

    // The save that was already there is untouched.
    storage.maxBytes = Infinity;
    const saves = store.list();
    assert.lengthOf(saves, 1);
    assert.equal(saves[0].name, 'Guardado');
    assert.equal(saves[0].snapshot.timeParams.tempo, 120);
  });

  it('invalid snapshots are rejected before anything is written', () => {
    const invalid = {title: 'X'} as unknown as ArrangementSnapshot;
    const result = store.create('X', invalid);
    assert.isFalse(result.ok);
    if (!result.ok) assert.equal(result.error, 'invalid-snapshot');
    assert.isNull(storage.getItem(BEAT_SAVES_STORAGE_KEY));
    assert.isFalse(isValidArrangementSnapshot(null));
    assert.isFalse(isValidArrangementSnapshot({...makeSnapshot('X'), tracks: 'nope'}));
    assert.isTrue(isValidArrangementSnapshot(makeSnapshot('X')));
  });

  it('exports and imports the library, merging without overwriting', () => {
    store.create('Um', makeSnapshot('Um'));
    clock = 2_000;
    store.create('Dois', makeSnapshot('Dois', 140));
    const exported = store.exportJson();

    // Import into a fresh library.
    const otherStorage = new MemoryStorage();
    let otherIds = 100;
    const other = createBeatSavesStore(otherStorage, () => clock, () => `other-${++otherIds}`);
    const imported = other.importJson(exported);
    assert.isTrue(imported.ok);
    if (imported.ok) assert.deepEqual(imported.value, {imported: 2, skipped: 0});
    assert.deepEqual(other.list().map(save => save.name), ['Dois', 'Um']);

    // Importing the same file again duplicates with fresh ids instead
    // of overwriting the saves that are already there.
    const again = other.importJson(exported);
    assert.isTrue(again.ok);
    assert.lengthOf(other.list(), 4);
    const ids = other.list().map(save => save.id);
    assert.equal(new Set(ids).size, 4);

    // Garbage in, error out, library untouched.
    const garbage = other.importJson('{{{');
    assert.isFalse(garbage.ok);
    assert.lengthOf(other.list(), 4);
  });

  it('works with no storage at all (blocked localStorage)', () => {
    const noStorage = createBeatSavesStore(null);
    assert.deepEqual(noStorage.list(), []);
    const result = noStorage.create('X', makeSnapshot('X'));
    assert.isFalse(result.ok);
    if (!result.ok) assert.equal(result.error, 'storage-unavailable');
  });
});


describe('BeatSaves: loading a save is undoable', function() {

  it('replaces a same-id track when its instrument differs from the snapshot', () => {
    const library = getLibrary();
    library.load([
      packedTestInstrument('restore-old', 2, 20),
      packedTestInstrument('restore-new', 2, 21)
    ]);
    const timeParams = {
      timeSignature: '4/4', tempo: 120, length: 1, pulse: '1/4', stepResolution: 16
    };
    const original: ArrangementSnapshot = {
      title: 'Original',
      timeParams,
      tracks: [{
        id: 700, instrumentId: 'restore-old',
        notes: ['1', ...Array(15).fill('0')], polyrhythms: []
      }]
    };
    const loaded: ArrangementSnapshot = {
      title: 'Carregado',
      timeParams,
      tracks: [{
        id: 700, instrumentId: 'restore-new',
        notes: ['2', ...Array(15).fill('0')], polyrhythms: []
      }]
    };
    const cajuDrum = createCajuDrum(library, original);

    cajuDrum.edit({arrangement: cajuDrum.arrangement, loadSnapshot: loaded});

    assert.deepEqual(cajuDrum.arrangement.tracks.map(track => track.instrument.id), ['restore-new']);
    assert.equal(cajuDrum.arrangement.tracks[0].notes[0].noteStyle?.id, '2');
  });

  it('loadSnapshot replaces the beat; undo brings the previous one back; redo reapplies', () => {
    const library = getLibrary();
    library.load([{
      id: 'saves-test-inst',
      displayOrder: 0,
      displayName: 'Saves Test',
      icon: '',
      colourGroup: 'blue',
      packedNoteStyles: [
        {id: '1', file: 'one.mp3', symbol: {string: '1'}},
        {id: '2', file: 'two.mp3', symbol: {string: '2'}}
      ]
    }]);

    const snapshotA: ArrangementSnapshot = {
      title: 'Beat A',
      timeParams: {timeSignature: '4/4', tempo: 120, length: 1, pulse: '1/4', stepResolution: 16},
      tracks: [{
        id: 1, instrumentId: 'saves-test-inst',
        notes: ['1', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0'],
        polyrhythms: []
      }]
    };
    // Beat B: different tempo, different notes, and a polyrhythm.
    const snapshotB: ArrangementSnapshot = {
      title: 'Beat B',
      timeParams: {timeSignature: '4/4', tempo: 90, length: 1, pulse: '1/4', stepResolution: 16},
      tracks: [{
        id: 1, instrumentId: 'saves-test-inst',
        notes: ['0', '2', '0', '1', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0'],
        polyrhythms: [{id: 77, start: 1, end: 3, length: 3}]
      }]
    };

    const cajuDrum = createCajuDrum(library, snapshotA);
    const track = () => cajuDrum.arrangement.tracks[0];
    const visibleIds = () => [...track().getNoteIterator()].map(note => note.noteStyle?.id ?? null);

    assert.equal(cajuDrum.arrangement.timeParams.tempo, 120);
    assert.deepEqual(visibleIds().slice(0, 4), ['1', null, null, null]);

    cajuDrum.edit({arrangement: cajuDrum.arrangement, loadSnapshot: snapshotB});
    assert.equal(cajuDrum.arrangement.timeParams.tempo, 90);
    assert.equal(cajuDrum.arrangement.title, 'Beat B');
    assert.lengthOf(track().polyrhythms, 1);
    assert.deepEqual(visibleIds().slice(0, 4), [null, '2', null, '1']);

    cajuDrum.undo();
    assert.equal(cajuDrum.arrangement.timeParams.tempo, 120);
    assert.lengthOf(track().polyrhythms, 0);
    assert.deepEqual(visibleIds().slice(0, 4), ['1', null, null, null]);

    cajuDrum.redo();
    assert.equal(cajuDrum.arrangement.timeParams.tempo, 90);
    assert.lengthOf(track().polyrhythms, 1);
    assert.deepEqual(visibleIds().slice(0, 4), [null, '2', null, '1']);
  });

  // Regression: loading a save from another session over the demo beat.
  // The current tracks all have different ids from the snapshot's, so
  // every current track must be removed — removing them while iterating
  // the live tracks array used to skip every second one, leaving demo
  // tracks (with demo notes) behind in the loaded beat.
  it('loading a save with completely different track ids leaves no tracks behind', () => {
    const library = getLibrary();
    const instrumentIds = ['load-test-a', 'load-test-b', 'load-test-c'];
    library.load(instrumentIds.map((id, index) => ({
      id,
      displayOrder: index,
      displayName: id,
      icon: '',
      colourGroup: 'blue',
      packedNoteStyles: [
        {id: '1', file: 'one.mp3', symbol: {string: '1'}},
        {id: '2', file: 'two.mp3', symbol: {string: '2'}}
      ]
    })));

    // Instruments in displayOrder, like a real arrangement: tracks are
    // kept sorted by it, so undo re-adding them preserves the order.
    const makeTracks = (firstId:number, count:number, firstNote:string) =>
      Array.from({length: count}, (_, index) => ({
        id: firstId + index,
        instrumentId: instrumentIds[Math.floor(index * instrumentIds.length / count)],
        notes: [firstNote, ...Array(15).fill('0')],
        polyrhythms: []
      }));

    // The demo beat: 9 tracks. The save: 3 tracks, all with other ids.
    const demoSnapshot: ArrangementSnapshot = {
      title: 'Demo',
      timeParams: {timeSignature: '4/4', tempo: 110, length: 1, pulse: '1/4', stepResolution: 16},
      tracks: makeTracks(101, 9, '1')
    };
    const saveSnapshot: ArrangementSnapshot = {
      title: 'Meu beat',
      timeParams: {timeSignature: '4/4', tempo: 90, length: 1, pulse: '1/4', stepResolution: 16},
      tracks: makeTracks(201, 3, '2')
    };

    const cajuDrum = createCajuDrum(library, demoSnapshot);
    const trackIds = () => cajuDrum.arrangement.tracks.map(track => track.id);
    assert.deepEqual(trackIds(), [101, 102, 103, 104, 105, 106, 107, 108, 109]);

    cajuDrum.edit({arrangement: cajuDrum.arrangement, loadSnapshot: saveSnapshot});
    assert.deepEqual(trackIds(), [201, 202, 203]);
    assert.deepEqual(
      cajuDrum.arrangement.tracks.map(track => track.instrument.id),
      ['load-test-a', 'load-test-b', 'load-test-c']
    );
    for (const track of cajuDrum.arrangement.tracks)
      assert.equal(track.notes[0].noteStyle?.id, '2');

    // Undo brings the whole demo beat back, all 9 tracks.
    cajuDrum.undo();
    assert.deepEqual(trackIds(), [101, 102, 103, 104, 105, 106, 107, 108, 109]);
    for (const track of cajuDrum.arrangement.tracks)
      assert.equal(track.notes[0].noteStyle?.id, '1');

    cajuDrum.redo();
    assert.deepEqual(trackIds(), [201, 202, 203]);
  });

  it('loading a save with more tracks and different ids replaces every track', () => {
    const library = getLibrary();
    const makeTracks = (firstId:number, count:number) =>
      Array.from({length: count}, (_, index) => ({
        id: firstId + index,
        instrumentId: 'load-test-a',
        notes: ['1', ...Array(15).fill('0')],
        polyrhythms: []
      }));
    const timeParams = {timeSignature: '4/4', tempo: 120, length: 1, pulse: '1/4', stepResolution: 16};

    const cajuDrum = createCajuDrum(library, {
      title: 'Pequeno', timeParams, tracks: makeTracks(301, 2)
    });
    cajuDrum.edit({
      arrangement: cajuDrum.arrangement,
      loadSnapshot: {title: 'Grande', timeParams, tracks: makeTracks(401, 5)}
    });
    assert.deepEqual(
      cajuDrum.arrangement.tracks.map(track => track.id),
      [401, 402, 403, 404, 405]
    );

    cajuDrum.undo();
    assert.deepEqual(
      cajuDrum.arrangement.tracks.map(track => track.id),
      [301, 302]
    );
  });

  it('loading the beat that is already open adds no undo entry', () => {
    const library = getLibrary();
    library.load([{
      id: 'saves-test-inst-2',
      displayOrder: 0,
      displayName: 'Saves Test 2',
      icon: '',
      colourGroup: 'blue',
      packedNoteStyles: [{id: '1', file: 'one.mp3', symbol: {string: '1'}}]
    }]);
    const snapshot: ArrangementSnapshot = {
      title: 'Mesmo beat',
      timeParams: {timeSignature: '4/4', tempo: 120, length: 1, pulse: '1/4', stepResolution: 16},
      tracks: [{
        id: 1, instrumentId: 'saves-test-inst-2',
        notes: ['1', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0'],
        polyrhythms: []
      }]
    };
    const cajuDrum = createCajuDrum(library, snapshot);
    assert.isFalse(cajuDrum.canUndo);
    cajuDrum.edit({arrangement: cajuDrum.arrangement, loadSnapshot: snapshot});
    assert.isFalse(cajuDrum.canUndo);
  });
});
