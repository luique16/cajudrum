import '../../cajudrum-core/src/test/lib/set-global-mocks.ts';

import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BeatSaveStorage } from '../../cajudrum-core/src/prod/BeatSaves.js';
import type { ArrangementSnapshot } from '../../cajudrum-core/src/prod/types/snapshots.js';


class MemoryStorage implements BeatSaveStorage {
  private values = new Map<string, string>();

  getItem(key:string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key:string, value:string): void {
    this.values.set(key, value);
  }

  removeItem(key:string): void {
    this.values.delete(key);
  }
}


function makeNotes(count:number, hits:number, styles:number): string[] {
  const notes = Array.from({length: count}, () => '0');
  for (let hit = 0; hit < hits; hit++)
    notes[Math.floor(hit * count / hits)] = String(hit % styles + 1);
  return notes;
}


describe('beat saves panel load', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loads a saved beat over the default arrangement when track and polyrhythm IDs collide', async () => {
    vi.stubGlobal('window', {addEventListener:vi.fn()});
    const [{createCajuDrum}, {getLibrary}, {createBeatSavesManager}] = await Promise.all([
      import('../../cajudrum-core/src/prod/CajuDrum.js'),
      import('../../cajudrum-core/src/prod/Library.js'),
      import('../src/prod/beat-saves.js')
    ]);
    const library = getLibrary();
    const instrumentIds = ['a', 'b', 'd', 'r', 'c', 'h', 'm', 'l'];
    library.load(instrumentIds.map((id, displayOrder) => ({
      id,
      displayOrder,
      displayName: id,
      icon: '',
      colourGroup: 'blue',
      packedNoteStyles: Array.from({length: id === 'r' ? 7 : 2}, (_, index) => ({
        id: String(index + 1),
        file: `style-${index + 1}.mp3`,
        symbol: {string: String(index + 1)}
      }))
    })));

    const timeParams = {
      timeSignature: '4/4',
      tempo: 130,
      length: 5,
      pulse: '1/4',
      stepResolution: 16
    };
    const savedSnapshot: ArrangementSnapshot = {
      title: 'Meu beat',
      timeParams,
      tracks: [
        {id: 101, instrumentId: 'a', notes: makeNotes(80, 12, 2), polyrhythms: []},
        {id: 102, instrumentId: 'b', notes: makeNotes(80, 16, 2), polyrhythms: []},
        {id: 103, instrumentId: 'd', notes: makeNotes(80, 16, 2), polyrhythms: []},
        {
          id: 104, instrumentId: 'r', notes: makeNotes(82, 60, 7),
          polyrhythms: [{id: 501, start: 2, end: 9, length: 10}]
        },
        {id: 105, instrumentId: 'c', notes: makeNotes(80, 32, 2), polyrhythms: []},
        {id: 106, instrumentId: 'h', notes: makeNotes(80, 10, 2), polyrhythms: []},
        {id: 107, instrumentId: 'm', notes: makeNotes(80, 4, 2), polyrhythms: []},
        {id: 108, instrumentId: 'l', notes: makeNotes(80, 4, 2), polyrhythms: []}
      ]
    };
    const source = createCajuDrum(library, savedSnapshot);
    const manager = createBeatSavesManager(new MemoryStorage());
    const saved = manager.saveNew(source, 'Meu beat');
    expect(saved.ok).toBe(true);
    if (!saved.ok)
      return;

    const defaultSnapshot: ArrangementSnapshot = {
      title: 'Beat padrão',
      timeParams,
      tracks: [
        ...savedSnapshot.tracks.map((track, index) => ({
          ...track,
          notes: makeNotes(
            index === 3 ? 77 : 80,
            2,
            index === 3 ? 7 : 2
          ),
          polyrhythms: index === 3
            ? [{id: 501, start: 10, end: 15, length: 3}]
            : []
        })),
        {id: 109, instrumentId: 'l', notes: makeNotes(80, 2, 2), polyrhythms: []}
      ]
    };
    const app = createCajuDrum(library, defaultSnapshot);

    const result = manager.load(app, saved.value.id);

    expect(result.ok).toBe(true);
    expect(app.currentState).toEqual(saved.value.snapshot);
    expect(app.arrangement.tracks.map(track => track.instrument.id)).toEqual(instrumentIds);
    expect(app.currentState.tracks.reduce(
      (count, track) => count + track.notes.filter(note => note !== '0').length,
      0
    )).toBe(154);
    expect(app.currentState.tracks[3].polyrhythms).toEqual([
      {id: 501, start: 2, end: 9, length: 10}
    ]);
  });
});
