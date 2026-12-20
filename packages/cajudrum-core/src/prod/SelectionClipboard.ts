import type { CopiedCell, CopiedTrackBlock } from './types/edit_commands.js';
import type { ArrangementView, Note, NoteStyle, NoteView, Polyrhythm, PolyrhythmView, Track, TrackView } from './types/general.js';


// A copied selection: the blocks to paste, plus the top-left note of the
// selection. The blocks' offsets are relative to that note, so pasting at
// a different anchor just shifts the whole block.
export interface CopiedSelection {
  anchor: NoteView
  blocks: CopiedTrackBlock[]
}

export type SelectionMap = Map<TrackView, {selectedNotes: Set<NoteView>, range: [NoteView, NoteView]}>;


// Polyrhythm sub-notes are not main-track notes: they live in the
// polyrhythm's own note list. For positioning a block (copy offsets and
// the paste anchor), a sub-note resolves to the main note its outermost
// polyrhythm starts on, so blocks stay aligned in main-note time across
// tracks. The polyrhythm structure itself is copied as cells (below).
export function resolveMainNote(note:NoteView): NoteView {
  let resolved = note;
  while (resolved.polyrhythm)
    resolved = resolved.polyrhythm.start;
  return resolved;
}


// Copy the current selection, one block per track that has selected
// notes. Returns null when there is nothing to copy (no selection, or
// no anchor). A polyrhythm whose sub-notes are ALL selected is copied
// as a polyrhythm cell (structure + sub-note styles, nested included);
// copying only some sub-notes of a polyrhythm copies those styles as
// plain note cells. The copied noteStyles are references, not clones:
// like TrackClipboard, the buffer keeps the styles as they were when
// copied, even if the track changes afterwards.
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

  const copiedBlocks:{trackIndex:number, firstMainIndex:number, cells:CopiedCell[]}[] = [];
  selections.forEach((selection, track) => {
    const block = copyTrackSelection(track, selection.selectedNotes);
    if (!block)
      return;

    const trackIndex = track.arrangement.tracks.indexOf(track);
    if (trackIndex !== -1)
      copiedBlocks.push({trackIndex, firstMainIndex:block.firstMainIndex, cells:block.cells});
  });

  if (!copiedBlocks.length)
    return null;

  const firstTrackIndex = Math.min(...copiedBlocks.map(block => block.trackIndex));
  const firstMainIndex = Math.min(...copiedBlocks.map(block => block.firstMainIndex));
  const firstTrack = anchorTrack.arrangement.tracks[firstTrackIndex];
  const selectionStart = firstTrack?.notes[firstMainIndex];
  if (!selectionStart)
    return null;

  const blocks = copiedBlocks.map(block => ({
    trackOffset: block.trackIndex - firstTrackIndex,
    startOffset: block.firstMainIndex - firstMainIndex,
    cells: block.cells,
    noteStyles: flattenCells(block.cells),
  }));
  return {anchor: selectionStart, blocks};
}


function copyTrackSelection(track:TrackView, selectedNotes:Set<NoteView>): {cells:CopiedCell[], firstMainIndex:number}|null {
  const iteratorNotes = [...track.getNoteIterator()];
  const selected = iteratorNotes.filter(note => selectedNotes.has(note));
  if (!selected.length)
    return null;

  const cells:CopiedCell[] = [];
  const consumed = new Set<NoteView>();
  let firstMainIndex:number|null = null;

  for (const note of selected) {
    if (consumed.has(note))
      continue;

    // A top-level polyrhythm with every sub-note selected is copied
    // whole. (A nested polyrhythm is only copied whole as part of its
    // outer polyrhythm; on its own it is a partial copy, hence flat.)
    const polyrhythm = note.polyrhythm;
    if (polyrhythm && !polyrhythm.start.polyrhythm
        && leafNotes(polyrhythm).every(leaf => selectedNotes.has(leaf))) {
      cells.push(polyrhythmCell(polyrhythm));
      leafNotes(polyrhythm).forEach(leaf => consumed.add(leaf));
      if (firstMainIndex === null)
        firstMainIndex = track.notes.indexOf(polyrhythm.start);
    } else {
      cells.push({kind: 'note', noteStyle: note.noteStyle});
      consumed.add(note);
      if (firstMainIndex === null)
        firstMainIndex = track.notes.indexOf(resolveMainNote(note));
    }
  }

  return {cells, firstMainIndex};
}


// Build the cell for a whole polyrhythm, recursing into nested ones.
function polyrhythmCell(polyrhythm:PolyrhythmView): CopiedCell {
  const parentNotes = polyrhythm.start.polyrhythm
    ? polyrhythm.start.polyrhythm.notes
    : polyrhythm.start.track.notes;
  const span = parentNotes.indexOf(polyrhythm.end) - parentNotes.indexOf(polyrhythm.start) + 1;

  const cells:CopiedCell[] = [];
  let index = 0;
  while (index < polyrhythm.notes.length) {
    const note = polyrhythm.notes[index];
    const nested = note.track.polyrhythms.find(candidate => candidate.start === note);
    if (nested) {
      const cell = polyrhythmCell(nested);
      cells.push(cell);
      index += cell.kind === 'polyrhythm' ? cell.span : 1;
    } else {
      cells.push({kind: 'note', noteStyle: note.noteStyle});
      index++;
    }
  }

  return {kind: 'polyrhythm', span, length: polyrhythm.notes.length, cells};
}


// The visible notes under a polyrhythm, in iterator order.
function leafNotes(polyrhythm:PolyrhythmView): NoteView[] {
  const leaves:NoteView[] = [];
  let index = 0;
  while (index < polyrhythm.notes.length) {
    const note = polyrhythm.notes[index];
    const nested = note.track.polyrhythms.find(candidate => candidate.start === note);
    if (nested) {
      leaves.push(...leafNotes(nested));
      index += nestedSpan(nested);
    } else {
      leaves.push(note);
      index++;
    }
  }
  return leaves;
}


function nestedSpan(polyrhythm:PolyrhythmView): number {
  const parentNotes = polyrhythm.start.polyrhythm
    ? polyrhythm.start.polyrhythm.notes
    : polyrhythm.start.track.notes;
  return parentNotes.indexOf(polyrhythm.end) - parentNotes.indexOf(polyrhythm.start) + 1;
}


function flattenCells(cells:CopiedCell[]): (NoteStyle|null)[] {
  const styles:(NoteStyle|null)[] = [];
  for (const cell of cells) {
    if (cell.kind === 'note')
      styles.push(cell.noteStyle);
    else
      styles.push(...flattenCells(cell.cells));
  }
  return styles;
}


function blockCells(block:CopiedTrackBlock): CopiedCell[] {
  if (block.cells)
    return block.cells;
  // Blocks built without cells (older callers): flat note cells.
  return block.noteStyles.map(noteStyle => ({kind: 'note', noteStyle}));
}


// The visible notes a paste wrote to, in block order — including the
// sub-notes of polyrhythms the paste recreated. Call this AFTER the
// paste edit so recreated polyrhythms can be found; cells that were
// clipped at the track ends contribute nothing.
export function getPastedNotes(arrangement:ArrangementView, anchor:NoteView, blocks:CopiedTrackBlock[]): NoteView[] {
  const internalTarget = getInternalPasteTarget(anchor, blocks);
  if (internalTarget && arrangement.tracks.includes(anchor.track)) {
    const block = blocks[0];
    const cells = blockCells(block);
    const pastedNotes:NoteView[] = [];
    let cursor = internalTarget.startIndex;
    for (let index = 0; index < cells.length; index++) {
      if (cursor >= 0 && cursor < internalTarget.parentNotes.length)
        pastedNotes.push(internalTarget.parentNotes[cursor]);
      cursor++;
    }
    return pastedNotes;
  }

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

    let cursor = anchorIndex + block.startOffset;
    for (const cell of blockCells(block)) {
      const span = cell.kind === 'polyrhythm' ? cell.span : 1;
      if (cursor >= 0 && cursor + span <= destTrack.notes.length) {
        if (cell.kind === 'note') {
          pastedNotes.push(destTrack.notes[cursor]);
        } else {
          const recreated = destTrack.polyrhythms.find(polyrhythm =>
            polyrhythm.start === destTrack.notes[cursor]
            && polyrhythm.end === destTrack.notes[cursor + span - 1]);
          if (recreated)
            pastedNotes.push(...leafNotes(recreated));
          else
            pastedNotes.push(...destTrack.notes.slice(cursor, cursor + span));
        }
      }
      cursor += span;
    }
  }
  return pastedNotes;
}


// The next destination for repeated pastes. Flat single-track blocks
// anchored on a sub-note advance within that polyrhythm; all other
// blocks retain their main-note positioning.
export function getNextPasteAnchor(anchor:NoteView, blocks:CopiedTrackBlock[]): NoteView|null {
  const internalTarget = getInternalPasteTarget(anchor, blocks);
  if (internalTarget) {
    const nextIndex = internalTarget.startIndex + blockCells(blocks[0]).length;
    return internalTarget.parentNotes[nextIndex] ?? null;
  }

  const mainAnchor = resolveMainNote(anchor);
  const nextIndex = mainAnchor.track.notes.indexOf(mainAnchor) + copiedLength(blocks);
  return mainAnchor.track.notes[nextIndex] ?? null;
}


// Write the copied blocks at the anchor note. Returns whether anything
// actually changed, plus the visible notes written to (for re-selecting
// them). Polyrhythm cells recreate their structure at the destination;
// any polyrhythm already overlapping the overwritten region is removed
// first (with its nested polyrhythms), so a paste never leaves a
// half-overwritten or orphaned polyrhythm behind, and never writes to
// hidden parent notes. A cell that does not fit entirely within the
// track is skipped — the track is never extended.
export function applyPaste(arrangement:ArrangementView, anchor:NoteView, blocks:CopiedTrackBlock[]): {changed:boolean, pastedNotes:NoteView[]} {
  const internalTarget = getInternalPasteTarget(anchor, blocks);
  if (internalTarget && arrangement.tracks.includes(anchor.track)) {
    const result = pasteCells(
      anchor.track as Track,
      internalTarget.parentNotes as Note[],
      internalTarget.startIndex,
      blockCells(blocks[0])
    );
    return result;
  }

  const anchorNote = resolveMainNote(anchor);
  const anchorTrack = anchorNote.track;
  const anchorIndex = anchorTrack.notes.indexOf(anchorNote);
  const anchorTrackIndex = arrangement.tracks.indexOf(anchorTrack);
  if (anchorIndex === -1 || anchorTrackIndex === -1)
    return {changed: false, pastedNotes: []};

  let changed = false;
  const pastedNotes:NoteView[] = [];

  for (const block of blocks) {
    const destTrack = arrangement.tracks[anchorTrackIndex + block.trackOffset] as Track|undefined;
    if (!destTrack)
      continue;

    const result = pasteCells(destTrack, destTrack.notes, anchorIndex + block.startOffset, blockCells(block));
    changed = changed || result.changed;
    pastedNotes.push(...result.pastedNotes);
  }

  return {changed, pastedNotes};
}


// Paste cells into a sequence of parent notes (a track's main notes, or
// a polyrhythm's sub-notes when recreating nested structure).
function pasteCells(track:Track, parentNotes:Note[], startIndex:number, cells:CopiedCell[]): {changed:boolean, pastedNotes:NoteView[]} {
  let changed = false;
  const pastedNotes:NoteView[] = [];
  let cursor = startIndex;

  for (const cell of cells) {
    const span = cell.kind === 'polyrhythm' ? cell.span : 1;

    if (span < 1 || (cell.kind === 'polyrhythm' && cell.length < 1)
        || cursor < 0 || cursor + span > parentNotes.length) {
      cursor += Math.max(span, 0); // Clipped: does not fit entirely, skip the cell
      continue;
    }

    // Remove destination polyrhythms overlapping the region this cell
    // overwrites, so the pasted content replaces them cleanly.
    const overlapping = track.polyrhythms.filter(polyrhythm => {
      if (!parentNotes.includes(polyrhythm.start))
        return false;
      const start = parentNotes.indexOf(polyrhythm.start);
      const end = parentNotes.indexOf(polyrhythm.end);
      return start <= cursor + span - 1 && end >= cursor;
    });
    for (const polyrhythm of overlapping) {
      removePolyrhythmRecursive(track, polyrhythm);
      changed = true;
    }

    if (cell.kind === 'note') {
      const destNote = parentNotes[cursor];
      pastedNotes.push(destNote);
      if (destNote.noteStyle !== cell.noteStyle) {
        destNote.noteStyle = cell.noteStyle;
        changed = true;
      }
    } else {
      // The covered parent notes become rests under the new polyrhythm,
      // so no stale styles reappear if it is later removed.
      for (let i = cursor; i < cursor + span; i++) {
        if (parentNotes[i].noteStyle !== null) {
          parentNotes[i].noteStyle = null;
          changed = true;
        }
      }
      track.addPolyrhythm(parentNotes[cursor], parentNotes[cursor + span - 1], cell.length);
      changed = true;
      const created = track.polyrhythms[track.polyrhythms.length - 1];
      const inner = pasteCells(track, created.notes, 0, cell.cells);
      changed = changed || inner.changed;
      pastedNotes.push(...leafNotes(created));
    }

    cursor += span;
  }

  return {changed, pastedNotes};
}


function getInternalPasteTarget(anchor:NoteView, blocks:CopiedTrackBlock[]): {parentNotes:NoteView[], startIndex:number}|null {
  if (!anchor.polyrhythm || blocks.length !== 1)
    return null;

  const [block] = blocks;
  if (block.trackOffset !== 0 || block.startOffset !== 0)
    return null;

  const cells = blockCells(block);
  if (!cells.length || cells.some(cell => cell.kind !== 'note'))
    return null;

  const parentNotes = anchor.polyrhythm.notes;
  const startIndex = parentNotes.indexOf(anchor);
  return startIndex === -1 ? null : {parentNotes, startIndex};
}


function copiedLength(blocks:CopiedTrackBlock[]): number {
  let length = 0;
  for (const block of blocks) {
    const blockLength = block.cells
      ? block.cells.reduce((total, cell) => total + (cell.kind === 'polyrhythm' ? cell.span : 1), 0)
      : block.noteStyles.length;
    length = Math.max(length, block.startOffset + blockLength);
  }
  return length;
}


// Remove a polyrhythm and every polyrhythm nested inside it, clearing
// the parent notes it covered back to rests.
function removePolyrhythmRecursive(track:Track, polyrhythm:Polyrhythm): void {
  const nested = track.polyrhythms.filter(candidate => candidate.start.polyrhythm === polyrhythm);
  for (const child of nested)
    removePolyrhythmRecursive(track, child);

  const parentNotes = (polyrhythm.start.polyrhythm
    ? polyrhythm.start.polyrhythm.notes
    : track.notes) as Note[];
  const start = parentNotes.indexOf(polyrhythm.start);
  const end = parentNotes.indexOf(polyrhythm.end);
  for (let i = start; i <= end; i++)
    parentNotes[i].noteStyle = null;

  track.removePolyrhythm(polyrhythm);
}


// Cut: erase the selection's note styles AND remove any polyrhythm
// fully contained in the selection (its region goes back to main-note
// rests). A partially selected polyrhythm keeps its structure; only
// the selected sub-notes are erased. Unlike Delete, which only erases
// styles. Returns whether anything changed.
export function applyCut(selections:Map<TrackView, {selectedNotes:Set<NoteView>}>): boolean {
  let changed = false;

  selections.forEach((selection, trackView) => {
    const track = trackView as Track;
    const selectedNotes = selection.selectedNotes;
    if (!selectedNotes.size)
      return;

    const fullyContained = track.polyrhythms.filter(polyrhythm =>
      leafNotes(polyrhythm).every(leaf => selectedNotes.has(leaf)));
    // Only remove the outermost fully-contained ones here; nested ones
    // are removed recursively with them. A fully-contained polyrhythm
    // inside a partially selected outer one is removed on its own.
    const outermost = fullyContained.filter(polyrhythm =>
      !fullyContained.some(other => other !== polyrhythm && isNestedInside(polyrhythm, other)));
    for (const polyrhythm of outermost) {
      removePolyrhythmRecursive(track, polyrhythm);
      changed = true;
    }

    selectedNotes.forEach(note => {
      if (note.noteStyle !== null) {
        (note as Note).noteStyle = null;
        changed = true;
      }
    });
  });

  return changed;
}


function isNestedInside(polyrhythm:PolyrhythmView, ancestor:PolyrhythmView): boolean {
  let parent = polyrhythm.start.polyrhythm;
  while (parent) {
    if (parent === ancestor)
      return true;
    parent = parent.start.polyrhythm;
  }
  return false;
}
