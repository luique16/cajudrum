import { describe, it, assert, beforeEach } from 'vitest';
import { createArrangement } from '../../prod/Arrangement.js';
import { createTimeParams } from '../../prod/TimeParams.js';
import { TrackClipboard } from '../../prod/TrackClipboard.js';
import type { Instrument, NoteStyle, Track } from '../../prod/types/general.js';


// Revival of the old (commented-out, chai-based) TrackClipboard tests,
// now in vitest and against a real Track instead of the commented-out mocks.
// The track has 10 notes (time signature 10/16, one bar), styled '1'..'10',
// with a rest (null) at step 6.

let track: Track;
let target: TrackClipboard;

describe('TrackClipboard', function() {

  beforeEach(setupTrack);

  it('copies and pastes', () => {
    target.copy({
      start: {bar:1, step:1},
      end: {bar:1, step:3}
    });
    target.paste({
      start: {bar:1, step:3},
      end: {bar:1, step:5}
    });
    checkNoteStyleIds('1', '2', '1', '2', '3', null, '7', '8', '9', '10');
  });

  it('copies and pastes without specifying end', () => {
    target.copy({
      start: {bar:1, step:1},
      end: {bar:1, step:3}
    });
    target.paste({
      start: {bar:1, step:5}
    });
    checkNoteStyleIds('1', '2', '3', '4', '1', '2', '3', '8', '9', '10');
  });

  it("doesn't paste past the end of the track", () => {
    assert.lengthOf(track.notes, 10);
    target.copy({
      start: {bar:1, step:7},
      end: {bar:1, step:9}
    });
    target.paste({
      start: {bar:1, step:9}
    });
    checkNoteStyleIds('1', '2', '3', '4', '5', null, '7', '8', '7', '8');
    assert.lengthOf(track.notes, 10);
  });

  it("retains original copied NoteStyles even if track has changed", () => {
    target.copy({
      start: {bar:1, step:2},
      end: {bar:1, step:3}
    });
    const newNoteStyle = makeStyle('1000');
    track.notes[1].noteStyle = newNoteStyle;
    target.paste({
      start: {bar:1, step:7}
    });
    checkNoteStyleIds('1', '1000', '3', '4', '5', null, '2', '3', '9', '10');
  });

  it("copies rests", () => {
    target.copy({
      start: {bar:1, step:5},
      end: {bar:1, step:7}
    });
    target.paste({
      start: {bar:1, step:1}
    });
    checkNoteStyleIds('5', null, '7', '4', '5', null, '7', '8', '9', '10');
  });
});


function setupTrack(): void {
  const timeParams = createTimeParams('10/16', 120, 1, '1/4', 16);
  const arrangement = createArrangement(timeParams);
  const instrument = makeInstrument();
  track = arrangement.addTrack(instrument);
  target = new TrackClipboard(track);

  for (let index = 0; index < 10; index++) {
    const style = makeStyle('' + (index + 1));
    instrument.noteStyles[style.id] = style;
    track.notes[index].noteStyle = style;
  }

  // A rest, make sure that works
  track.notes[5].noteStyle = null;

  assertNoteStylesInBaseState();
}


function assertNoteStylesInBaseState() {
  checkNoteStyleIds('1', '2', '3', '4', '5', null, '7', '8', '9', '10');
}


function checkNoteStyleIds(...expectedNoteStyleIds: (string | null)[]) {
  expectedNoteStyleIds.forEach((expectedId, index) => {
    const actualNoteStyle = track.notes[index].noteStyle;
    assert.equal(actualNoteStyle?.id ?? null, expectedId,
      `note ${index} should be ${expectedId} but is ${actualNoteStyle?.id ?? null} (whole track: ${stringifyTrack()})`);
  });
}

function stringifyTrack() {
  return track.notes.map(note => note.noteStyle?.id ?? 'null').join(', ');
}


function makeInstrument(): Instrument {
  return {
    id: 'test',
    displayOrder: 0,
    displayName: 'Test',
    icon: '',
    colourGroup: 'blue',
    noteStyles: {},
    loaded: true,
    subscribe() {},
    unsubscribe() {}
  };
}


function makeStyle(id: string): NoteStyle {
  return {
    id,
    symbol: {string: id},
    audioBuffer: null,
    instrument: null as unknown as Instrument
  };
}
