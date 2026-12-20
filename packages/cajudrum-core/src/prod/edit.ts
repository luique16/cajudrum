import type { EditCommand, EditCommand_Arrangement, EditCommand_ArrangementAddPolyrhythms, EditCommand_ArrangementAddTrack, EditCommand_ArrangementClear, EditCommand_ArrangementClearSelection, EditCommand_ArrangementCutSelection, EditCommand_ArrangementLoadSnapshot, EditCommand_ArrangementPasteSelection, EditCommand_ArrangementRemoveTrack, EditCommand_ArrangementTitle, EditCommand_Note, EditCommand_TimeParams, EditCommand_TimeParamsLength, EditCommand_TimeParamsTempo, EditCommand_TimeParamsTimeSignature, EditCommand_Track, EditCommand_TrackClear, EditCommand_TrackRemovePolyrhythm } from './types/edit_commands';
import type { Arrangement, Note, NoteView, TimeParams, Track } from './types/general';
import { applyCut, applyPaste } from './SelectionClipboard.js';
import { applyArrangementSnapshot } from './serialisation/snapshot_appliers.js';
import { getArrangementSnapshot } from './serialisation/snapshots.js';



// Single edit function for all changes to the arrangement, so that we can maintain an undo stack
// Returns a boolean indicating whether anything has changed
export function edit(command:EditCommand): boolean {
  if ((command as EditCommand_Arrangement).arrangement)
    return editArrangement(command as EditCommand_Arrangement);
  if ((command as EditCommand_TimeParams).timeParams)
    return editTimeParams(command as EditCommand_TimeParams);
  if ((command as EditCommand_Track).track)
    return editTrack(command as EditCommand_Track);
  if ((command as EditCommand_Note).note)
    return editNote(command as EditCommand_Note);
}


function editArrangement(command:EditCommand_Arrangement): boolean {
  const arrangement = command.arrangement as Arrangement;

  const newTitle = (command as EditCommand_ArrangementTitle).newTitle;
  if (typeof newTitle === 'string') {
    if (arrangement.title != newTitle) {
      arrangement.title = newTitle;
      return true;
    }
    return false;
  }

  const instrument = (command as EditCommand_ArrangementAddTrack).addTrack;
  if (instrument) {
    arrangement.addTrack(instrument);
    return true;
  }

  const track = (command as EditCommand_ArrangementRemoveTrack).removeTrack as Track;
  if (track) {
    try {
      arrangement.removeTrack(track);
      return true;
    } catch (e) {
      return false;
    }
  }

  if ((command as EditCommand_ArrangementClear).command === 'clear all tracks') {
    // Need to painstakingly check whether this changes anything
    for (const track of arrangement.tracks) {
      for (const note of track.getNoteIterator()) {
        if (note.noteStyle !== null) {
          // As soon as we find one note to clear, we're good
          arrangement.tracks.forEach(track => track.clear());
          return true;
        }
      }
    }

    return false
  }

  const clearSelection = (command as EditCommand_ArrangementClearSelection).clearSelection;
  if (clearSelection) {
    let changedAnyNotes = false;

    clearSelection.forEach(trackSelection => {
      trackSelection.selectedNotes.forEach(note => {
        if (note.noteStyle !== null) {
          (note as Note).noteStyle = null;
          changedAnyNotes = true;
        }
      });
    });

    return changedAnyNotes;
  }

  const cutSelection = (command as EditCommand_ArrangementCutSelection).cutSelection;
  if (cutSelection) {
    // Cut is one edit (one undo step): erase the selected styles and
    // remove polyrhythms fully contained in the selection. Delete, by
    // contrast, only erases styles (clearSelection above).
    return applyCut(cutSelection);
  }

  const pasteSelection = (command as EditCommand_ArrangementPasteSelection).pasteSelection;
  if (pasteSelection) {
    // Paste goes through the undo stack like every other edit: CajuDrum
    // snapshots the whole arrangement after the edit, so Ctrl+Z restores
    // the noteStyles the pasted-over notes had before the paste.
    // (extractOldValue returns null for this command, which is fine —
    // the snapshot, not the old value, is what undo restores.)
    return applyPaste(arrangement, pasteSelection.anchor, pasteSelection.blocks).changed;
  }

  const loadSnapshot = (command as EditCommand_ArrangementLoadSnapshot).loadSnapshot;
  if (loadSnapshot) {
    // Loading a saved beat is one undoable edit: CajuDrum snapshots
    // the arrangement after the edit, so Ctrl+Z restores the beat that
    // was open before the load (notes, tracks, polyrhythms, tempo).
    // Title is the one exception — undo/redo ignore title by design,
    // so the loaded beat's title stays until the user changes it.
    // Loading the beat that is already open changes nothing and must
    // not add a no-op entry to the undo stack.
    if (JSON.stringify(getArrangementSnapshot(arrangement)) === JSON.stringify(loadSnapshot))
      return false;
    applyArrangementSnapshot(arrangement, loadSnapshot);
    return true;
  }

  const addPolyrhythms = (command as EditCommand_ArrangementAddPolyrhythms).addPolyrhythms;
  if (addPolyrhythms) {
    addPolyrhythms.selection.forEach(({range, selectedNotes}) => {
      const [start, end] = (range as [Note, Note]);
      const track = start.track;
      if (flattenEqualSpanPolyrhythm(track, selectedNotes, addPolyrhythms.length))
        return;
      track.addPolyrhythm(start, end, addPolyrhythms.length);
    });
    return true;
  }
}

function flattenEqualSpanPolyrhythm(track:Track, selectedNotes:Set<NoteView>, length:number): boolean {
  for (const polyrhythm of track.polyrhythms) {
    const parentNotes = polyrhythm.start.polyrhythm?.notes ?? track.notes;
    const startIndex = parentNotes.indexOf(polyrhythm.start);
    const endIndex = parentNotes.indexOf(polyrhythm.end);
    const span = endIndex - startIndex + 1;
    if (length !== span)
      continue;

    const visibleNotes = getVisiblePolyrhythmNotes(track, polyrhythm);
    if (visibleNotes.length !== span
        || selectedNotes.size !== visibleNotes.length
        || visibleNotes.some(note => !selectedNotes.has(note)))
      continue;

    const styles = visibleNotes.map(note => note.noteStyle);
    for (let index = 0; index < span; index++)
      parentNotes[startIndex + index].noteStyle = styles[index];

    removePolyrhythmAndChildren(track, polyrhythm);
    return true;
  }

  return false;
}

function getVisiblePolyrhythmNotes(track:Track, polyrhythm:Track['polyrhythms'][number]): Note[] {
  const notes:Note[] = [];
  for (const note of polyrhythm.notes) {
    const nestedPolyrhythm = track.polyrhythms.find(candidate => candidate.start === note);
    if (nestedPolyrhythm)
      notes.push(...getVisiblePolyrhythmNotes(track, nestedPolyrhythm));
    else
      notes.push(note);
  }
  return notes;
}

function removePolyrhythmAndChildren(track:Track, polyrhythm:Track['polyrhythms'][number]): void {
  for (const child of [...track.polyrhythms]) {
    if (child.start.polyrhythm === polyrhythm)
      removePolyrhythmAndChildren(track, child);
  }
  track.removePolyrhythm(polyrhythm);
}


function editTrack(command:EditCommand_Track): boolean {
  const track = command.track as Track;

  const removePolyrhythm = (command as EditCommand_TrackRemovePolyrhythm).removePolyrhythm;
  if (removePolyrhythm) {
    if (track.polyrhythms.find(polyrhythm => polyrhythm === removePolyrhythm)) {
      track.removePolyrhythm(removePolyrhythm);
      return true;
    }
    return false;
  }

  if ((command as EditCommand_TrackClear).command === 'clear') {
    for (const note of track.getNoteIterator()) {
      if (note.noteStyle !== null) {
        track.clear();
        return true;
      }
    }
    return false;
  }
}


function editTimeParams(command:EditCommand_TimeParams): boolean {
  const timeParams = command.timeParams as TimeParams;

  const {timeSignature, pulse, stepResolution} = ((command as EditCommand_TimeParamsTimeSignature));
  if (timeSignature) {
    if (timeSignature !== timeParams.timeSignature) {
      timeParams.timeSignature = timeSignature;
      timeParams.pulse = pulse;
      timeParams.stepResolution = stepResolution;
      return true;
    }
    return false;
  }

  const tempo = (command as EditCommand_TimeParamsTempo).tempo;
  if (tempo) {
    if (tempo !== timeParams.tempo) {
      timeParams.tempo = tempo;
      return true;
    }
    return false;
  }

  const length = (command as EditCommand_TimeParamsLength).length;
  if (length) {
    if (length !== timeParams.length) {
      timeParams.length = length;
      return true;
    }
    return false;
  }
}


function editNote(command:EditCommand_Note): boolean {
  const note = command.note as Note;

  if (note.noteStyle !== command.noteStyle) {
    note.noteStyle = command.noteStyle;
    return true;
  }

  return false;
}
