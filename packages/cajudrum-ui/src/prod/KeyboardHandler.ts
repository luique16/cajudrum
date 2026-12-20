import type { EventEngine } from 'cajudrum-player/types';
import type { ArrangementPlayer } from 'cajudrum-player/types';
import { closeAllOverlays, hasOpenOverlay, toggleOverlay } from './components/Overlay.js';
import {
  beatSaves,
  beatSavesErrorMessage,
  BEAT_SAVED_TOAST_EVENT,
  SAVE_NAME_INPUT_ID,
  SAVE_WITH_TYPED_NAME_EVENT
} from './beat-saves.js';
import type { ModeManager } from './ModeManager.js';
import type { SelectionManager } from './SelectionManager.js';
import type { CajuDrum } from 'cajudrum-core/types';
import { copySelection, getPastedNotes, resolveMainNote, type CopiedSelection } from 'cajudrum-core';
import { editNoteStyle, getHoveredNote } from './components/note/NoteStyleEditing.js';


export function createKeyboardHandler(eventEngine:EventEngine, arrangementPlayer:ArrangementPlayer, cajuDrum:CajuDrum, selectionManager:SelectionManager, modeManager:ModeManager) {
  // The last block the user copied or cut, or null if nothing has been
  // copied yet. Lives here (not in the system clipboard): pasting reads
  // noteStyles straight from it, so it survives the track changing.
  let clipboard:CopiedSelection|null = null;

  window.addEventListener('keydown', event => handleKeyDown(event));
  window.addEventListener('keyup', event => handleKeyUp(event));

  function handleKeyDown(event:KeyboardEvent): void {
    if (
      !isTextEditingTarget(event.target)
      && !event.ctrlKey && !event.metaKey && !event.altKey
    ) {
      const hoveredNote = getHoveredNote();
      if (hoveredNote && /^[0-9]$/.test(event.key)) {
        if (event.key === '0') {
          editNoteStyle(hoveredNote, null, command => cajuDrum.edit(command));
          event.preventDefault();
        } else {
          const noteStyle = Object.values(hoveredNote.track.instrument.noteStyles)[Number(event.key) - 1];
          if (noteStyle) {
            editNoteStyle(hoveredNote, noteStyle, command => cajuDrum.edit(command));
            event.preventDefault();
          }
        }
      }
    }

    switch (event.key) {
      case 'Home':
        if (!isTextEditingTarget(event.target)) {
          arrangementPlayer.clearLoopMarkers();
          arrangementPlayer.seek({bar:1, step:1});
          event.preventDefault();
        }
        break;
      case 'Escape': {
        const overlayWasOpen = hasOpenOverlay();
        closeAllOverlays();
        selectionManager.deselectAll();
        modeManager.deletePolyrhythmMode = false;
        if (!overlayWasOpen) {
          arrangementPlayer.clearLoopMarkers();
          arrangementPlayer.seek({bar:1, step:1});
        }
        break;
      }
      case ' ':
        if (eventEngine.state === 'stopped')
          eventEngine.play();
        else
          eventEngine.stop();
        event.preventDefault(); // This is to prevent spaces getting written in number inputs
        break;
      case 'i':
      case 'I':
        if (!isTextEditingTarget(event.target) && !event.ctrlKey && !event.metaKey && !event.altKey) {
          if (event.shiftKey)
            arrangementPlayer.setLoopStart(null);
          else
            arrangementPlayer.setLoopStart(getCurrentStepIndex());
          event.preventDefault();
        }
        break;
      case 'o':
      case 'O':
        if (!isTextEditingTarget(event.target) && !event.ctrlKey && !event.metaKey && !event.altKey) {
          if (event.shiftKey)
            arrangementPlayer.setLoopEnd(null);
          else
            arrangementPlayer.setLoopEnd(getCurrentStepIndex() + 1);
          event.preventDefault();
        }
        break;
      case 'Alt':
        modeManager.deletePolyrhythmMode = true;
        event.preventDefault();
        break;
      case 'Backspace':
      case 'Delete':
        if (!isTextEditingTarget(event.target)) {
          if (selectionManager.selections.size) {
            cajuDrum.edit({arrangement:cajuDrum.arrangement, clearSelection:selectionManager.selections});
            selectionManager.deselectAll();
          } else {
            const hoveredNote = getHoveredNote();
            if (hoveredNote && !event.ctrlKey && !event.metaKey && !event.altKey)
              editNoteStyle(hoveredNote, null, command => cajuDrum.edit(command));
          }
          event.preventDefault();
        }
        break;

      // Copy / Cut / Paste selected blocks of beats.
      // Ctrl on Windows/Linux, Cmd on Mac — same guard as the other
      // shortcuts, so typing in inputs (title, tempo, ...) is untouched.
      // After copying, click a note to set the paste destination. Without
      // a destination click, paste uses the current selection anchor.
      case 'c':
      case 'C':
        if ((event.ctrlKey || event.metaKey) && !(event.target instanceof HTMLInputElement)) {
          const copied = copySelection(selectionManager.selections, selectionManager.getAnchor());
          if (copied) {
            clipboard = copied; // Nothing selected: keep the old clipboard
            selectionManager.enablePasteTargeting();
          }
          event.preventDefault();
        }
        break;
      case 'x':
      case 'X':
        if ((event.ctrlKey || event.metaKey) && !(event.target instanceof HTMLInputElement)) {
          const copied = copySelection(selectionManager.selections, selectionManager.getAnchor());
          if (copied) {
            clipboard = copied;
            // Cut goes through edit() as a single undo step: it erases
            // the selected styles and removes any polyrhythm fully
            // inside the selection (Delete only erases styles). Then
            // the selection is dropped, as with Delete.
            cajuDrum.edit({arrangement:cajuDrum.arrangement, cutSelection:selectionManager.selections});
            selectionManager.deselectAll();
            selectionManager.enablePasteTargeting();
          }
          event.preventDefault();
        }
        break;
      case 'v':
      case 'V':
        if ((event.ctrlKey || event.metaKey) && !(event.target instanceof HTMLInputElement)) {
          const anchor = selectionManager.hasPasteAnchor()
            ? selectionManager.getPasteAnchor()
            : selectionManager.getAnchor();
          if (clipboard && anchor) {
            cajuDrum.edit({arrangement:cajuDrum.arrangement, pasteSelection:{anchor, blocks:clipboard.blocks}});
            selectionManager.finishPasteTargeting();
            // Read the pasted region back after the edit, so the
            // sub-notes of any recreated polyrhythms get selected too.
            const pastedNotes = getPastedNotes(cajuDrum.arrangement, anchor, clipboard.blocks);
            if (pastedNotes.length) {
              selectionManager.selectNotes(pastedNotes);
              const mainAnchor = resolveMainNote(anchor);
              const nextIndex = mainAnchor.track.notes.indexOf(mainAnchor) + copiedLength(clipboard);
              selectionManager.setPasteAnchor(mainAnchor.track.notes[nextIndex] ?? null);
            }
          }
          // No clipboard yet, or no anchor to paste at: do nothing, and
          // never paste silently at the start of the track.
          event.preventDefault();
        }
        break;

      // Save the beat to the browser library ("Meus beats").
      // Ctrl+S / Cmd+S overwrites the save that is open, or opens the
      // panel when none is; Ctrl+Shift+S always opens the panel
      // ("save as"). preventDefault always, so the browser's own
      // save-page dialog never appears — even while typing. Inside
      // other inputs we otherwise leave typing alone, except the
      // panel's name field, where Ctrl+S saves with the typed name.
      case 's':
      case 'S':
        if (event.ctrlKey || event.metaKey) {
          event.preventDefault();
          const target = event.target as HTMLElement | null;
          if (target?.id === SAVE_NAME_INPUT_ID && !event.shiftKey) {
            window.dispatchEvent(new CustomEvent(SAVE_WITH_TYPED_NAME_EVENT));
          } else if (event.shiftKey) {
            toggleOverlay('beat_saves', 'show');
          } else if (!(event.target instanceof HTMLInputElement)) {
            const result = beatSaves.quickSave(cajuDrum);
            if (result === null) {
              toggleOverlay('beat_saves', 'show');
            } else if (result.ok) {
              window.dispatchEvent(new CustomEvent(BEAT_SAVED_TOAST_EVENT, {
                detail: `Salvo! “${result.value.name}” atualizado ✓`
              }));
            } else {
              // Cast: the webapp tsconfig does not narrow this union.
              const {error} = result as {error:Parameters<typeof beatSavesErrorMessage>[0]};
              window.dispatchEvent(new CustomEvent(BEAT_SAVED_TOAST_EVENT, {
                detail: beatSavesErrorMessage(error)
              }));
            }
          }
        }
        break;

      // Undo/Redo: We have different conventions between Mac and Windows
      // Windows: ctrl+z / ctrl+y
      // Mac: command+z / command+shift+z
      // We allow overlap for maximum cross-browser consistency, except where it actually causes confusion
      case 'z':
        if (event.ctrlKey || event.metaKey) {
          if (!(event.target instanceof HTMLInputElement)) {
            if (event.shiftKey)
              cajuDrum.redo(); // Standard redo on Mac, and no problem to allow it on Windows
            else
              cajuDrum.undo(); // With ctrl, this doesn't even trigger on Mac. Seems harmless to include it anyway.
            event.preventDefault(); // otherwise ctrl+z can undo typing in inputs
          }
        }
        break;
      case 'y':
        // We do not allow command+y to redo on Mac
        // On Chrome, Firefox, and Safari, it triggers browser things, and so is very confusing to also redo
        if (event.ctrlKey)
          cajuDrum.redo();
        break;
    }
  }

  function handleKeyUp(event:KeyboardEvent): void {
    if (event.key === 'Alt')
      modeManager.deletePolyrhythmMode = false;
  }

  function isTextEditingTarget(target:EventTarget|null): boolean {
    return target instanceof HTMLInputElement
      || target instanceof HTMLTextAreaElement
      || target instanceof HTMLSelectElement
      || (target instanceof HTMLElement && target.isContentEditable);
  }

  function getCurrentStepIndex(): number {
    const stepCount = arrangementPlayer.arrangement.timeParams.timings.length;
    if (!stepCount)
      return 0;
    const stepDuration = arrangementPlayer.realTimeLength / stepCount;
    return Math.max(0, Math.min(stepCount - 1, Math.floor(arrangementPlayer.currentPosition / stepDuration)));
  }
}


function copiedLength(selection:CopiedSelection): number {
  let length = 0;
  for (const block of selection.blocks) {
    const blockLength = block.cells
      ? block.cells.reduce((total, cell) => total + (cell.kind === 'polyrhythm' ? cell.span : 1), 0)
      : block.noteStyles.length;
    length = Math.max(length, block.startOffset + blockLength);
  }
  return length;
}
