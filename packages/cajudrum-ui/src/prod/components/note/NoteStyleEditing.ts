import { createAudioBufferPlayer } from 'cajudrum-player';
import type { NoteStyle, NoteView, EditCommand } from 'cajudrum-core/types';

let hoveredNote:NoteView|null = null;
let audioContext:AudioContext|null = null;

export function setHoveredNote(note:NoteView|null): void {
  hoveredNote = note;
}

export function clearHoveredNote(note:NoteView): void {
  if (hoveredNote === note)
    hoveredNote = null;
}

export function getHoveredNote(): NoteView|null {
  return hoveredNote;
}

export function editNoteStyle(note:NoteView, noteStyle:NoteStyle|null, edit:(command:EditCommand) => void): void {
  edit({note, noteStyle});
  if (noteStyle?.audioBuffer) {
    audioContext ??= new AudioContext();
    createAudioBufferPlayer(noteStyle.audioBuffer, audioContext);
    audioContext.resume();
  }
}
