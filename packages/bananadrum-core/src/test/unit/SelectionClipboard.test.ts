// This import must stay first: it installs the AudioContext/fetch mocks
// that Library/loadAudio need when BananaDrum is imported below.
import '../lib/set-global-mocks.js';

import { describe, it, assert, beforeEach } from 'vitest';
import { createArrangement } from '../../prod/Arrangement.js';
import { createBananaDrum } from '../../prod/BananaDrum.js';
import { getLibrary } from '../../prod/Library.js';
import { copySelection, getPastedNotes, type SelectionMap } from '../../prod/SelectionClipboard.js';
import { createTimeParams } from '../../prod/TimeParams.js';
import { edit } from '../../prod/edit.js';
import type { Arrangement, Instrument, NoteStyle, NoteView, Track, TrackView } from '../../prod/types/general.js';
import type { ArrangementSnapshot } from '../../prod/types/snapshots.js';


// Two tracks, 16 notes each (4/4, one bar). Track 0 has styles A1/A2/A3
// at steps 2-4, track 1 has B1/B2/B3 at steps 3-5; everything else is a rest.

let arrangement: Arrangement;
let track0: Track;
let track1: Track;

describe('SelectionClipboard: copy/paste of selected blocks', function() {

  beforeEach(setupArrangement);

  it('copies and pastes within one track', () => {
    const copied = copySelection(selection(track0, 1, 3), track0.notes[1]);
    assert.isNotNull(copied);
    const changed = edit({arrangement, pasteSelection:{anchor: track0.notes[7], blocks: copied.blocks}});
    assert.isTrue(changed);
    checkIds(track0, [null, 'A1', 'A2', 'A3', null, null, null, 'A1', 'A2', 'A3']);
    // The original block is untouched
    checkIds(track1, [null, null, 'B1', 'B2', 'B3']);
  });

  it('pastes a multi-track block, preserving the offsets between tracks', () => {
    const selections = selection(track0, 1, 3);
    selections.set(track1, trackSelection(track1, 2, 4));
    const copied = copySelection(selections, track0.notes[1]);
    assert.isNotNull(copied);
    edit({arrangement, pasteSelection:{anchor: track0.notes[8], blocks: copied.blocks}});
    // Track 0's block lands at 8-10; track 1's block started one step
    // later when copied, so it lands at 9-11.
    checkIds(track0, [null, 'A1', 'A2', 'A3', null, null, null, null, 'A1', 'A2', 'A3']);
    checkIds(track1, [null, null, 'B1', 'B2', 'B3', null, null, null, null, 'B1', 'B2', 'B3']);
  });

  it('pastes at a different anchor track, shifting the blocks between tracks', () => {
    const selections = selection(track0, 1, 3);
    selections.set(track1, trackSelection(track1, 2, 4));
    const copied = copySelection(selections, track1.notes[2]);
    assert.isNotNull(copied);
    edit({arrangement, pasteSelection:{anchor: track0.notes[5], blocks: copied.blocks}});
    // Track 1's block lands on track 0; track 0's block would land on the
    // track above track 0, which does not exist, so it is dropped. Track 0's
    // original A1/A2/A3 at steps 2-4 are untouched by the paste.
    checkIds(track0, [null, 'A1', 'A2', 'A3', null, 'B1', 'B2', 'B3']);
    checkIds(track1, [null, null, 'B1', 'B2', 'B3']);
  });

  it('clips a paste at the end of the track instead of extending it', () => {
    const copied = copySelection(selection(track0, 1, 3), track0.notes[1]);
    assert.isNotNull(copied);
    edit({arrangement, pasteSelection:{anchor: track0.notes[14], blocks: copied.blocks}});
    assert.lengthOf(track0.notes, 16);
    checkIds(track0, [null, 'A1', 'A2', 'A3', null, null, null, null, null, null, null, null, null, null, 'A1', 'A2']);
  });

  it('cut erases the selection and paste puts it back', () => {
    const selections = selection(track0, 1, 3);
    const copied = copySelection(selections, track0.notes[1]);
    assert.isNotNull(copied);
    const cleared = edit({arrangement, clearSelection: selections});
    assert.isTrue(cleared);
    checkIds(track0, [null, null, null, null]);
    const pasted = edit({arrangement, pasteSelection:{anchor: track0.notes[1], blocks: copied.blocks}});
    assert.isTrue(pasted);
    checkIds(track0, [null, 'A1', 'A2', 'A3']);
  });

  it('copy with no selection, and paste with nothing copied, do nothing', () => {
    assert.isNull(copySelection(new Map(), null));
    const changed = edit({arrangement, pasteSelection:{anchor: track0.notes[0], blocks: []}});
    assert.isFalse(changed);
    checkIds(track0, [null, 'A1', 'A2', 'A3']);
  });

  it('paste reports the notes it would write, clipped at the end of the track', () => {
    const copied = copySelection(selection(track0, 1, 3), track0.notes[1]);
    assert.isNotNull(copied);
    const pasted = getPastedNotes(arrangement, track0.notes[14], copied.blocks);
    assert.lengthOf(pasted, 2);
    assert.equal(pasted[0], track0.notes[14]);
    assert.equal(pasted[1], track0.notes[15]);
  });

  it('copies rests as well as notes', () => {
    // Steps 2-5 on track 0: A1, A2, A3, rest
    const copied = copySelection(selection(track0, 1, 4), track0.notes[1]);
    assert.isNotNull(copied);
    track0.notes[8].noteStyle = track0.notes[1].noteStyle; // put something at the paste target
    edit({arrangement, pasteSelection:{anchor: track0.notes[8], blocks: copied.blocks}});
    checkIds(track0, [null, 'A1', 'A2', 'A3', null, null, null, null, 'A1', 'A2', 'A3', null]);
  });

  it('ignores polyrhythm sub-notes when copying, and never writes to them', () => {
    const styleX = makeStyle('X');
    track0.addPolyrhythm(track0.notes[3], track0.notes[5], 3);
    track0.polyrhythms[0].notes[0].noteStyle = styleX;
    // Select across the polyrhythm via the note iterator: main note 2,
    // the 3 polyrhythm sub-notes, then main notes 6 and 7.
    const iteratorNotes = [...track0.getNoteIterator()];
    const selected = iteratorNotes.slice(2, 8);
    const selections: SelectionMap = new Map();
    selections.set(track0, {selectedNotes: new Set(selected), range: [selected[0], selected[selected.length - 1]]});
    const copied = copySelection(selections, iteratorNotes[2]);
    assert.isNotNull(copied);
    // Only the 3 main notes were copied (2, 6, 7) — no sub-notes.
    // Note 2 carries 'A2'; notes 6 and 7 are rests at this point.
    assert.lengthOf(copied.blocks, 1);
    assert.lengthOf(copied.blocks[0].noteStyles, 3);
    assert.deepEqual(copied.blocks[0].noteStyles.map(style => style?.id ?? null), ['A2', null, null]);
    track0.notes[6].noteStyle = makeStyle('C');
    track0.notes[7].noteStyle = makeStyle('D');
    const copied2 = copySelection(selections, iteratorNotes[2]);
    assert.deepEqual(copied2.blocks[0].noteStyles.map(style => style?.id ?? null), ['A2', 'C', 'D']);
    edit({arrangement, pasteSelection:{anchor: track0.notes[10], blocks: copied2.blocks}});
    checkIds(track0, [null, 'A1', 'A2', 'A3', null, null, 'C', 'D', null, null, 'A2', 'C', 'D']);
    // The polyrhythm sub-note was not overwritten by the paste.
    assert.equal(track0.polyrhythms[0].notes[0].noteStyle, styleX);
  });

  it('copy with only polyrhythm sub-notes selected copies nothing', () => {
    track0.addPolyrhythm(track0.notes[3], track0.notes[5], 3);
    const subNotes = track0.polyrhythms[0].notes;
    const selections: SelectionMap = new Map();
    selections.set(track0, {selectedNotes: new Set(subNotes), range: [subNotes[0], subNotes[2]]});
    assert.isNull(copySelection(selections, subNotes[0]));
  });
});


describe('SelectionClipboard: undo after paste', function() {

  it('Ctrl+Z after a paste restores the notes the paste overwrote', () => {
    const library = getLibrary();
    library.load([{
      id: 'undo-test-inst',
      displayOrder: 0,
      displayName: 'Undo Test',
      icon: '',
      colourGroup: 'blue',
      packedNoteStyles: [
        {id: '1', file: 'one.mp3', symbol: {string: '1'}},
        {id: '2', file: 'two.mp3', symbol: {string: '2'}}
      ]
    }]);
    const snapshot: ArrangementSnapshot = {
      title: '',
      timeParams: {timeSignature: '4/4', tempo: 120, length: 1, pulse: '1/4', stepResolution: 16},
      tracks: [{
        id: 1,
        instrumentId: 'undo-test-inst',
        notes: ['1', '2', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0'],
        polyrhythms: []
      }]
    };
    const bananaDrum = createBananaDrum(library, snapshot);
    const track = bananaDrum.arrangement.tracks[0];
    const copied = copySelection(selection(track, 0, 1), track.notes[0]);
    assert.isNotNull(copied);
    bananaDrum.edit({arrangement: bananaDrum.arrangement, pasteSelection:{anchor: track.notes[4], blocks: copied.blocks}});
    checkIds(track, ['1', '2', null, null, '1', '2']);
    bananaDrum.undo();
    checkIds(track, ['1', '2', null, null, null, null]);
    bananaDrum.redo();
    checkIds(track, ['1', '2', null, null, '1', '2']);
  });
});


// --- Setup helpers ---

function setupArrangement(): void {
  const timeParams = createTimeParams('4/4', 120, 1, '1/4', 16);
  arrangement = createArrangement(timeParams);
  const instrument0 = makeInstrument('a', 0, ['A1', 'A2', 'A3']);
  const instrument1 = makeInstrument('b', 1, ['B1', 'B2', 'B3']);
  track0 = arrangement.addTrack(instrument0);
  track1 = arrangement.addTrack(instrument1);
  track0.notes[1].noteStyle = instrument0.noteStyles['A1'];
  track0.notes[2].noteStyle = instrument0.noteStyles['A2'];
  track0.notes[3].noteStyle = instrument0.noteStyles['A3'];
  track1.notes[2].noteStyle = instrument1.noteStyles['B1'];
  track1.notes[3].noteStyle = instrument1.noteStyles['B2'];
  track1.notes[4].noteStyle = instrument1.noteStyles['B3'];
}


function makeInstrument(id: string, displayOrder: number, styleIds: string[]): Instrument {
  const instrument: Instrument = {
    id,
    displayOrder,
    displayName: id,
    icon: '',
    colourGroup: 'blue',
    noteStyles: {},
    loaded: true,
    subscribe() {},
    unsubscribe() {}
  };
  for (const styleId of styleIds)
    instrument.noteStyles[styleId] = makeStyle(styleId, instrument);
  return instrument;
}


function makeStyle(id: string, instrument?: Instrument): NoteStyle {
  return {
    id,
    symbol: {string: id},
    audioBuffer: null,
    instrument: instrument as unknown as Instrument
  };
}


// A selection of one contiguous range on one track.
function selection(track: TrackView, startIndex: number, endIndex: number): SelectionMap {
  return new Map([[track, trackSelection(track, startIndex, endIndex)]]);
}


function trackSelection(track: TrackView, startIndex: number, endIndex: number) {
  const notes = track.notes.slice(startIndex, endIndex + 1);
  return {
    selectedNotes: new Set<NoteView>(notes),
    range: [notes[0], notes[notes.length - 1]] as [NoteView, NoteView]
  };
}


// Compare the first N noteStyle ids of a track (null = rest). Only the
// prefix is checked, so tests stay readable.
function checkIds(track: TrackView, expectedIds: (string | null)[]) {
  expectedIds.forEach((expectedId, index) => {
    const actualId = track.notes[index].noteStyle?.id ?? null;
    assert.equal(actualId, expectedId,
      `track note ${index} should be ${expectedId} but is ${actualId} (whole track: ${track.notes.map(note => note.noteStyle?.id ?? 'null').join(', ')})`);
  });
}
