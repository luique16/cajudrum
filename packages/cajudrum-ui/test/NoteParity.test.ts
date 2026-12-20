import '../../cajudrum-core/src/test/lib/set-global-mocks.ts';

import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Instrument } from '../../cajudrum-core/src/prod/types/general.js';

describe('polyrhythm note parity', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    {startIndex:3, expected:['odd-beat', 'even-beat', 'even-beat']},
    {startIndex:6, expected:['even-beat', 'even-beat', 'odd-beat']},
    {startIndex:14, expected:['even-beat', 'even-beat', 'odd-beat']}
  ])('matches the grid across a beat or bar boundary from note $startIndex', async ({startIndex, expected}) => {
    vi.stubGlobal('window', {addEventListener:vi.fn()});
    const {createArrangement} = await import('../../cajudrum-core/src/prod/Arrangement.js');
    const {createTimeParams} = await import('../../cajudrum-core/src/prod/TimeParams.js');
    const {getNoteParityClass} = await import('../src/prod/components/note/NoteViewer.js');
    const arrangement = createArrangement(createTimeParams('4/4', 120, 2, '1/4', 16));
    const instrument = {displayOrder:0} as Instrument;
    const track = arrangement.addTrack(instrument);
    const start = track.notes[startIndex];
    const end = track.notes[startIndex + 2];

    track.addPolyrhythm(start, end, 3);
    expect(track.polyrhythms[0].notes.map(getNoteParityClass)).toEqual(expected);

    track.removePolyrhythm(track.polyrhythms[0]);
    track.addPolyrhythm(start, end, 3);
    expect(track.polyrhythms[0].notes.map(getNoteParityClass)).toEqual(expected);
  });
});
