import '../../cajudrum-core/src/test/lib/set-global-mocks.ts';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CajuDrum, EditCommand, NoteStyle, NoteView } from 'cajudrum-core/types';
import type { ArrangementPlayer } from 'cajudrum-player/types';
import { createArrangement } from '../../cajudrum-core/src/prod/Arrangement.js';
import { createTimeParams } from '../../cajudrum-core/src/prod/TimeParams.js';
import type { Instrument } from '../../cajudrum-core/src/prod/types/general.js';
import type { ModeManager } from '../src/prod/ModeManager.js';

describe('keyboard note shortcuts', () => {
  let keydownHandlers:((event:KeyboardEvent) => void)[];
  let clearHoveredNote:(note:NoteView) => void;
  let getHoveredNote:() => NoteView|null;
  let setHoveredNote:(note:NoteView|null) => void;

  beforeEach(async () => {
    keydownHandlers = [];
    vi.stubGlobal('HTMLInputElement', class {});
    vi.stubGlobal('HTMLTextAreaElement', class {});
    vi.stubGlobal('HTMLSelectElement', class {});
    vi.stubGlobal('HTMLElement', class {isContentEditable = false;});
    vi.stubGlobal('window', {
      addEventListener: (type:string, handler:(event:KeyboardEvent) => void) => {
        if (type === 'keydown')
          keydownHandlers.push(handler);
      }
    });
    ({clearHoveredNote, getHoveredNote, setHoveredNote} = await import('../src/prod/components/note/NoteStyleEditing.js'));
    setHoveredNote(null);
  });

  afterEach(() => {
    setHoveredNote(null);
    vi.unstubAllGlobals();
  });

  it('applies the numbered style in instrument order and ignores missing styles', async () => {
    const {track, styles} = createTestTrack();
    const {edit} = await createHandler(track.notes[0]);

    press('1');
    press('2');
    press('3');
    press('4');

    expect(edit.mock.calls.map(([command]) => command)).toEqual([
      {note:track.notes[0], noteStyle:styles[0]},
      {note:track.notes[0], noteStyle:styles[1]},
      {note:track.notes[0], noteStyle:styles[2]}
    ]);
  });

  it('clears the hovered cell with 0, Backspace, or Delete', async () => {
    const {track} = createTestTrack();
    const {edit} = await createHandler(track.notes[0]);

    press('0');
    press('Backspace');
    press('Delete');

    expect(edit.mock.calls.map(([command]) => command)).toEqual([
      {note:track.notes[0], noteStyle:null},
      {note:track.notes[0], noteStyle:null},
      {note:track.notes[0], noteStyle:null}
    ]);
  });

  it('keeps Backspace clearing an active selection instead of the hovered cell', async () => {
    const {track} = createTestTrack();
    const {edit, selectionManager} = await createHandler(track.notes[0]);
    selectionManager.selectNotes([track.notes[1]]);

    press('Backspace');

    expect(edit).toHaveBeenCalledWith({
      arrangement:expect.anything(),
      clearSelection:selectionManager.selections
    });
    expect(selectionManager.selections.size).toBe(0);
  });

  it('ignores shortcuts in text fields, with modifiers, or without a hovered cell', async () => {
    const {track} = createTestTrack();
    const {edit} = await createHandler(track.notes[0]);
    const input = new HTMLInputElement();
    const textarea = new HTMLTextAreaElement();
    const select = new HTMLSelectElement();
    const editable = Object.assign(new HTMLElement(), {isContentEditable:true});

    press('1', {target:input});
    press('2', {target:textarea});
    press('3', {target:select});
    press('4', {target:editable});
    press('5', {ctrlKey:true});
    press('6', {metaKey:true});
    press('7', {altKey:true});
    press('Backspace', {target:input});
    press('Backspace', {ctrlKey:true});
    setHoveredNote(null);
    press('8');
    press('0');

    expect(edit).not.toHaveBeenCalled();
    expect(getHoveredNote()).toBeNull();
    expect(track.notes[0].noteStyle).toBeNull();
  });

  it('edits a polyrhythm sub-note without changing its structure', async () => {
    const {track, styles} = createTestTrack();
    track.addPolyrhythm(track.notes[0], track.notes[2], 3);
    const polyrhythm = track.polyrhythms[0];
    const subNote = polyrhythm.notes[1];
    const {edit} = await createHandler(subNote);

    press('2');

    expect(edit).toHaveBeenCalledWith({note:subNote, noteStyle:styles[1]});
    expect(track.polyrhythms[0]).toBe(polyrhythm);
    expect(polyrhythm.notes).toHaveLength(3);
  });

  it('clears hover only when the departing cell is still active', () => {
    const {track} = createTestTrack();
    const [first, second] = track.notes;
    setHoveredNote(first);

    setHoveredNote(second);
    clearHoveredNote(first);

    expect(getHoveredNote()).toBe(second);
    clearHoveredNote(second);
    expect(getHoveredNote()).toBeNull();
  });

  async function createHandler(hoveredNote:NoteView) {
    const {createSelectionManager} = await import('../src/prod/SelectionManager.js');
    const selectionManager = createSelectionManager();
    const edit = vi.fn<(command:EditCommand) => void>();
    const cajuDrum = {
      arrangement:{},
      edit,
      undo:vi.fn(),
      redo:vi.fn()
    } as unknown as CajuDrum;
    setHoveredNote(hoveredNote);
    const {createKeyboardHandler} = await import('../src/prod/KeyboardHandler.js');
    createKeyboardHandler(
      {} as never,
      {} as ArrangementPlayer,
      cajuDrum,
      selectionManager,
      {} as ModeManager
    );
    return {edit, selectionManager};
  }

  function press(key:string, overrides:Partial<KeyboardEvent> = {}): void {
    keydownHandlers[0]({
      key,
      ctrlKey:false,
      metaKey:false,
      altKey:false,
      shiftKey:false,
      target:null,
      preventDefault:vi.fn(),
      ...overrides
    } as unknown as KeyboardEvent);
  }
});

function createTestTrack() {
  const arrangement = createArrangement(createTimeParams('4/4', 120, 1, '1/4', 16));
  const instrument = {
    id:'keyboard-test', displayOrder:0, displayName:'keyboard-test', icon:'', colourGroup:'blue',
    noteStyles:{}, loaded:true, subscribe() {}, unsubscribe() {}
  } as Instrument;
  const styles = ['first', 'second', 'third'].map(id => ({
    id, symbol:{string:id}, audioBuffer:null, instrument
  } as NoteStyle));
  for (const style of styles)
    instrument.noteStyles[style.id] = style;
  return {track:arrangement.addTrack(instrument), styles};
}
