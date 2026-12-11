import type { CopiedTrackBlock } from './types/edit_commands.js';
import type { ArrangementView, Note, NoteStyle, NoteView, TrackView } from './types/general.js';


// A copied selection: the blocks to paste, plus the (main) note the user
// had anchored the selection on when copying. The blocks' offsets are
// relative to that anchor, so pasting at a different anchor just shifts
// the whole block.
export interface CopiedSelection {
  anchor: NoteView
  blocks: CopiedTrackBlock[]
}

export type SelectionMap = Map<TrackView, {selectedNotes: Set<NoteView>, range: [NoteView, NoteView]}>;


// Polyrhythm sub-notes are not main-track notes: they live in the
// polyrhythm's own note list and have their own timings. Copy/paste only
// deals with main-track notes, so a polyrhythm note resolves to the main
// note its polyrhythm starts on.
export function resolveMainNote(note:NoteView): NoteView {
  return note.polyrhythm ? note.polyrhythm.start : note;
}


// Copy the current selection, one block per track that has selected
// main-track notes. Returns null when there is nothing to copy (no
// selection, no anchor, or only polyrhythm sub-notes selected).
// The copied noteStyles are references, not clones: like TrackClipboard,
// the buffer keeps the styles as they were when copied, even if the
// track changes afterwards.
export function copySelection(selections:SelectionMap, anchor:NoteView|null): CopiedSelection|null {
  if (!selections.size)
    return null;

  let anchorNote = anchor ? resolveMainNote(anchor) : null;
  if (!anchorNote) {
    const firstSelection = selections.values().next().value;
    if (!firstSelection?.range?.[0])
      return null;
    anchorNote = resolveMainNote(firstSelection.range[0]);
  }

  const anchorTrack = anchorNote.track;
  const anchorIndex = anchorTrack.notes.indexOf(anchorNote);
  if (anchorIndex === -1)
    return null;

  const anchorTrackIndex = anchorTrack.arrangement.tracks.indexOf(anchorTrack);
  if (anchorTrackIndex === -1)
    return null;

  const blocks:CopiedTrackBlock[] = [];
  selections.forEach((selection, track) => {
    // Only main-track notes: polyrhythm sub-notes are skipped entirely,
    // so copying a region that contains a polyrhythm copies the main
    // notes around it and leaves the polyrhythm untouched.
    const mainNotes = [...selection.selectedNotes]
      .filter(note => !note.polyrhythm && track.notes.includes(note))
      .sort((a, b) => track.notes.indexOf(a) - track.notes.indexOf(b));
    if (!mainNotes.length)
      return;

    blocks.push({
      trackOffset: track.arrangement.tracks.indexOf(track) - anchorTrackIndex,
      startOffset: track.notes.indexOf(mainNotes[0]) - anchorIndex,
      noteStyles: mainNotes.map(note => note.noteStyle),
    });
  });

  if (!blocks.length)
    return null;

  return {anchor: anchorNote, blocks};
}


// The notes a paste would write to, in the same order as the copied
// styles. Notes that would fall past the end (or before the start) of
// a track are clipped away, never written, and the track is never extended.
export function getPastedNotes(arrangement:ArrangementView, anchor:NoteView, blocks:CopiedTrackBlock[]): NoteView[] {
  const anchorNote = resolveMainNote(anchor);
  const anchorTrack = anchorNote.track;
  const anchorIndex = anchorTrack.notes.indexOf(anchorNote);
  const anchorTrackIndex = arrangement.tracks.indexOf(anchorTrack);
  if (anchorIndex === -1 || anchorTrackIndex === -1)
    return [];

  const pastedNotes:NoteView[] = [];
  for (const block of blocks) {
    const destTrack = arrangement.tracks[anchorTrackIndex + block.trackOffset];
    if (!destTrack)
      continue;

    const startIndex = anchorIndex + block.startOffset;
    for (let i = 0; i < block.noteStyles.length; i++) {
      const destIndex = startIndex + i;
      if (destIndex < 0 || destIndex >= destTrack.notes.length)
        continue; // Clipped: past the start/end of the track
      pastedNotes.push(destTrack.notes[destIndex]);
    }
  }
  return pastedNotes;
}


// Write the copied blocks at the anchor note. Returns whether anything
// actually changed, plus the notes written to (for re-selecting them).
// Only main-track notes are ever written, so polyrhythms are untouched.
export function applyPaste(arrangement:ArrangementView, anchor:NoteView, blocks:CopiedTrackBlock[]): {changed:boolean, pastedNotes:NoteView[]} {
  const anchorNote = resolveMainNote(anchor);
  const anchorTrack = anchorNote.track;
  const anchorIndex = anchorTrack.notes.indexOf(anchorNote);
  const anchorTrackIndex = arrangement.tracks.indexOf(anchorTrack);
  if (anchorIndex === -1 || anchorTrackIndex === -1)
    return {changed: false, pastedNotes: []};

  let changed = false;
  const pastedNotes:NoteView[] = [];

  for (const block of blocks) {
    const destTrack = arrangement.tracks[anchorTrackIndex + block.trackOffset];
    if (!destTrack)
      continue;

    const startIndex = anchorIndex + block.startOffset;
    for (let i = 0; i < block.noteStyles.length; i++) {
      const destIndex = startIndex + i;
      if (destIndex < 0 || destIndex >= destTrack.notes.length)
        continue; // Clipped: past the start/end of the track

      // NoteView.noteStyle is read-only; the writable Note is the same
      // object, as in edit.ts (clearSelection casts the same way).
      const destNote = destTrack.notes[destIndex] as Note;
      const noteStyle:NoteStyle|null = block.noteStyles[i];
      pastedNotes.push(destNote);
      if (destNote.noteStyle !== noteStyle) {
        destNote.noteStyle = noteStyle;
        changed = true;
      }
    }
  }

  return {changed, pastedNotes};
}
