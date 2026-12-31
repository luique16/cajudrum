import { createArrangement } from '../Arrangement.js';
import { getLibrary } from '../Library.js';
import { createTimeParams } from '../TimeParams.js';
import type { ArrangementSnapshot, PolyrhythmSnapshot, TimeParamsSnapshot, TrackSnapshot } from '../types/snapshots.js';
import type { Arrangement, Note, TimeParams, Track } from '../types/general.js';



export function createArrangementFromSnapshot(arrangementSnapshot:ArrangementSnapshot): Arrangement {
  const timeParams = createTimeParamsFromSnapshot(arrangementSnapshot.timeParams);
  const arrangement = createArrangement(timeParams);

  applyArrangementSnapshot(arrangement, arrangementSnapshot);

  return arrangement;
}


function createTimeParamsFromSnapshot(tps:TimeParamsSnapshot): TimeParams {
  return createTimeParams(tps.timeSignature, tps.tempo, tps.length, tps.pulse, tps.stepResolution);
}


// Used when loading Caju Drum, or when using Undo/Redo
export function applyArrangementSnapshot(arrangement:Arrangement, arrangementSnapshot:ArrangementSnapshot): void {

  // applyTimeParams is redundant when loading Caju Drum, since we just created the Arrangement with the same TPs
  // However, applying the full snapshot is required for Undo/Redo
  applyTimeParams(arrangement, arrangementSnapshot);
  arrangement.title = arrangementSnapshot.title;

  // Remove tracks that aren't in the snapshot.
  // Iterate a copy: removeTrack splices the live array, and removing
  // while iterating it would skip the track after each removed one.
  [...arrangement.tracks].forEach(track => {
    if (!arrangementSnapshot.tracks.some(trackSnapshot => trackSnapshot.id === track.id))
      arrangement.removeTrack(track);
  })

  // Add missing tracks
  const library = getLibrary();
  arrangementSnapshot.tracks.forEach(trackSnapshot => {
    let track = arrangement.tracks.find(track => track.id === trackSnapshot.id);

    if (track && track.instrument.id !== trackSnapshot.instrumentId) {
      arrangement.removeTrack(track);
      track = undefined;
    }

    if (!track)
      track = arrangement.addTrack(library.getInstrument(trackSnapshot.instrumentId), trackSnapshot.id);

    applyTrackSnapshot(track, trackSnapshot);
  });
}


// Apply all timeParams without checking if they've changed. TP does this check and won't publish redundantly
function applyTimeParams(arrangement:Arrangement, arrangementSnapshot:ArrangementSnapshot): void {
  arrangement.timeParams.timeSignature = arrangementSnapshot.timeParams.timeSignature;
  arrangement.timeParams.tempo = arrangementSnapshot.timeParams.tempo;
  arrangement.timeParams.length = arrangementSnapshot.timeParams.length;
  arrangement.timeParams.pulse = arrangementSnapshot.timeParams.pulse;
  arrangement.timeParams.stepResolution = arrangementSnapshot.timeParams.stepResolution;
}


function applyTrackSnapshot(track:Track, trackSnapshot:TrackSnapshot): void {

  // First we remove polyrhythms, since this won't affect indexing
  let polyrhythmIndex = 0;
  while (polyrhythmIndex < track.polyrhythms.length) {
    const polyrhythm = track.polyrhythms[polyrhythmIndex];

    if (!trackSnapshot.polyrhythms.some(polyrhthmSnapshot => polyrhthmSnapshot.id === polyrhythm.id))
      track.removePolyrhythm(polyrhythm);
    else
      polyrhythmIndex++;
  }

  // Then reconcile polyrhythms in order. IDs can collide with the beat
  // already open after a reload, so an ID match alone does not mean the
  // existing polyrhythm has the same boundaries or length.
  for (let polyrhythmIndex = 0; polyrhythmIndex < trackSnapshot.polyrhythms.length; polyrhythmIndex++) {
    const polyrhythmSnapshot = trackSnapshot.polyrhythms[polyrhythmIndex];
    const polyrhythmAtIndex = track.polyrhythms[polyrhythmIndex];
    const [start, end] = getStartAndEndNotes(track, polyrhythmSnapshot, polyrhythmIndex);
    if (polyrhythmAtIndex
        && polyrhythmSnapshot.id === polyrhythmAtIndex.id
        && start === polyrhythmAtIndex.start
        && end === polyrhythmAtIndex.end
        && polyrhythmSnapshot.length === polyrhythmAtIndex.notes.length)
      continue;

    // A changed polyrhythm may be the parent of later ones; rebuild it
    // and all following polyrhythms so their note boundaries stay valid.
    while (track.polyrhythms.length > polyrhythmIndex)
      track.removePolyrhythm(track.polyrhythms[track.polyrhythms.length - 1]);
    for (let rebuildIndex = polyrhythmIndex; rebuildIndex < trackSnapshot.polyrhythms.length; rebuildIndex++) {
      const polyrhythmToAdd = trackSnapshot.polyrhythms[rebuildIndex];
      const [rebuildStart, rebuildEnd] = getStartAndEndNotes(track, polyrhythmToAdd, rebuildIndex);
      track.addPolyrhythm(
        rebuildStart, rebuildEnd, polyrhythmToAdd.length, polyrhythmToAdd.id, rebuildIndex
      );
    }
    break;
  }

  let noteIndex = 0;
  for (const note of track.getNoteIterator()) {
    const noteStyleId = trackSnapshot.notes[noteIndex];
    const noteStyle = noteStyleId === '0'
      ? null
      : track.instrument.noteStyles[noteStyleId];
    note.noteStyle = noteStyle;
    noteIndex++;
  }
}


// Return the start and end Note objects for a polyrhythm we want to add to a Track
function getStartAndEndNotes(track:Track, polyrhthmSnapshot:PolyrhythmSnapshot, polyrhythmIndex:number): [Note, Note] {

  // We have to ignore later polyrhythms so that our start and end indexes are applied correctly
  const polyrhythmsToIgnore = track.polyrhythms.slice(polyrhythmIndex);
  const startEndNotes:Note[] = [];
  let index = 0;

  for (const note of track.getNoteIterator(polyrhythmsToIgnore)) {
    if (index === polyrhthmSnapshot.start)
      startEndNotes[0] = note;
    if (index === polyrhthmSnapshot.end) {
      startEndNotes[1] = note;
      break;
    }
    index++;
  }

  return startEndNotes as [Note, Note];
}
