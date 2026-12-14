import { createBeatSavesStore, createPublisher, resolveOverwriteName } from 'bananadrum-core';
import type { BeatSave, BeatSavesError, BeatSavesResult } from 'bananadrum-core';
import type { ArrangementSnapshot, BananaDrum, Subscribable } from 'bananadrum-core/types';


// UI-side manager for the named beat library ("Meus beats").
//
// The storage itself lives in bananadrum-core (BeatSaves.ts, testable,
// defensive). This module adds the bits only the UI cares about: which
// save is currently open (the "active" save, remembered across reloads),
// whether the open beat has unsaved changes, and a publisher so the
// panel re-renders when anything changes. The keyboard handler and the
// panel both talk to this singleton, so Ctrl+S and the buttons always
// agree about what is active.

const ACTIVE_SAVE_KEY = 'cajudrum.saves.activeId.v1';

// Fired by the keyboard handler when Ctrl+S is pressed while the panel's
// name field is focused: the panel saves with the typed name.
export const SAVE_WITH_TYPED_NAME_EVENT = 'cajudrum:save-with-typed-name';
// Detail: the message to flash in the little toast (Ctrl+S feedback
// while the panel is closed, so saving never feels silent).
export const BEAT_SAVED_TOAST_EVENT = 'cajudrum:beat-saved-toast';
export const SAVE_NAME_INPUT_ID = 'beat-save-name-input';


export interface BeatSavesManager extends Subscribable {
  list(): BeatSave[]
  activeSave(): BeatSave | null
  isActive(save:BeatSave): boolean
  // True when a save is open and the current beat no longer matches it.
  hasUnsavedChanges(bananaDrum:BananaDrum): boolean
  suggestedName(bananaDrum:BananaDrum): string
  saveNew(bananaDrum:BananaDrum, name:string): BeatSavesResult<BeatSave>
  overwrite(bananaDrum:BananaDrum, id:string): BeatSavesResult<BeatSave>
  // Ctrl+S: overwrite the active save. Returns null when there is no
  // active save, so the caller can open the panel instead.
  quickSave(bananaDrum:BananaDrum): BeatSavesResult<BeatSave> | null
  load(bananaDrum:BananaDrum, id:string): BeatSavesResult<BeatSave>
  // Renaming the open save also retitles the beat on the page, so the
  // two never disagree (and the next Ctrl+S cannot revert either one).
  rename(bananaDrum:BananaDrum, id:string, name:string): BeatSavesResult<BeatSave>
  duplicate(id:string): BeatSavesResult<BeatSave>
  remove(id:string): BeatSavesResult<boolean>
  exportJson(): string
  importJson(json:string): BeatSavesResult<{imported:number, skipped:number}>
}


function createBeatSavesManager(): BeatSavesManager {
  const store = createBeatSavesStore();
  const publisher = createPublisher();
  let activeId: string | null = readActiveId();
  if (activeId && !store.get(activeId))
    activeId = null; // The save it pointed at is gone.

  return {
    list: () => store.list(),
    activeSave,
    isActive: save => save.id === activeId,
    hasUnsavedChanges,
    suggestedName,
    saveNew,
    overwrite,
    quickSave,
    load,
    rename,
    duplicate,
    remove,
    exportJson: () => store.exportJson(),
    importJson,
    subscribe: publisher.subscribe,
    unsubscribe: publisher.unsubscribe
  };


  function activeSave(): BeatSave | null {
    return activeId ? store.get(activeId) : null;
  }

  function hasUnsavedChanges(bananaDrum:BananaDrum): boolean {
    const active = activeSave();
    if (!active)
      return false;
    return JSON.stringify(bananaDrum.currentState) !== JSON.stringify(active.snapshot);
  }

  function suggestedName(bananaDrum:BananaDrum): string {
    const title = bananaDrum.arrangement.title.trim();
    if (title)
      return title;
    const taken = new Set(store.list().map(save => save.name));
    for (let number = 1; ; number++) {
      const suggestion = `Beat ${number}`;
      if (!taken.has(suggestion))
        return suggestion;
    }
  }

  function saveNew(bananaDrum:BananaDrum, name:string): BeatSavesResult<BeatSave> {
    const cleanName = name.trim() || suggestedName(bananaDrum);
    const result = store.create(cleanName, snapshotNamed(bananaDrum, cleanName));
    if (result.ok) {
      setActiveId(result.value.id);
      syncTitle(bananaDrum, result.value.name);
      publisher.publish();
    }
    return result;
  }

  function overwrite(bananaDrum:BananaDrum, id:string): BeatSavesResult<BeatSave> {
    const existing = store.get(id);
    if (!existing)
      return {ok: false, error: 'not-found'};
    // The save name and the beat title are one and the same: if Quito
    // renamed the beat by tapping its title, saving adopts that title
    // as the save's new name. It must never go the other way and
    // silently revert his rename back to the save's old name.
    const effectiveName = resolveOverwriteName(bananaDrum.arrangement.title, existing.name);
    const result = store.overwrite(id, snapshotNamed(bananaDrum, effectiveName), effectiveName);
    if (result.ok) {
      setActiveId(result.value.id);
      syncTitle(bananaDrum, result.value.name);
      publisher.publish();
    }
    return result;
  }

  function quickSave(bananaDrum:BananaDrum): BeatSavesResult<BeatSave> | null {
    const active = activeSave();
    if (!active)
      return null;
    return overwrite(bananaDrum, active.id);
  }

  function load(bananaDrum:BananaDrum, id:string): BeatSavesResult<BeatSave> {
    const save = store.get(id);
    if (!save)
      return {ok: false, error: 'not-found'};
    // Through edit(), so the load is one undoable step and the session
    // autosave + tab title follow from topics.currentState as usual.
    bananaDrum.edit({arrangement: bananaDrum.arrangement, loadSnapshot: save.snapshot});
    setActiveId(save.id);
    publisher.publish();
    return {ok: true, value: save};
  }

  function rename(bananaDrum:BananaDrum, id:string, name:string): BeatSavesResult<BeatSave> {
    const result = store.rename(id, name);
    if (result.ok) {
      // Renaming the open save retitles the beat on the page too.
      // Renaming some other save leaves the current title alone.
      if (id === activeId)
        syncTitle(bananaDrum, result.value.name);
      publisher.publish();
    }
    return result;
  }

  function duplicate(id:string): BeatSavesResult<BeatSave> {
    const result = store.duplicate(id);
    if (result.ok)
      publisher.publish();
    return result;
  }

  function remove(id:string): BeatSavesResult<boolean> {
    const result = store.remove(id);
    if (result.ok) {
      if (activeId === id)
        setActiveId(null);
      publisher.publish();
    }
    return result;
  }

  function importJson(json:string): BeatSavesResult<{imported:number, skipped:number}> {
    const result = store.importJson(json);
    if (result.ok)
      publisher.publish();
    return result;
  }


  function setActiveId(id:string | null): void {
    activeId = id;
    try {
      if (id)
        localStorage.setItem(ACTIVE_SAVE_KEY, id);
      else
        localStorage.removeItem(ACTIVE_SAVE_KEY);
    } catch {
      // Remembering the active save is a nicety; never break saving.
    }
  }
}


function readActiveId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_SAVE_KEY);
  } catch {
    return null;
  }
}


// The stored snapshot carries the save name as its title, so loading a
// save titles the beat (and the browser tab) after the save, and the
// unsaved-changes comparison has a stable reference.
function snapshotNamed(bananaDrum:BananaDrum, name:string): ArrangementSnapshot {
  return {...bananaDrum.currentState, title: name};
}


function syncTitle(bananaDrum:BananaDrum, name:string): void {
  if (bananaDrum.arrangement.title !== name)
    bananaDrum.edit({arrangement: bananaDrum.arrangement, newTitle: name});
}


export const beatSaves = createBeatSavesManager();


// Friendly PT-BR messages for the panel; the core returns error codes.
export function beatSavesErrorMessage(error:BeatSavesError): string {
  switch (error) {
    case 'storage-full':
      return 'A memória do navegador encheu 😬 Apaga algum save antigo (ou exporta um backup) e tenta de novo.';
    case 'storage-unavailable':
      return 'O navegador não deixou salvar aqui (armazenamento bloqueado). Tenta liberar os dados do site nas configurações.';
    case 'invalid-snapshot':
      return 'Esse beat não pôde ser salvo porque os dados estão estranhos. Nada foi alterado.';
    case 'not-found':
      return 'Esse save não existe mais. Atualiza a lista e tenta de novo.';
  }
}
