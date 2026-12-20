import { isSameTiming } from 'cajudrum-core';
import type { NoteView, NoteStyle, Subscribable, EditCommand } from 'cajudrum-core/types';
import type { TrackPlayer, ArrangementPlayer } from 'cajudrum-player/types';
import { useState, useContext, useCallback, useMemo } from 'react';
import { ArrangementPlayerContext } from '../arrangement/ArrangementViewer.js';
import { ServicesContext } from '../../components/CajuDrumViewer.js';
import { useSubscription } from '../../hooks/useSubscription.js';
import { TrackPlayerContext } from '../track/TrackViewer.js';
import { TouchHoldDetector } from '../TouchHoldDetector.js';
import { NoteStyleSymbolViewer } from './NoteStyleSymbolViewer.js';
import { useEditCommand } from '../../hooks/useEditCommand.js';
import { getTrackColour } from '../../track-colour.js';
import { clearHoveredNote, editNoteStyle, setHoveredNote } from './NoteStyleEditing.js';


export function NoteViewer({note}:{note:NoteView}): JSX.Element {
  const arrangementPlayer = useContext(ArrangementPlayerContext);
  const trackPlayer = useContext(TrackPlayerContext);
  const {selectionManager, modeManager} = useContext(ServicesContext);
  const timingPublisher:Subscribable = note.polyrhythm
    ? trackPlayer.currentPolyrhythmNotePublisher
    : arrangementPlayer.currentTimingPublisher;
  const edit = useEditCommand();

  const [isCurrent, setIsCurrent] = useState(isCurrentlyPlaying(note, arrangementPlayer, trackPlayer));
  const [selected, setSelected] = useState(selectionManager.isSelected(note));

  useSubscription(timingPublisher, () => setIsCurrent(isCurrentlyPlaying(note, arrangementPlayer, trackPlayer)));
  useSubscription(selectionManager, () => setSelected(selectionManager.isSelected(note)));

  const [noteStyle, setNoteStyle] = useState(note.noteStyle)
  useSubscription(note, () => setNoteStyle(note.noteStyle));

  const handleClick = useCallback((event:React.MouseEvent) => {
    handleNoteClick(note, event.shiftKey, selectionManager, modeManager, edit);
    event.stopPropagation();
  }, []);

  const handleMouseMove = useCallback((event:React.MouseEvent) => {
    if (
      modeManager.selectByMouseOverMode
      && event.buttons === 1 // Primary button, and no others, is held down
    ) {
      selectionManager.handleDragSelect(note);
    }
  }, []);

  const handleMouseEnter = useCallback(() => setHoveredNote(note), []);
  const handleMouseLeave = useCallback(() => clearHoveredNote(note), []);

  const handleMouseDown = useCallback(() => {
    selectionManager.handleMouseDown(note);
  }, []);

  const handleTouchHold = useCallback(() => {
    selectionManager.handleClick(note);
    modeManager.mobileSelectionMode = true;
  }, []);


  const idString = useMemo(() => `note-${note.id}`, []);
  const classString = useClasses(note); // This is a hook because it calls useMemo
  const backgroundColor = useBackgroundColor(note, isCurrent, selected);

  return (
    <div
      id={idString}
      className={classString}
      onClick={handleClick}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={{backgroundColor}}
    >
      <TouchHoldDetector
          holdLength={1100}
          callback={handleTouchHold}
        >
        <div className="note-details-viewer" >
          <NoteStyleSymbolViewer noteStyle={noteStyle} />
        </div>
      </TouchHoldDetector>
    </div>
  );
}

const baseNoteClasses = 'note-viewer note-width';

function useClasses(note:NoteView): string {
  const inPolyrhythm = note.polyrhythm !== undefined;
  const {bar, step} = note.timing;
  const {timeSignature, stepResolution} = note.track.arrangement.timeParams;

  return useMemo(() => {
    const classes:string[] = [baseNoteClasses];

    classes.push(getNoteParityClass(note));

    if (!inPolyrhythm && step === 1)
      classes.push('start-of-bar');

    return classes.join(' ');
  }, [note, inPolyrhythm, bar, step, timeSignature, stepResolution]);
}

export function getNoteParityClass(note:NoteView): string|null {
  const {track} = note;
  const position = getNotePosition(note);
  const noteIndex = Math.max(0, Math.min(
    track.notes.length - 1,
    Math.floor((position.start + position.end) / 2)
  ));
  const gridNote = track.notes[noteIndex];
  const {timeSignature, stepResolution} = track.arrangement.timeParams;

  return getParityClass(gridNote.timing.bar, gridNote.timing.step, timeSignature, stepResolution);
}

function getNotePosition(note:NoteView): {start:number, end:number} {
  if (!note.polyrhythm) {
    const index = note.track.notes.indexOf(note);
    return {start:index, end:index + 1};
  }

  const {polyrhythm} = note;
  const start = getNotePosition(polyrhythm.start).start;
  const end = getNotePosition(polyrhythm.end).end;
  const width = (end - start) / polyrhythm.notes.length;
  const index = polyrhythm.notes.indexOf(note);

  return {start:start + index * width, end:start + (index + 1) * width};
}

export function getParityClass(bar:number, step:number, timeSignature:string, stepResolution:number): string|null {
    if (timeSignature === '4/4' && stepResolution === 16) {
      const beat = Math.floor((step - 1) / 4) + 1;
      const beatIsEven = beat % 2 === 0;
      return beatIsEven ? 'even-beat' : 'odd-beat';
    }

    if (timeSignature === '6/8' && stepResolution === 8) {
      const beat = Math.floor((step - 1) / 3) + 1;
      const beatIsEven = beat % 2 === 0;
      return beatIsEven ? 'even-beat' : 'odd-beat';
    }

    if (timeSignature === '5/4' && stepResolution === 8) {
      const beat = Math.floor((step - 1) / 2) + 1;
      let beatIsEven = beat % 2 === 0;
      if (bar % 2 === 0)
        beatIsEven = !beatIsEven; // 5 groups in each bar, so swap every bar
      return beatIsEven ? 'even-beat' : 'odd-beat';
    }

    if (timeSignature === '7/8' && stepResolution === 8) {
      return (step === 1 || step === 3 || step === 5) ? 'odd-beat' : 'even-beat';
    }

    const [beatsPerBar, beatUnit] = timeSignature.split('/').map(str => Number(str));
    const stepsPerBeat = stepResolution / beatUnit;
    if (stepsPerBeat > 1) {
      const beat = Math.floor((step - 1) / stepsPerBeat) + 1;
      let beatIsEven = beat % 2 === 0;
      if (beatsPerBar % 2 === 1 && bar % 2 === 0)
        beatIsEven = !beatIsEven; // odd number of groups in each bar, so swap every bar
      return beatIsEven ? 'even-beat' : 'odd-beat';
    }

    // If all else fails, we just alternate each note
    const stepsPerBar = stepsPerBeat * beatsPerBar;
    const stepIsEven = ((bar - 1) * stepsPerBar + step - 1) % 2 === 0;
    return stepIsEven ? 'even-beat' : 'odd-beat';
}

function useBackgroundColor(note:NoteView, isCurrent:boolean, selected:boolean) {
  const selectedColour = useMemo(() => getSelectedColour(note.track.instrument.colourGroup), []);

  // We could memoise this next calculation, but I feel like with the memo dependencies, little or nothing will be gained
  return isCurrent
    ? 'var(--light-yellow)'    // Light up notes as the music plays
    : selected
      ? selectedColour
      : note.noteStyle
          ? getTrackColour(note.track)  // Otherwise, give active notes the track colour
          : '';                         // Inactive notes have no inline background colour
}


function isCurrentlyPlaying(note:NoteView, arrangementPlayer:ArrangementPlayer, trackPlayer:TrackPlayer) {
  if (note.polyrhythm)
    return trackPlayer.currentPolyrhythmNote === note;

  if (arrangementPlayer.currentTiming === null)
    return false;

  return isSameTiming(arrangementPlayer.currentTiming, note.timing);
}


function cycleNoteStyle(note:NoteView, edit:(command:EditCommand) => void) {
  const noteStyle:NoteStyle|null = getNextNoteStyle(note);
  editNoteStyle(note, noteStyle, edit);
}

export function handleNoteClick(
  note:NoteView,
  shiftKey:boolean,
  selectionManager:SelectionManager,
  modeManager:ModeManager,
  edit:(command:EditCommand) => void
): void {
  const isPlainClick = !shiftKey
    && !modeManager.mobileSelectionMode
    && !modeManager.selectByMouseOverMode;
  if (selectionManager.handlePasteTargetClick(note, isPlainClick)) {
    // The copied block owns the next plain click as its destination.
  } else if (shiftKey || modeManager.mobileSelectionMode) {
    selectionManager.handleClick(note);
  } else if (!modeManager.selectByMouseOverMode) { // Ignore the click ending a select-by-mouseover action
    handlePlainNoteClick(note, selectionManager, edit);
  }
}

export function handlePlainNoteClick(note:NoteView, selectionManager:SelectionManager, edit:(command:EditCommand) => void): void {
  const shouldCycleStyle = selectionManager.consumePostPasteClick();
  if (selectionManager.selections.size) {
    selectionManager.deselectAll();
    if (!shouldCycleStyle)
      return;
  }
  cycleNoteStyle(note, edit);
}


function getNextNoteStyle(note:NoteView): NoteStyle {
  const noteStyles = note.track.instrument.noteStyles;
  const noteStyleIds = Object.keys(noteStyles);
  if (!note.noteStyle) // This happens when the note-style is null, meaning a rest
    return noteStyles[noteStyleIds[0]];
  const currentNoteStyleId = note.noteStyle.id;
  const index = noteStyleIds.indexOf(currentNoteStyleId);
  const nextNoteStyleId = noteStyleIds[index + 1];
  if (nextNoteStyleId)
    return noteStyles[nextNoteStyleId];
  return null; // Cycle back to rest after all note-styles
}


function getSelectedColour(colourGroup:string) {
  switch (colourGroup) {
    case 'yellow': return `var(--secondary-purple)`;
    case 'orange': return `var(--secondary-blue)`;
    case 'green': return `var(--secondary-red)`;
    case 'blue': return `var(--secondary-orange)`;
    case 'purple': return `var(--secondary-green)`;
  }
}
