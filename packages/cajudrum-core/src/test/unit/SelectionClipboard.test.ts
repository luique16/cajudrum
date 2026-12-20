// This import must stay first: it installs the AudioContext/fetch mocks
// that Library/loadAudio need when CajuDrum is imported below.
import '../lib/set-global-mocks.js';

import { describe, it, assert, beforeEach } from 'vitest';
import { createArrangement } from '../../prod/Arrangement.js';
import { createCajuDrum } from '../../prod/CajuDrum.js';
import { getLibrary } from '../../prod/Library.js';
import { copySelection, getNextPasteAnchor, getPastedNotes, type SelectionMap } from '../../prod/SelectionClipboard.js';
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

  it('normalizes offsets to the selection start, even when anchored outside its top-left', () => {
    const selections = selection(track0, 1, 3);
    selections.set(track1, trackSelection(track1, 2, 4));
    const copied = copySelection(selections, track1.notes[4]);
    assert.isNotNull(copied);
    assert.equal(copied.anchor, track0.notes[1]);
    assert.deepEqual(copied.blocks.map(block => [block.trackOffset, block.startOffset]), [[0, 0], [1, 1]]);
    edit({arrangement, pasteSelection:{anchor: track0.notes[5], blocks: copied.blocks}});
    checkIds(track0, [null, 'A1', 'A2', 'A3', null, 'A1', 'A2', 'A3']);
    checkIds(track1, [null, null, 'B1', 'B2', 'B3', null, 'B1', 'B2', 'B3']);
  });

  it('normalizes a right-to-left selection to its earliest note', () => {
    const copied = copySelection(selection(track0, 1, 3), track0.notes[3]);
    assert.isNotNull(copied);
    assert.equal(copied.anchor, track0.notes[1]);
    assert.equal(copied.blocks[0].startOffset, 0);
    edit({arrangement, pasteSelection:{anchor: track0.notes[8], blocks: copied.blocks}});
    checkIds(track0, [null, 'A1', 'A2', 'A3', null, null, null, null, 'A1', 'A2', 'A3']);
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

  it('copies a region containing a whole polyrhythm, structure included', () => {
    const styleX = makeStyle('X');
    track0.addPolyrhythm(track0.notes[3], track0.notes[5], 3);
    track0.polyrhythms[0].notes[0].noteStyle = styleX;
    track0.notes[6].noteStyle = makeStyle('C');
    track0.notes[7].noteStyle = makeStyle('D');
    // Select across the polyrhythm via the note iterator: main note 2,
    // the 3 polyrhythm sub-notes, then main notes 6 and 7.
    const selections = iteratorSelection(track0, 2, 7);
    const copied = copySelection(selections, track0.notes[2]);
    assert.isNotNull(copied);
    assert.lengthOf(copied.blocks, 1);
    // Cells: A2, the polyrhythm (span 3, length 3), C, D.
    assert.deepEqual(copied.blocks[0].cells?.map(cell => cell.kind), ['note', 'polyrhythm', 'note', 'note']);
    assert.deepEqual(copied.blocks[0].noteStyles.map(style => style?.id ?? null), ['A2', 'X', null, null, 'C', 'D']);

    edit({arrangement, pasteSelection:{anchor: track0.notes[10], blocks: copied.blocks}});
    checkIds(track0, [null, 'A1', 'A2', 'A3', null, null, 'C', 'D', null, null, 'A2', null, null, null, 'C', 'D']);
    // The polyrhythm was recreated over main notes 11-13 with its styles.
    assert.lengthOf(track0.polyrhythms, 2);
    const recreated = track0.polyrhythms[1];
    assert.equal(recreated.start, track0.notes[11]);
    assert.equal(recreated.end, track0.notes[13]);
    assert.lengthOf(recreated.notes, 3);
    assert.deepEqual(recreated.notes.map(note => note.noteStyle?.id ?? null), ['X', null, null]);
    // The original polyrhythm is untouched.
    assert.equal(track0.polyrhythms[0].notes[0].noteStyle, styleX);
    // The pasted region, sub-notes included, is what getPastedNotes reports.
    const pasted = getPastedNotes(arrangement, track0.notes[10], copied.blocks);
    assert.deepEqual(pasted.map(note => note.noteStyle?.id ?? null), ['A2', 'X', null, null, 'C', 'D']);
  });

  it('copy with only polyrhythm sub-notes selected copies them flat', () => {
    track0.addPolyrhythm(track0.notes[3], track0.notes[5], 3);
    const subNotes = track0.polyrhythms[0].notes;
    subNotes[0].noteStyle = makeStyle('X');
    subNotes[1].noteStyle = makeStyle('Y');
    const selections: SelectionMap = new Map();
    selections.set(track0, {selectedNotes: new Set(subNotes), range: [subNotes[0], subNotes[2]]});
    const copied = copySelection(selections, subNotes[0]);
    assert.isNotNull(copied);
    // All sub-notes selected = the whole polyrhythm, structure included.
    assert.deepEqual(copied.blocks[0].cells?.map(cell => cell.kind), ['polyrhythm']);
    edit({arrangement, pasteSelection:{anchor: track0.notes[10], blocks: copied.blocks}});
    assert.lengthOf(track0.polyrhythms, 2);
    assert.deepEqual(track0.polyrhythms[1].notes.map(note => note.noteStyle?.id ?? null), ['X', 'Y', null]);
  });

  it('copies part of a polyrhythm as flat notes and pastes them flat', () => {
    track0.addPolyrhythm(track0.notes[3], track0.notes[5], 3);
    const subNotes = track0.polyrhythms[0].notes;
    subNotes[0].noteStyle = makeStyle('X');
    subNotes[1].noteStyle = makeStyle('Y');
    subNotes[2].noteStyle = makeStyle('Z');
    // Only the first two sub-notes.
    const selections: SelectionMap = new Map();
    selections.set(track0, {selectedNotes: new Set(subNotes.slice(0, 2)), range: [subNotes[0], subNotes[1]]});
    const copied = copySelection(selections, subNotes[0]);
    assert.isNotNull(copied);
    assert.deepEqual(copied.blocks[0].cells?.map(cell => cell.kind), ['note', 'note']);
    edit({arrangement, pasteSelection:{anchor: track0.notes[10], blocks: copied.blocks}});
    checkIds(track0, [null, 'A1', 'A2', 'A3', null, null, null, null, null, null, 'X', 'Y']);
    assert.lengthOf(track0.polyrhythms, 1); // no new polyrhythm created
  });

  it('copies and pastes a nested polyrhythm', () => {
    track0.addPolyrhythm(track0.notes[0], track0.notes[3], 4);
    const outer = track0.polyrhythms[0];
    track0.addPolyrhythm(outer.notes[1], outer.notes[2], 3);
    const inner = track0.polyrhythms[1];
    outer.notes[0].noteStyle = makeStyle('O1');
    inner.notes[0].noteStyle = makeStyle('I1');
    inner.notes[2].noteStyle = makeStyle('I3');
    outer.notes[3].noteStyle = makeStyle('O4');
    // Iterator: O1, I1, rest, I3, O4, then main notes 4...
    const selections = iteratorSelection(track0, 0, 4);
    const copied = copySelection(selections, track0.notes[0]);
    assert.isNotNull(copied);
    edit({arrangement, pasteSelection:{anchor: track0.notes[8], blocks: copied.blocks}});
    assert.lengthOf(track0.polyrhythms, 4);
    const newOuter = track0.polyrhythms.find(p => p.start === track0.notes[8]);
    assert.isDefined(newOuter);
    assert.equal(newOuter.end, track0.notes[11]);
    assert.lengthOf(newOuter.notes, 4);
    const newInner = track0.polyrhythms.find(p => p.start === newOuter.notes[1]);
    assert.isDefined(newInner);
    assert.equal(newInner.end, newOuter.notes[2]);
    assert.lengthOf(newInner.notes, 3);
    assert.deepEqual(newInner.notes.map(note => note.noteStyle?.id ?? null), ['I1', null, 'I3']);
    assert.equal(newOuter.notes[0].noteStyle?.id, 'O1');
    assert.equal(newOuter.notes[3].noteStyle?.id, 'O4');
  });

  it('pasting over an existing polyrhythm replaces it instead of writing to hidden notes', () => {
    track0.addPolyrhythm(track0.notes[8], track0.notes[10], 3);
    track0.polyrhythms[0].notes[0].noteStyle = makeStyle('X');
    const copied = copySelection(selection(track0, 1, 3), track0.notes[1]);
    assert.isNotNull(copied);
    edit({arrangement, pasteSelection:{anchor: track0.notes[8], blocks: copied.blocks}});
    assert.lengthOf(track0.polyrhythms, 0);
    checkIds(track0, [null, 'A1', 'A2', 'A3', null, null, null, null, 'A1', 'A2', 'A3']);
  });

  it('pasting a polyrhythm over an existing polyrhythm replaces it', () => {
    track0.addPolyrhythm(track0.notes[1], track0.notes[3], 3);
    track0.polyrhythms[0].notes[1].noteStyle = makeStyle('X');
    track0.addPolyrhythm(track0.notes[8], track0.notes[11], 5);
    track0.polyrhythms[1].notes[0].noteStyle = makeStyle('Y');
    const selections = iteratorSelection(track0, 1, 3); // The three sub-notes
    const copied = copySelection(selections, track0.notes[1]);
    assert.isNotNull(copied);
    edit({arrangement, pasteSelection:{anchor: track0.notes[8], blocks: copied.blocks}});
    // Destination polyrhythm (span 4, length 5) is gone; the copied one
    // (span 3, length 3) sits over main notes 8-10, main 11 is a rest.
    assert.lengthOf(track0.polyrhythms, 2);
    const pasted = track0.polyrhythms.find(p => p.start === track0.notes[8]);
    assert.isDefined(pasted);
    assert.equal(pasted.end, track0.notes[10]);
    assert.lengthOf(pasted.notes, 3);
    assert.deepEqual(pasted.notes.map(note => note.noteStyle?.id ?? null), [null, 'X', null]);
    assert.isNull(track0.notes[11].noteStyle);
  });

  it('cut removes a fully-contained polyrhythm and paste puts it back', () => {
    track0.addPolyrhythm(track0.notes[3], track0.notes[5], 3);
    track0.polyrhythms[0].notes[0].noteStyle = makeStyle('X');
    const selections = iteratorSelection(track0, 2, 7); // A2, sub-notes, main 6, main 7
    const copied = copySelection(selections, track0.notes[2]);
    assert.isNotNull(copied);
    const cut = edit({arrangement, cutSelection: selections});
    assert.isTrue(cut);
    assert.lengthOf(track0.polyrhythms, 0);
    checkIds(track0, [null, 'A1', null, null, null, null, null, null]);
    const pasted = edit({arrangement, pasteSelection:{anchor: track0.notes[2], blocks: copied.blocks}});
    assert.isTrue(pasted);
    assert.lengthOf(track0.polyrhythms, 1);
    assert.equal(track0.polyrhythms[0].start, track0.notes[3]);
    assert.deepEqual(track0.polyrhythms[0].notes.map(note => note.noteStyle?.id ?? null), ['X', null, null]);
    checkIds(track0, [null, 'A1', 'A2']);
  });

  it('cut of part of a polyrhythm keeps its structure', () => {
    track0.addPolyrhythm(track0.notes[3], track0.notes[5], 3);
    const subNotes = track0.polyrhythms[0].notes;
    subNotes[0].noteStyle = makeStyle('X');
    subNotes[1].noteStyle = makeStyle('Y');
    const selections: SelectionMap = new Map();
    selections.set(track0, {selectedNotes: new Set([subNotes[0]]), range: [subNotes[0], subNotes[0]]});
    const cut = edit({arrangement, cutSelection: selections});
    assert.isTrue(cut);
    assert.lengthOf(track0.polyrhythms, 1);
    assert.isNull(subNotes[0].noteStyle);
    assert.equal(subNotes[1].noteStyle?.id, 'Y');
  });

  it('cut of a whole nested polyrhythm removes only the nested one', () => {
    track0.addPolyrhythm(track0.notes[0], track0.notes[3], 4);
    const outer = track0.polyrhythms[0];
    track0.addPolyrhythm(outer.notes[1], outer.notes[2], 3);
    const inner = track0.polyrhythms[1];
    inner.notes[0].noteStyle = makeStyle('I1');
    outer.notes[0].noteStyle = makeStyle('O1');
    // Select only the inner polyrhythm's sub-notes (iterator 1-3).
    const selections = iteratorSelection(track0, 1, 3);
    const cut = edit({arrangement, cutSelection: selections});
    assert.isTrue(cut);
    assert.lengthOf(track0.polyrhythms, 1);
    assert.equal(track0.polyrhythms[0], outer);
    assert.equal(outer.notes[0].noteStyle?.id, 'O1');
    assert.isNull(outer.notes[1].noteStyle);
    assert.isNull(outer.notes[2].noteStyle);
  });

  it('pastes flat cells inside a polyrhythm and advances within its sub-notes', () => {
    track0.addPolyrhythm(track0.notes[3], track0.notes[6], 6);
    const polyrhythm = track0.polyrhythms[0];
    polyrhythm.notes[0].noteStyle = makeStyle('X');
    polyrhythm.notes[1].noteStyle = makeStyle('Y');
    const selected: SelectionMap = new Map([[track0, {
      selectedNotes: new Set(polyrhythm.notes.slice(0, 2)),
      range: [polyrhythm.notes[0], polyrhythm.notes[1]]
    }]]);
    const copied = copySelection(selected, polyrhythm.notes[0]);
    assert.isNotNull(copied);

    edit({arrangement, pasteSelection:{anchor: polyrhythm.notes[2], blocks: copied.blocks}});
    assert.lengthOf(track0.polyrhythms, 1);
    assert.deepEqual(polyrhythm.notes.map(note => note.noteStyle?.id ?? null), ['X', 'Y', 'X', 'Y', null, null]);
    assert.deepEqual(getPastedNotes(arrangement, polyrhythm.notes[2], copied.blocks), polyrhythm.notes.slice(2, 4));
    assert.equal(getNextPasteAnchor(polyrhythm.notes[2], copied.blocks), polyrhythm.notes[4]);

    edit({arrangement, pasteSelection:{anchor: polyrhythm.notes[4], blocks: copied.blocks}});
    assert.deepEqual(polyrhythm.notes.map(note => note.noteStyle?.id ?? null), ['X', 'Y', 'X', 'Y', 'X', 'Y']);
    assert.isNull(getNextPasteAnchor(polyrhythm.notes[4], copied.blocks));
  });

  it('clips a flat paste at the end of a polyrhythm without writing to parent notes', () => {
    track0.addPolyrhythm(track0.notes[8], track0.notes[11], 6);
    const polyrhythm = track0.polyrhythms[0];
    polyrhythm.notes[0].noteStyle = makeStyle('X');
    polyrhythm.notes[1].noteStyle = makeStyle('Y');
    const selected: SelectionMap = new Map([[track0, {
      selectedNotes: new Set(polyrhythm.notes.slice(0, 2)),
      range: [polyrhythm.notes[0], polyrhythm.notes[1]]
    }]]);
    const copied = copySelection(selected, polyrhythm.notes[0]);
    assert.isNotNull(copied);
    track0.notes[12].noteStyle = makeStyle('PARENT');

    edit({arrangement, pasteSelection:{anchor: polyrhythm.notes[5], blocks: copied.blocks}});
    assert.lengthOf(track0.polyrhythms, 1);
    assert.equal(polyrhythm.notes[5].noteStyle?.id, 'X');
    assert.equal(track0.notes[12].noteStyle?.id, 'PARENT');
    assert.deepEqual(getPastedNotes(arrangement, polyrhythm.notes[5], copied.blocks), [polyrhythm.notes[5]]);
    assert.isNull(getNextPasteAnchor(polyrhythm.notes[5], copied.blocks));
  });

  it('pastes a normal note into a sub-note without removing the polyrhythm', () => {
    track0.addPolyrhythm(track0.notes[8], track0.notes[10], 3);
    const copied = copySelection(selection(track0, 1, 1), track0.notes[1]);
    assert.isNotNull(copied);
    const polyrhythm = track0.polyrhythms[0];

    edit({arrangement, pasteSelection:{anchor: polyrhythm.notes[1], blocks: copied.blocks}});
    assert.lengthOf(track0.polyrhythms, 1);
    assert.equal(polyrhythm.notes[1].noteStyle?.id, 'A1');
  });

  it('a whole polyrhythm pasted at a sub-note still replaces the destination', () => {
    track0.addPolyrhythm(track0.notes[1], track0.notes[3], 3);
    track0.addPolyrhythm(track0.notes[8], track0.notes[10], 3);
    const copied = copySelection(iteratorSelection(track0, 1, 3), track0.notes[1]);
    assert.isNotNull(copied);
    assert.equal(copied.blocks[0].cells?.[0].kind, 'polyrhythm');
    const destination = track0.polyrhythms[1];

    edit({arrangement, pasteSelection:{anchor: destination.notes[1], blocks: copied.blocks}});
    assert.lengthOf(track0.polyrhythms, 2);
    assert.isFalse(track0.polyrhythms.includes(destination));
    assert.isTrue(track0.polyrhythms.some(polyrhythm => polyrhythm.start === track0.notes[8]));
  });

  it('a mixed block pasted at a sub-note keeps main-note replacement behavior', () => {
    track0.addPolyrhythm(track0.notes[1], track0.notes[3], 3);
    track0.addPolyrhythm(track0.notes[8], track0.notes[10], 3);
    const copied = copySelection(iteratorSelection(track0, 0, 3), track0.notes[0]);
    assert.isNotNull(copied);
    assert.deepEqual(copied.blocks[0].cells?.map(cell => cell.kind), ['note', 'polyrhythm']);
    const destination = track0.polyrhythms[1];

    edit({arrangement, pasteSelection:{anchor: destination.notes[1], blocks: copied.blocks}});
    assert.lengthOf(track0.polyrhythms, 2);
    assert.isFalse(track0.polyrhythms.includes(destination));
    assert.isTrue(track0.polyrhythms.some(polyrhythm => polyrhythm.start === track0.notes[9]));
  });

  it('cutting partial sub-notes and pasting them inside preserves the polyrhythm', () => {
    track0.addPolyrhythm(track0.notes[3], track0.notes[6], 6);
    const polyrhythm = track0.polyrhythms[0];
    polyrhythm.notes[0].noteStyle = makeStyle('X');
    polyrhythm.notes[1].noteStyle = makeStyle('Y');
    const selected: SelectionMap = new Map([[track0, {
      selectedNotes: new Set(polyrhythm.notes.slice(0, 2)),
      range: [polyrhythm.notes[0], polyrhythm.notes[1]]
    }]]);
    const copied = copySelection(selected, polyrhythm.notes[0]);
    assert.isNotNull(copied);
    assert.isTrue(edit({arrangement, cutSelection:selected}));

    edit({arrangement, pasteSelection:{anchor: polyrhythm.notes[2], blocks: copied.blocks}});
    assert.lengthOf(track0.polyrhythms, 1);
    assert.deepEqual(polyrhythm.notes.map(note => note.noteStyle?.id ?? null), [null, null, 'X', 'Y', null, null]);
  });

  it('undo after an internal paste restores sub-note styles and structure', () => {
    const cajuDrum = makeUndoCajuDrum('undo-internal-paste-inst',
      ['0', '0', '0', '0', '0', '0', '0', '0', '1', '2', '0', '0', '0', '0', '0', '0', '0', '0'],
      [{id: 96, start: 8, end: 11, length: 6}]);
    const track = cajuDrum.arrangement.tracks[0] as Track;
    const polyrhythm = track.polyrhythms[0];
    const selected: SelectionMap = new Map([[track, {
      selectedNotes: new Set(polyrhythm.notes.slice(0, 2)),
      range: [polyrhythm.notes[0], polyrhythm.notes[1]]
    }]]);
    const copied = copySelection(selected, polyrhythm.notes[0]);
    assert.isNotNull(copied);

    cajuDrum.edit({arrangement:cajuDrum.arrangement, pasteSelection:{anchor: polyrhythm.notes[2], blocks: copied.blocks}});
    assert.deepEqual(polyrhythm.notes.map(note => note.noteStyle?.id ?? null), ['1', '2', '1', '2', null, null]);
    cajuDrum.undo();
    assert.lengthOf(track.polyrhythms, 1);
    assert.deepEqual(track.polyrhythms[0].notes.map(note => note.noteStyle?.id ?? null), ['1', '2', null, null, null, null]);
    cajuDrum.redo();
    assert.deepEqual(track.polyrhythms[0].notes.map(note => note.noteStyle?.id ?? null), ['1', '2', '1', '2', null, null]);
  });

  it('pastes into a nested polyrhythm while preserving the outer and inner structures', () => {
    track0.addPolyrhythm(track0.notes[0], track0.notes[3], 4);
    const outer = track0.polyrhythms[0];
    track0.addPolyrhythm(outer.notes[1], outer.notes[2], 3);
    const inner = track0.polyrhythms[1];
    const copied = copySelection(selection(track1, 2, 3), track1.notes[2]);
    assert.isNotNull(copied);

    edit({arrangement, pasteSelection:{anchor: inner.notes[1], blocks: copied.blocks}});
    assert.lengthOf(track0.polyrhythms, 2);
    assert.isTrue(track0.polyrhythms.includes(outer));
    assert.isTrue(track0.polyrhythms.includes(inner));
    assert.deepEqual(inner.notes.map(note => note.noteStyle?.id ?? null), [null, 'B1', 'B2']);
  });

  it('pasting with a sub-note as anchor writes inside and preserves its polyrhythm', () => {
    track0.addPolyrhythm(track0.notes[8], track0.notes[10], 3);
    track0.polyrhythms[0].notes[1].noteStyle = makeStyle('X');
    const copied = copySelection(selection(track0, 1, 3), track0.notes[1]);
    assert.isNotNull(copied);
    const polyrhythm = track0.polyrhythms[0];
    edit({arrangement, pasteSelection:{anchor: polyrhythm.notes[1], blocks: copied.blocks}});
    assert.lengthOf(track0.polyrhythms, 1);
    assert.deepEqual(polyrhythm.notes.map(note => note.noteStyle?.id ?? null), [null, 'A1', 'A2']);
  });

  it('clips a polyrhythm cell that does not fit at the end of the track', () => {
    track0.addPolyrhythm(track0.notes[1], track0.notes[3], 3);
    track0.polyrhythms[0].notes[0].noteStyle = makeStyle('X');
    const selections = iteratorSelection(track0, 1, 3); // The three sub-notes
    const copied = copySelection(selections, track0.notes[1]);
    assert.isNotNull(copied);
    track0.notes[14].noteStyle = makeStyle('C');
    track0.notes[15].noteStyle = makeStyle('D');
    // Span 3 starting at 14 would need notes 14-16: skipped entirely.
    edit({arrangement, pasteSelection:{anchor: track0.notes[14], blocks: copied.blocks}});
    assert.lengthOf(track0.notes, 16);
    assert.lengthOf(track0.polyrhythms, 1);
    assert.equal(track0.notes[14].noteStyle?.id, 'C');
    assert.equal(track0.notes[15].noteStyle?.id, 'D');
    // Starting at 13 it fits exactly (13-15).
    edit({arrangement, pasteSelection:{anchor: track0.notes[13], blocks: copied.blocks}});
    assert.lengthOf(track0.polyrhythms, 2);
    assert.equal(track0.polyrhythms[1].start, track0.notes[13]);
    assert.equal(track0.polyrhythms[1].end, track0.notes[15]);
  });

  it('multi-track paste with a polyrhythm on one track only', () => {
    track0.addPolyrhythm(track0.notes[1], track0.notes[3], 3);
    track0.polyrhythms[0].notes[2].noteStyle = makeStyle('X');
    const selections = iteratorSelection(track0, 1, 3); // The three sub-notes
    selections.set(track1, trackSelection(track1, 2, 4)); // B1 B2 B3
    const copied = copySelection(selections, track0.notes[1]);
    assert.isNotNull(copied);
    edit({arrangement, pasteSelection:{anchor: track0.notes[9], blocks: copied.blocks}});
    assert.lengthOf(track0.polyrhythms, 2);
    assert.equal(track0.polyrhythms[1].start, track0.notes[9]);
    assert.deepEqual(track0.polyrhythms[1].notes.map(note => note.noteStyle?.id ?? null), [null, null, 'X']);
    // Track 1's flat block started one step after the anchor, lands at 10-12.
    checkIds(track1, [null, null, 'B1', 'B2', 'B3', null, null, null, null, null, 'B1', 'B2', 'B3']);
    assert.lengthOf(track1.polyrhythms, 0);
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
    const cajuDrum = createCajuDrum(library, snapshot);
    const track = cajuDrum.arrangement.tracks[0];
    const copied = copySelection(selection(track, 0, 1), track.notes[0]);
    assert.isNotNull(copied);
    cajuDrum.edit({arrangement: cajuDrum.arrangement, pasteSelection:{anchor: track.notes[4], blocks: copied.blocks}});
    checkIds(track, ['1', '2', null, null, '1', '2']);
    cajuDrum.undo();
    checkIds(track, ['1', '2', null, null, null, null]);
    cajuDrum.redo();
    checkIds(track, ['1', '2', null, null, '1', '2']);
  });

  it('undo/redo after pasting a polyrhythm restores and recreates its structure', () => {
    // Polyrhythm over main notes 1-3, length 3, sub-notes 1, rest, 2.
    const cajuDrum = makeUndoCajuDrum('undo-poly-inst',
      ['0', '1', '0', '2', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0'],
      [{id: 99, start: 1, end: 3, length: 3}]);
    const track = cajuDrum.arrangement.tracks[0] as Track;
    assert.lengthOf(track.polyrhythms, 1);
    const copied = copySelection(iteratorSelection(track, 1, 3), track.notes[1]);
    assert.isNotNull(copied);
    cajuDrum.edit({arrangement: cajuDrum.arrangement, pasteSelection:{anchor: track.notes[8], blocks: copied.blocks}});
    assert.lengthOf(track.polyrhythms, 2);
    const pasted = track.polyrhythms.find(p => p.start === track.notes[8]);
    assert.isDefined(pasted);
    assert.deepEqual(pasted.notes.map(note => note.noteStyle?.id ?? null), ['1', null, '2']);
    cajuDrum.undo();
    assert.lengthOf(track.polyrhythms, 1);
    assert.equal(track.polyrhythms[0].start, track.notes[1]);
    assert.deepEqual(track.polyrhythms[0].notes.map(note => note.noteStyle?.id ?? null), ['1', null, '2']);
    cajuDrum.redo();
    assert.lengthOf(track.polyrhythms, 2);
    const repasted = track.polyrhythms.find(p => p.start === track.notes[8]);
    assert.isDefined(repasted);
    assert.deepEqual(repasted.notes.map(note => note.noteStyle?.id ?? null), ['1', null, '2']);
  });

  it('flattens a polyrhythm when its original cell count is re-entered and undo restores it', () => {
    const cajuDrum = makeUndoCajuDrum('flatten-poly-inst',
      ['0', '1', '0', '2', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0'],
      [{id: 99, start: 1, end: 3, length: 3}]);
    const track = cajuDrum.arrangement.tracks[0] as Track;
    const originalPolyrhythm = track.polyrhythms[0];
    const selection = iteratorSelection(track, 1, 3);

    cajuDrum.edit({
      arrangement: cajuDrum.arrangement,
      addPolyrhythms: {length: 3, selection}
    });

    assert.lengthOf(track.polyrhythms, 0);
    checkIds(track, [null, '1', null, '2']);

    cajuDrum.undo();
    assert.lengthOf(track.polyrhythms, 1);
    assert.notEqual(track.polyrhythms[0], originalPolyrhythm);
    assert.deepEqual(track.polyrhythms[0].notes.map(note => note.noteStyle?.id ?? null), ['1', null, '2']);

    cajuDrum.redo();
    assert.lengthOf(track.polyrhythms, 0);
    checkIds(track, [null, '1', null, '2']);
  });

  it('undo after pasting over a polyrhythm brings the original polyrhythm back', () => {
    // Flat 1,2 at main notes 1-2; polyrhythm over main notes 8-10 with
    // sub-notes 2, rest, rest (iterator chars below).
    const cajuDrum = makeUndoCajuDrum('undo-over-poly-inst',
      ['0', '1', '2', '0', '0', '0', '0', '0', '2', '0', '0', '0', '0', '0', '0', '0'],
      [{id: 98, start: 8, end: 10, length: 3}]);
    const track = cajuDrum.arrangement.tracks[0] as Track;
    assert.lengthOf(track.polyrhythms, 1);
    const copied = copySelection(selection(track, 1, 2), track.notes[1]);
    assert.isNotNull(copied);
    cajuDrum.edit({arrangement: cajuDrum.arrangement, pasteSelection:{anchor: track.notes[8], blocks: copied.blocks}});
    assert.lengthOf(track.polyrhythms, 0);
    checkIds(track, ['0', '1', '2', null, null, null, null, null, '1', '2'].map(id => id === '0' ? null : id));
    cajuDrum.undo();
    assert.lengthOf(track.polyrhythms, 1);
    assert.equal(track.polyrhythms[0].start, track.notes[8]);
    assert.equal(track.polyrhythms[0].end, track.notes[10]);
    assert.deepEqual(track.polyrhythms[0].notes.map(note => note.noteStyle?.id ?? null), ['2', null, null]);
    cajuDrum.redo();
    assert.lengthOf(track.polyrhythms, 0);
    assert.equal(track.notes[8].noteStyle?.id, '1');
    assert.equal(track.notes[9].noteStyle?.id, '2');
  });

  it('undo/redo after cutting a polyrhythm restores and removes its structure', () => {
    const cajuDrum = makeUndoCajuDrum('undo-cut-poly-inst',
      ['0', '1', '0', '2', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0'],
      [{id: 97, start: 1, end: 3, length: 3}]);
    const track = cajuDrum.arrangement.tracks[0] as Track;
    const selections = iteratorSelection(track, 1, 3);
    const copied = copySelection(selections, track.notes[1]);
    assert.isNotNull(copied);
    cajuDrum.edit({arrangement: cajuDrum.arrangement, cutSelection: selections});
    assert.lengthOf(track.polyrhythms, 0);
    checkIds(track, [null, null, null, null]);
    cajuDrum.undo();
    assert.lengthOf(track.polyrhythms, 1);
    assert.deepEqual(track.polyrhythms[0].notes.map(note => note.noteStyle?.id ?? null), ['1', null, '2']);
    cajuDrum.redo();
    assert.lengthOf(track.polyrhythms, 0);
  });
});


function makeUndoCajuDrum(instrumentId: string, notes: string[], polyrhythms: {id:number, start:number, end:number, length:number}[]) {
  const library = getLibrary();
  library.load([{
    id: instrumentId,
    displayOrder: 0,
    displayName: instrumentId,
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
    tracks: [{id: 1, instrumentId, notes, polyrhythms}]
  };
  return createCajuDrum(library, snapshot);
}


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


// A selection of a contiguous range in iterator order (visible notes,
// polyrhythm sub-notes included).
function iteratorSelection(track: TrackView, startIndex: number, endIndex: number): SelectionMap {
  const notes = [...track.getNoteIterator()].slice(startIndex, endIndex + 1);
  return new Map([[track, {
    selectedNotes: new Set<NoteView>(notes),
    range: [notes[0], notes[notes.length - 1]] as [NoteView, NoteView]
  }]]);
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
