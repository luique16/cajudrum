import type { ArrangementView, Instrument, NoteStyle, NoteView, PolyrhythmView, TimeParamsView, TrackView } from './general'
import type { ArrangementSnapshot } from './snapshots'


export interface EditCommand_ArrangementTitle {
  arrangement: ArrangementView
  newTitle: string
}

export interface EditCommand_ArrangementAddTrack {
  arrangement: ArrangementView
  addTrack: Instrument
}

export interface EditCommand_ArrangementRemoveTrack {
  arrangement: ArrangementView
  removeTrack: TrackView
}

export interface EditCommand_ArrangementClear {
  arrangement: ArrangementView
  command: 'clear all tracks'
}

export interface EditCommand_ArrangementClearSelection {
  arrangement: ArrangementView
  clearSelection: Map<TrackView, {selectedNotes: Set<NoteView>}>
}

// One cell of a copied selection, in iterator order. A note cell is a
// single visible note (null style = rest). A polyrhythm cell is a whole
// polyrhythm: span is how many parent notes it covers, length is how
// many sub-notes it has, and cells are its contents in order (nested
// polyrhythms are polyrhythm cells inside cells). Copying only part of a
// polyrhythm produces plain note cells for the copied sub-notes instead.
export type CopiedCell =
  | {kind: 'note', noteStyle: NoteStyle | null}
  | {kind: 'polyrhythm', span: number, length: number, cells: CopiedCell[]}

// One track's worth of a copied selection, as produced by copySelection().
// trackOffset is the track's position relative to the anchor track
// (0 = the anchor track itself, +1 = the track below it, and so on),
// startOffset is the main-note position of the first copied cell relative
// to the anchor note, and cells holds the copied cells in order.
// noteStyles is the flattened list of visible note styles (kept for
// blocks without polyrhythms / older callers); paste uses cells when
// present and falls back to noteStyles as flat note cells otherwise.
export interface CopiedTrackBlock {
  trackOffset: number
  startOffset: number
  cells?: CopiedCell[]
  noteStyles: (NoteStyle | null)[]
}

export interface EditCommand_ArrangementCutSelection {
  arrangement: ArrangementView
  cutSelection: Map<TrackView, {selectedNotes: Set<NoteView>}>
}

export interface EditCommand_ArrangementPasteSelection {
  arrangement: ArrangementView
  pasteSelection: {
    anchor: NoteView
    blocks: CopiedTrackBlock[]
  }
}

// Load a whole saved beat (from the beat-saves library) into the
// arrangement. Goes through edit() like every other change, so it lands
// on the undo stack: Ctrl+Z after loading brings the previous beat back.
export interface EditCommand_ArrangementLoadSnapshot {
  arrangement: ArrangementView
  loadSnapshot: ArrangementSnapshot
}

export interface EditCommand_ArrangementAddPolyrhythms {
  arrangement: ArrangementView
  addPolyrhythms: {
    length: number
    selection: Map<TrackView, {range:[NoteView, NoteView]}>
  }
}

export interface EditCommand_TrackRemovePolyrhythm {
  track: TrackView
  removePolyrhythm: PolyrhythmView
}

export interface EditCommand_TrackClear {
  track: TrackView
  command: 'clear'
}

export interface EditCommand_Note {
  note: NoteView
  noteStyle: NoteStyle | null
}

export interface EditCommand_TimeParamsTimeSignature {
  timeParams: TimeParamsView
  timeSignature: string
  pulse: string
  stepResolution: number
}

export interface EditCommand_TimeParamsTempo {
  timeParams: TimeParamsView
  tempo: number
}

export interface EditCommand_TimeParamsLength {
  timeParams: TimeParamsView
  length: number
}

// This command is never sent to edit(), but we save it in the first history state
export interface EditCommand_LoadPage {}

// We would really like to use "exclusive or" in the union types below, but TypeScript doesn't currently support this
// Support may come, so rather than try to enforce it, we're keeping things simple for now
// Possible approach: https://effectivetypescript.com/2021/11/11/optional-never/
// Or libraries: ts-xor, ts-essentials

export type EditCommand_Arrangement =
  EditCommand_ArrangementTitle
  | EditCommand_ArrangementAddPolyrhythms
  | EditCommand_ArrangementAddTrack
  | EditCommand_ArrangementRemoveTrack
  | EditCommand_ArrangementClear
  | EditCommand_ArrangementClearSelection
  | EditCommand_ArrangementPasteSelection
  | EditCommand_ArrangementCutSelection
  | EditCommand_ArrangementLoadSnapshot

export type EditCommand_Track =
  EditCommand_TrackRemovePolyrhythm
  | EditCommand_TrackClear

export type EditCommand_TimeParams =
  EditCommand_TimeParamsTimeSignature
  | EditCommand_TimeParamsTempo
  | EditCommand_TimeParamsLength

export type EditCommand = 
  EditCommand_Arrangement
  | EditCommand_Track
  | EditCommand_Note
  | EditCommand_TimeParams
  | EditCommand_LoadPage
