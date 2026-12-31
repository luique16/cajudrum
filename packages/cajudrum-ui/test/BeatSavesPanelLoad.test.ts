import '../../cajudrum-core/src/test/lib/set-global-mocks.ts';

import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BeatSaveStorage } from '../../cajudrum-core/src/prod/BeatSaves.js';
import { bateriaInstruments } from '../../cajudrum-webapp/src/bateria-instruments.js';
import { demoSongString } from '../../cajudrum-webapp/src/demo-song.js';
import { getTrackViewerKey } from '../src/prod/components/track/track-viewer-key.js';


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


describe('beat saves panel load', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('saves a link-loaded beat, reloads over the demo, and restores exact notes and polyrhythms', async () => {
    vi.stubGlobal('window', {addEventListener:vi.fn()});
    const [
      {createCajuDrum},
      {getLibrary},
      {deserialiseArrangement},
      {getSerialisedArrangementFromParams},
      {createBeatSavesManager}
    ] = await Promise.all([
      import('../../cajudrum-core/src/prod/CajuDrum.js'),
      import('../../cajudrum-core/src/prod/Library.js'),
      import('../../cajudrum-core/src/prod/serialisation/deserialisers.js'),
      import('../../cajudrum-core/src/prod/serialisation/url.js'),
      import('../src/prod/beat-saves.js')
    ]);

    const library = getLibrary();
    library.load(bateriaInstruments);

    const composition =
      '4-4.130.5.1-4.16.a6vEeNXmvkjB.11KrCVK.21ogRc.31jP1311jP1311jP04CAQPPPPPPP000000Kauauauau-Hj8ld7zo0LwttW78.51iZkWvYE6hsr6.76K8FNew5Xbi.82ctITCkRI.91K~~keuI';
    const linkSnapshot = deserialiseArrangement(
      getSerialisedArrangementFromParams(new URLSearchParams(`a2=${composition}`))
    );
    const openedFromLink = createCajuDrum(library, linkSnapshot);
    const storage = new MemoryStorage();
    const panelBeforeReload = createBeatSavesManager(storage);

    expect(openedFromLink.arrangement.title).toBeUndefined();
    expect(panelBeforeReload.suggestedName(openedFromLink)).toBe('Beat 1');
    const saved = panelBeforeReload.saveNew(
      openedFromLink,
      panelBeforeReload.suggestedName(openedFromLink)
    );
    expect(saved.ok).toBe(true);
    if (!saved.ok)
      return;

    const panelAfterReload = createBeatSavesManager(storage);
    const demoSnapshot = deserialiseArrangement({
      title: '',
      composition: demoSongString,
      version: 2
    });
    const savedTracks = saved.value.snapshot.tracks;

    // A browser reload restarts generated IDs. The acceptance beat has
    // repique/caixa IDs 8 and 9, which collide with the demo's surdo tracks.
    demoSnapshot.tracks.forEach((track, index) => track.id = index + 1);
    const replacedTrackPairs = savedTracks.flatMap(savedTrack => {
      const demoTrack = demoSnapshot.tracks.find(track => track.id === savedTrack.id);
      return demoTrack && demoTrack.instrumentId !== savedTrack.instrumentId
        ? [[demoTrack, savedTrack] as const]
        : [];
    });
    expect(replacedTrackPairs.map(([demoTrack]) => demoTrack.id)).toEqual([8, 9]);
    expect(replacedTrackPairs.every(([demoTrack, savedTrack]) =>
      getTrackViewerKey(demoTrack.id, demoTrack.instrumentId)
      !== getTrackViewerKey(savedTrack.id, savedTrack.instrumentId)
    )).toBe(true);
    const reloadedApp = createCajuDrum(library, demoSnapshot);
    const loadResult = panelAfterReload.load(reloadedApp, saved.value.id);

    expect(loadResult.ok).toBe(true);
    expect(reloadedApp.currentState).toEqual(saved.value.snapshot);
    expect(reloadedApp.currentState.tracks.map(track => track.instrumentId)).toEqual(
      saved.value.snapshot.tracks.map(track => track.instrumentId)
    );
    expect(reloadedApp.currentState.tracks.reduce(
      (count, track) => count + track.notes.filter(note => note !== '0').length,
      0
    )).toBe(154);
    expect(reloadedApp.currentState.tracks.map(track =>
      track.polyrhythms.map(({start, end, length}) => ({start, end, length}))
    )).toEqual(saved.value.snapshot.tracks.map(track =>
      track.polyrhythms.map(({start, end, length}) => ({start, end, length}))
    ));
  });
});
