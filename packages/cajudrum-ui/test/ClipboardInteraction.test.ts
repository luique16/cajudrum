import '../../cajudrum-core/src/test/lib/set-global-mocks.js';

import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CajuDrum, EditCommand, NoteStyle, NoteView } from 'cajudrum-core/types';
import type { ArrangementPlayer } from 'cajudrum-player/types';
import type { Instrument } from '../../cajudrum-core/src/prod/types/general.js';
import type { ModeManager } from '../prod/ModeManager.js';


describe('clipboard interaction', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('uses a plain click as the paste destination without losing clipboard targeting', async () => {
    vi.stubGlobal('window', {addEventListener:vi.fn()});
    const {createSelectionManager} = await import('../src/prod/SelectionManager.js');
    const selectionManager = createSelectionManager();
    const track = {} as NoteView['track'];
    const source = {id:'source', track} as NoteView;
    const destination = {id:'destination', track} as NoteView;
    selectionManager.selectNotes([source]);
    selectionManager.enablePasteTargeting();

    expect(selectionManager.handlePasteTargetClick(destination, true)).toBe(true);
    expect(selectionManager.getPasteAnchor()).toBe(destination);
    expect(selectionManager.getAnchor()).toBe(destination);
    expect(selectionManager.selections.get(track)?.selectedNotes.has(destination)).toBe(true);
    expect(selectionManager.selections.get(track)?.selectedNotes.has(source)).toBe(false);
  });

  it('pastes repeatedly at advancing positions and allows a click after cut', async () => {
    const keydownHandlers:((event:KeyboardEvent) => void)[] = [];
    vi.stubGlobal('HTMLInputElement', class {});
    vi.stubGlobal('HTMLTextAreaElement', class {});
    vi.stubGlobal('HTMLSelectElement', class {});
    vi.stubGlobal('HTMLElement', class {});
    vi.stubGlobal('window', {
      addEventListener: (type:string, handler:(event:KeyboardEvent) => void) => {
        if (type === 'keydown')
          keydownHandlers.push(handler);
      }
    });
    const {createArrangement} = await import('../../cajudrum-core/src/prod/Arrangement.js');
    const {createTimeParams} = await import('../../cajudrum-core/src/prod/TimeParams.js');
    const {edit} = await import('../../cajudrum-core/src/prod/edit.js');
    const {createKeyboardHandler} = await import('../src/prod/KeyboardHandler.js');
    const {createSelectionManager} = await import('../src/prod/SelectionManager.js');
    const arrangement = createArrangement(createTimeParams('4/4', 120, 1, '1/4', 16));
    const instrument = {
      id:'paste-test', displayOrder:0, displayName:'paste-test', icon:'', colourGroup:'blue',
      noteStyles:{}, loaded:true, subscribe() {}, unsubscribe() {}
    } as Instrument;
    const style = {
      id:'hit', symbol:{string:'x'}, audioBuffer:null, instrument
    } as NoteStyle;
    instrument.noteStyles.hit = style;
    const track = arrangement.addTrack(instrument);
    track.notes[1].noteStyle = style;
    track.notes[2].noteStyle = style;
    const selectionManager = createSelectionManager();
    const cajuDrum = {
      arrangement,
      edit: (command:Parameters<typeof edit>[0]) => edit(command),
      undo:vi.fn(),
      redo:vi.fn()
    } as unknown as CajuDrum;
    createKeyboardHandler(
      {} as never,
      {} as ArrangementPlayer,
      cajuDrum,
      selectionManager
    );

    function press(key:string): void {
      keydownHandlers[0]({
        key, ctrlKey:true, metaKey:false, shiftKey:false, target:null, preventDefault:vi.fn()
      } as unknown as KeyboardEvent);
    }

    selectionManager.selectNotes([track.notes[1], track.notes[2]]);
    press('c');
    expect(selectionManager.handlePasteTargetClick(track.notes[5], true)).toBe(true);
    press('v');
    expect(selectionManager.hasPasteAnchor()).toBe(true);
    expect(selectionManager.getPasteAnchor()).toBe(track.notes[7]);
    press('v');
    expect(selectionManager.getPasteAnchor()).toBe(track.notes[9]);
    expect(track.notes.slice(5, 9).map(note => note.noteStyle?.id)).toEqual(['hit', 'hit', 'hit', 'hit']);

    const {handleNoteClick} = await import('../src/prod/components/note/NoteViewer.js');
    const editSpy = vi.fn<(command:EditCommand) => void>();
    handleNoteClick(track.notes[12], false, selectionManager, {
      mobileSelectionMode:false, selectByMouseOverMode:false
    } as ModeManager, editSpy);
    expect(editSpy).toHaveBeenCalledWith({note:track.notes[12], noteStyle:style});
    expect(selectionManager.selections.size).toBe(0);

    selectionManager.selectNotes([track.notes[7], track.notes[8]]);
    press('x');
    expect(selectionManager.handlePasteTargetClick(track.notes[10], true)).toBe(true);
    press('v');
    expect(track.notes[7].noteStyle).toBeNull();
    expect(track.notes[8].noteStyle).toBeNull();
    expect(track.notes[10].noteStyle?.id).toBe('hit');
    expect(track.notes[11].noteStyle?.id).toBe('hit');
  });

  it('pastes repeatedly inside a polyrhythm and stops at its end', async () => {
    const keydownHandlers:((event:KeyboardEvent) => void)[] = [];
    vi.stubGlobal('HTMLInputElement', class {});
    vi.stubGlobal('HTMLTextAreaElement', class {});
    vi.stubGlobal('HTMLSelectElement', class {});
    vi.stubGlobal('HTMLElement', class {});
    vi.stubGlobal('window', {
      addEventListener: (type:string, handler:(event:KeyboardEvent) => void) => {
        if (type === 'keydown')
          keydownHandlers.push(handler);
      }
    });
    const {createArrangement} = await import('../../cajudrum-core/src/prod/Arrangement.js');
    const {createTimeParams} = await import('../../cajudrum-core/src/prod/TimeParams.js');
    const {edit} = await import('../../cajudrum-core/src/prod/edit.js');
    const {createKeyboardHandler} = await import('../src/prod/KeyboardHandler.js');
    const {createSelectionManager} = await import('../src/prod/SelectionManager.js');
    const arrangement = createArrangement(createTimeParams('4/4', 120, 1, '1/4', 16));
    const instrument = {
      id:'internal-paste-test', displayOrder:0, displayName:'internal-paste-test', icon:'', colourGroup:'blue',
      noteStyles:{}, loaded:true, subscribe() {}, unsubscribe() {}
    } as Instrument;
    const style = {
      id:'hit', symbol:{string:'x'}, audioBuffer:null, instrument
    } as NoteStyle;
    instrument.noteStyles.hit = style;
    const track = arrangement.addTrack(instrument);
    track.addPolyrhythm(track.notes[3], track.notes[6], 6);
    const polyrhythm = track.polyrhythms[0];
    polyrhythm.notes[0].noteStyle = style;
    polyrhythm.notes[1].noteStyle = style;
    const selectionManager = createSelectionManager();
    const cajuDrum = {
      arrangement,
      edit: (command:Parameters<typeof edit>[0]) => edit(command),
      undo:vi.fn(),
      redo:vi.fn()
    } as unknown as CajuDrum;
    createKeyboardHandler(
      {} as never,
      {} as ArrangementPlayer,
      cajuDrum,
      selectionManager,
      {} as ModeManager
    );

    function press(key:string): void {
      keydownHandlers[0]({
        key, ctrlKey:true, metaKey:false, shiftKey:false, target:null, preventDefault:vi.fn()
      } as unknown as KeyboardEvent);
    }

    selectionManager.selectNotes(polyrhythm.notes.slice(0, 2));
    press('c');
    expect(selectionManager.handlePasteTargetClick(polyrhythm.notes[2], true)).toBe(true);
    press('v');
    expect(track.polyrhythms).toContain(polyrhythm);
    expect(polyrhythm.notes.slice(2, 4).map(note => note.noteStyle?.id)).toEqual(['hit', 'hit']);
    expect(selectionManager.isSelected(polyrhythm.notes[2])).toBe(true);
    expect(selectionManager.isSelected(polyrhythm.notes[3])).toBe(true);
    expect(selectionManager.getPasteAnchor()).toBe(polyrhythm.notes[4]);

    press('v');
    expect(polyrhythm.notes.slice(4, 6).map(note => note.noteStyle?.id)).toEqual(['hit', 'hit']);
    expect(selectionManager.isSelected(polyrhythm.notes[4])).toBe(true);
    expect(selectionManager.isSelected(polyrhythm.notes[5])).toBe(true);
    expect(selectionManager.hasPasteAnchor()).toBe(true);
    expect(selectionManager.getPasteAnchor()).toBeNull();

    press('v');
    expect(polyrhythm.notes.map(note => note.noteStyle?.id ?? null))
      .toEqual(['hit', 'hit', 'hit', 'hit', 'hit', 'hit']);
    expect(track.polyrhythms).toContain(polyrhythm);
  });

  it('does not capture Shift, mobile, or drag-end clicks as paste targets', async () => {
    vi.stubGlobal('window', {addEventListener:vi.fn()});
    const {createArrangement} = await import('../../cajudrum-core/src/prod/Arrangement.js');
    const {createTimeParams} = await import('../../cajudrum-core/src/prod/TimeParams.js');
    const {createSelectionManager} = await import('../src/prod/SelectionManager.js');
    const {handleNoteClick} = await import('../src/prod/components/note/NoteViewer.js');
    const arrangement = createArrangement(createTimeParams('4/4', 120, 1, '1/4', 16));
    const instrument = {
      id:'drag-test', displayOrder:0, displayName:'drag-test', icon:'', colourGroup:'blue',
      noteStyles:{}, loaded:true, subscribe() {}, unsubscribe() {}
    } as Instrument;
    const track = arrangement.addTrack(instrument);
    const selectionManager = createSelectionManager();
    selectionManager.enablePasteTargeting();
    selectionManager.handleClick(track.notes[1]);
    selectionManager.handleClick(track.notes[2]);
    selectionManager.handleMouseDown(track.notes[4]);
    selectionManager.handleDragSelect(track.notes[6]);

    const selectedBeforeFinalClick = [...selectionManager.selections.get(track)!.selectedNotes];
    expect(selectedBeforeFinalClick).toEqual(track.notes.slice(4, 7));
    handleNoteClick(track.notes[6], false, selectionManager, {
      mobileSelectionMode:false, selectByMouseOverMode:true
    } as ModeManager, vi.fn());
    expect(selectionManager.selections.get(track)!.selectedNotes).toEqual(new Set(selectedBeforeFinalClick));

    handleNoteClick(track.notes[8], true, selectionManager, {
      mobileSelectionMode:false, selectByMouseOverMode:false
    } as ModeManager, vi.fn());
    expect(selectionManager.getPasteAnchor()).toBeNull();
    expect(selectionManager.isSelected(track.notes[8])).toBe(true);
    handleNoteClick(track.notes[9], false, selectionManager, {
      mobileSelectionMode:true, selectByMouseOverMode:false
    } as ModeManager, vi.fn());
    expect(selectionManager.getPasteAnchor()).toBeNull();
    expect(selectionManager.isSelected(track.notes[9])).toBe(true);

    selectionManager.enablePasteTargeting();
    expect(selectionManager.handlePasteTargetClick(track.notes[8], true)).toBe(true);
  });

  it('uses cell centers to select polyrhythm subdivisions in a multitrack drag', async () => {
    vi.stubGlobal('window', {addEventListener:vi.fn()});
    const {createArrangement} = await import('../../cajudrum-core/src/prod/Arrangement.js');
    const {createTimeParams} = await import('../../cajudrum-core/src/prod/TimeParams.js');
    const {copySelection} = await import('../../cajudrum-core/src/prod/SelectionClipboard.js');
    const {createSelectionManager} = await import('../src/prod/SelectionManager.js');
    const arrangement = createArrangement(createTimeParams('4/4', 120, 1, '1/4', 16));
    const instrument = {
      id:'test', displayOrder:0, displayName:'test', icon:'', colourGroup:'blue',
      noteStyles:{}, loaded:true, subscribe() {}, unsubscribe() {}
    };
    const track0 = arrangement.addTrack(instrument);
    const track1 = arrangement.addTrack({...instrument, id:'test-2', displayOrder:1});
    track1.addPolyrhythm(track1.notes[1], track1.notes[3], 3);

    const boxes = new Map<string, {left:number, right:number, width:number}>();
    boxes.set(`note-${track0.notes[0].id}`, {left:100, right:200, width:100});
    boxes.set(`note-${track1.notes[0].id}`, {left:0, right:100, width:100});
    boxes.set(`note-${track1.notes[4].id}`, {left:500, right:600, width:100});
    boxes.set(`note-${track1.polyrhythms[0].notes[0].id}`, {left:90, right:104, width:14});
    boxes.set(`note-${track1.polyrhythms[0].notes[1].id}`, {left:104, right:150, width:46});
    boxes.set(`note-${track1.polyrhythms[0].notes[2].id}`, {left:150, right:200, width:50});
    vi.stubGlobal('document', {
      getElementById: (id:string) => ({
        getBoundingClientRect: () => boxes.get(id) ?? {left:1000, right:1050, width:50}
      })
    });

    const selectionManager = createSelectionManager();
    selectionManager.handleClick(track0.notes[0]);
    selectionManager.handleClick(track1.notes[4]);
    const copied = copySelection(selectionManager.selections, selectionManager.getAnchor());

    expect(selectionManager.isSelected(track1.notes[0])).toBe(false);
    expect(selectionManager.isSelected(track1.polyrhythms[0].notes[0])).toBe(false);
    expect(selectionManager.isSelected(track1.polyrhythms[0].notes[1])).toBe(true);
    expect(selectionManager.isSelected(track1.polyrhythms[0].notes[2])).toBe(true);
    expect(copied?.blocks.find(block => block.trackOffset === 1)?.cells?.map(cell => cell.kind))
      .toEqual(['note', 'note', 'note']);

    boxes.set(`note-${track0.notes[0].id}`, {left:80, right:220, width:140});
    const fullSelectionManager = createSelectionManager();
    fullSelectionManager.handleClick(track0.notes[0]);
    fullSelectionManager.handleClick(track1.notes[4]);
    const fullCopied = copySelection(fullSelectionManager.selections, fullSelectionManager.getAnchor());

    expect(track1.polyrhythms[0].notes.every(note => fullSelectionManager.isSelected(note))).toBe(true);
    expect(fullCopied?.blocks.find(block => block.trackOffset === 1)?.cells?.map(cell => cell.kind))
      .toEqual(['polyrhythm', 'note']);
  });

  it('selects the same multitrack rectangle in either drag direction', async () => {
    vi.stubGlobal('window', {addEventListener:vi.fn()});
    const {createArrangement} = await import('../../cajudrum-core/src/prod/Arrangement.js');
    const {createTimeParams} = await import('../../cajudrum-core/src/prod/TimeParams.js');
    const {createSelectionManager} = await import('../src/prod/SelectionManager.js');
    const arrangement = createArrangement(createTimeParams('4/4', 120, 1, '1/4', 16));
    const instrument = {
      id:'drag-direction-test', displayOrder:0, displayName:'drag-direction-test', icon:'', colourGroup:'blue',
      noteStyles:{}, loaded:true, subscribe() {}, unsubscribe() {}
    } as Instrument;
    const track0 = arrangement.addTrack(instrument);
    const track1 = arrangement.addTrack({...instrument, id:'drag-direction-test-2', displayOrder:1});
    const boxes = new Map<string, {left:number, right:number, width:number}>();
    for (const track of [track0, track1]) {
      boxes.set(`note-${track.notes[0].id}`, {left:100, right:200, width:100});
      boxes.set(`note-${track.notes[1].id}`, {left:200, right:300, width:100});
      boxes.set(`note-${track.notes[2].id}`, {left:300, right:400, width:100});
    }
    vi.stubGlobal('document', {
      getElementById: (id:string) => ({
        getBoundingClientRect: () => boxes.get(id) ?? {left:1000, right:1050, width:50}
      })
    });

    const drags = [
      [track0.notes[0], track1.notes[2]],
      [track1.notes[2], track0.notes[0]],
      [track0.notes[2], track1.notes[0]],
      [track1.notes[0], track0.notes[2]]
    ];
    for (const [start, end] of drags) {
      const selectionManager = createSelectionManager();
      selectionManager.handleMouseDown(start);
      selectionManager.handleDragSelect(end);
      expect(new Set([...selectionManager.selections.values()].flatMap(selection => [...selection.selectedNotes])))
        .toEqual(new Set([track0.notes[0], track0.notes[1], track0.notes[2], track1.notes[0], track1.notes[1], track1.notes[2]]));
    }
  });

  it('recognizes Ctrl+Shift and CapsLock clipboard shortcuts', async () => {
    const keydownHandlers:((event:KeyboardEvent) => void)[] = [];
    vi.stubGlobal('HTMLInputElement', class {});
    vi.stubGlobal('HTMLTextAreaElement', class {});
    vi.stubGlobal('HTMLSelectElement', class {});
    vi.stubGlobal('HTMLElement', class {});
    vi.stubGlobal('window', {
      addEventListener: (type:string, handler:(event:KeyboardEvent) => void) => {
        if (type === 'keydown')
          keydownHandlers.push(handler);
      }
    });

    const {createKeyboardHandler} = await import('../src/prod/KeyboardHandler.js');
    const {createSelectionManager} = await import('../src/prod/SelectionManager.js');
    const selectionManager = createSelectionManager();
    createKeyboardHandler(
      {} as never,
      {} as ArrangementPlayer,
      {arrangement:{}, edit:vi.fn(), undo:vi.fn(), redo:vi.fn()} as unknown as CajuDrum,
      selectionManager
    );

    for (const [key, shiftKey] of [['C', true], ['X', true], ['V', true], ['C', false]] as const) {
      const event = {
        key,
        ctrlKey: true,
        metaKey: false,
        shiftKey,
        target: null,
        preventDefault: vi.fn()
      } as unknown as KeyboardEvent;
      keydownHandlers[0](event);
      expect(event.preventDefault).toHaveBeenCalledOnce();
    }
  });
});
