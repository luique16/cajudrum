import type { PolyrhythmView } from "cajudrum-core/types";
import { NoteViewer } from "./note/NoteViewer";

export function PolyrhythmViewer({polyrhythm}:{polyrhythm:PolyrhythmView}): JSX.Element {
  return (
    <div id={`polyrhythm-${polyrhythm.id}`} className="polyrhythm-viewer">
      <div className="polyrhythm-decoration" ></div>
      <div className="polyrhythm-notes-wrapper">
        {polyrhythm.notes.map(note => <NoteViewer note={note} key={note.id}/>)}
      </div>
    </div>
  );
}
