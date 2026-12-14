import { useContext, useEffect, useRef, useState } from 'react';
import type { BeatSave, BeatSavesResult } from 'bananadrum-core';
import {
  beatSaves,
  beatSavesErrorMessage,
  BEAT_SAVED_TOAST_EVENT,
  SAVE_NAME_INPUT_ID,
  SAVE_WITH_TYPED_NAME_EVENT
} from '../beat-saves.js';
import { getColourGroupColour } from '../track-colour.js';
import { useOverlayState } from '../hooks/useOverlayState.js';
import { useSubscription } from '../hooks/useSubscription.js';
import { BananaDrumContext } from './BananaDrumViewer.js';
import { toggleOverlay } from './Overlay.js';


// "Meus beats": the named beat library kept in this browser.
// The rest of the UI is upstream English; this panel is PT-BR on
// purpose — it is Quito's own feature, in his language (see SPEC.md).

type Feedback = {kind: 'success' | 'error', message: string} | null;


// The global keyboard handler treats space as play/pause, Delete as
// "clear selection", etc. Typing in the panel must not trigger any of
// that, so inputs stop keydowns from reaching it — except Ctrl+S
// (save with the typed name) and Escape (close the panel).
function stopKeysExceptSaveAndEscape(event:React.KeyboardEvent): void {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's')
    return;
  if (event.key === 'Escape')
    return;
  event.stopPropagation();
}


export function BeatSavesPanel(): JSX.Element {
  const bananaDrum = useContext(BananaDrumContext);
  const [, setRefreshCount] = useState(0);
  const refresh = () => setRefreshCount(count => count + 1);
  useSubscription(beatSaves, refresh);
  // Re-render on edits so the "alterações não salvas" dot stays honest.
  useSubscription(bananaDrum.topics.currentState, refresh);

  const [name, setName] = useState('');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<Feedback>(null);
  const feedbackTimeout = useRef<number>(undefined);

  const showFeedback = (next:Feedback) => {
    setFeedback(next);
    window.clearTimeout(feedbackTimeout.current);
    if (next?.kind === 'success')
      feedbackTimeout.current = window.setTimeout(() => setFeedback(null), 3000);
  };

  const saves = beatSaves.list();
  const active = beatSaves.activeSave();
  const dirty = beatSaves.hasUnsavedChanges(bananaDrum);
  const visibleSaves = saves.filter(save =>
    save.name.toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR'))
  );

  const saveWithName = (rawName:string) => {
    const result = beatSaves.saveNew(bananaDrum, rawName);
    if (result.ok) {
      setName('');
      showFeedback({kind: 'success', message: `Salvo! “${result.value.name}” tá guardado neste navegador 🎵`});
    } else {
      showFeedback({kind: 'error', message: beatSavesErrorMessage(result.error)});
    }
  };

  // Every time the panel opens, pre-fill the name field with a sensible
  // suggestion and clear stale search/feedback.
  useOverlayState({
    onOpen: () => {
      setName(beatSaves.suggestedName(bananaDrum));
      setSearch('');
      setFeedback(null);
    }
  });

  // Ctrl+S while typing in the name field saves with the typed name
  // (the keyboard handler prevents the browser dialog and fires this).
  useEffect(() => {
    const handler = () => {
      const input = document.getElementById(SAVE_NAME_INPUT_ID) as HTMLInputElement | null;
      saveWithName(input?.value ?? name);
    };
    window.addEventListener(SAVE_WITH_TYPED_NAME_EVENT, handler);
    return () => window.removeEventListener(SAVE_WITH_TYPED_NAME_EVENT, handler);
  });

  const loadSave = (save:BeatSave) => {
    const result = beatSaves.load(bananaDrum, save.id);
    if (result.ok) {
      toggleOverlay('beat_saves', 'hide');
    } else {
      showFeedback({kind: 'error', message: beatSavesErrorMessage(result.error)});
    }
  };

  const exportSaves = () => {
    const blob = new Blob([beatSaves.exportJson()], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'cajudrum-meus-beats.json';
    link.click();
    URL.revokeObjectURL(url);
    showFeedback({kind: 'success', message: 'Backup exportado! Guarda esse arquivo com carinho 💾'});
  };

  const importSaves = (file:File) => {
    file.text().then(text => {
      const result = beatSaves.importJson(text);
      if (result.ok) {
        showFeedback({
          kind: 'success',
          message: result.value.imported
            ? `${result.value.imported} beat(s) importado(s)! 🎉`
            : 'Nenhum beat válido nesse arquivo.'
        });
      } else {
        showFeedback({kind: 'error', message: 'Esse arquivo não parece um backup de beats do Cajudrum.'});
      }
    }).catch(() => {
      showFeedback({kind: 'error', message: 'Não consegui ler esse arquivo.'});
    });
  };

  return (
    <div className="viewport-wrapper">
      <div className="beat-saves-panel">
        <div className="beat-saves-header">
          <div>
            <h2>Meus beats</h2>
            <p className="beat-saves-subtitle">
              Saves guardados neste navegador. <strong>Ctrl+S</strong> salva rápido,
              <strong> Ctrl+Shift+S</strong> abre esta lista.
            </p>
          </div>
          <button
            className="push-button small gray beat-saves-close"
            onClick={() => toggleOverlay('beat_saves', 'hide')}
            aria-label="Fechar Meus beats"
          >✕</button>
        </div>

        <form
          className="beat-saves-new"
          onSubmit={event => {
            event.preventDefault();
            saveWithName(name);
          }}
        >
          <label htmlFor={SAVE_NAME_INPUT_ID}>Salvar o beat atual como</label>
          <div className="beat-saves-new-row">
            <input
              id={SAVE_NAME_INPUT_ID}
              type="text"
              value={name}
              maxLength={80}
              placeholder="Nome do beat"
              onChange={event => setName(event.target.value)}
              onKeyDown={stopKeysExceptSaveAndEscape}
            />
            <button type="submit" className="push-button yellow">Salvar beat atual</button>
          </div>
          {active && (
            <p className="beat-saves-active-note">
              Aberto agora: <strong>{active.name}</strong>
              {dirty
                ? ' — com alterações não salvas ●'
                : ' — tudo salvo ✓'}
            </p>
          )}
        </form>

        {feedback && (
          <p className={`beat-saves-feedback ${feedback.kind}`} role="status">{feedback.message}</p>
        )}

        {saves.length > 0 && (
          <input
            className="beat-saves-search"
            type="search"
            value={search}
            placeholder="Buscar beat pelo nome…"
            aria-label="Buscar beat pelo nome"
            onChange={event => setSearch(event.target.value)}
            onKeyDown={stopKeysExceptSaveAndEscape}
          />
        )}

        <div className="beat-saves-list">
          {saves.length === 0 && (
            <div className="beat-saves-empty">
              <p className="beat-saves-empty-icon">🥁</p>
              <p>Nenhum beat salvo ainda — salva o primeiro aí em cima 🎵</p>
            </div>
          )}
          {saves.length > 0 && visibleSaves.length === 0 && (
            <div className="beat-saves-empty">
              <p>Nenhum beat com esse nome. Tenta outra busca 🔎</p>
            </div>
          )}
          {visibleSaves.map(save => (
            <BeatSaveCard
              key={save.id}
              save={save}
              isActive={beatSaves.isActive(save)}
              isDirty={beatSaves.isActive(save) && dirty}
              onLoad={() => loadSave(save)}
              onFeedback={showFeedback}
            />
          ))}
        </div>

        <div className="beat-saves-footer">
          <div className="beat-saves-backup">
            <button className="push-button small gray" onClick={exportSaves} disabled={!saves.length}>
              Exportar backup
            </button>
            <label className="push-button small gray beat-saves-import">
              Importar backup
              <input
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={event => {
                  const file = event.target.files?.[0];
                  if (file)
                    importSaves(file);
                  event.target.value = '';
                }}
              />
            </label>
          </div>
          <p>
            Os saves vivem só neste navegador: limpar os dados do site apaga tudo.
            Pra mandar um beat pra alguém, usa o botão Share — e o backup acima
            serve pra guardar uma cópia dos seus saves.
          </p>
        </div>
      </div>
    </div>
  );
}


function BeatSaveCard({save, isActive, isDirty, onLoad, onFeedback}: {
  save: BeatSave,
  isActive: boolean,
  isDirty: boolean,
  onLoad: () => void,
  onFeedback: (feedback:Feedback) => void
}): JSX.Element {
  const bananaDrum = useContext(BananaDrumContext);
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(save.name);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [confirmingOverwrite, setConfirmingOverwrite] = useState(false);

  const report = (result:BeatSavesResult<unknown>, successMessage:string) => {
    if (result.ok)
      onFeedback({kind: 'success', message: successMessage});
    else
      onFeedback({kind: 'error', message: beatSavesErrorMessage(result.error)});
  };

  const {timeParams, tracks} = save.snapshot;
  const bars = timeParams.length;
  const meta = `${timeParams.tempo} BPM · ${bars} ${bars === 1 ? 'compasso' : 'compassos'} · ${tracks.length} ${tracks.length === 1 ? 'trilha' : 'trilhas'}`;
  const updated = new Date(save.updatedAt).toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });

  return (
    <article className={`beat-save-card${isActive ? ' active' : ''}`}>
      <BeatMiniPreview save={save} />
      <div className="beat-save-card-main">
        {renaming ? (
          <form
            className="beat-save-rename"
            onSubmit={event => {
              event.preventDefault();
              const result = beatSaves.rename(bananaDrum, save.id, renameValue);
              report(result, `Renomeado pra “${result.ok ? result.value.name : renameValue.trim()}” ✏️`);
              if (result.ok)
                setRenaming(false);
            }}
          >
            <input
              type="text"
              value={renameValue}
              maxLength={80}
              autoFocus
              aria-label="Novo nome do beat"
              onChange={event => setRenameValue(event.target.value)}
              onKeyDown={stopKeysExceptSaveAndEscape}
            />
            <button type="submit" className="push-button small green">Salvar nome</button>
            <button type="button" className="push-button small gray" onClick={() => setRenaming(false)}>Cancelar</button>
          </form>
        ) : (
          <h3>
            {save.name}
            {isActive && <span className="beat-save-badge">aberto agora{isDirty ? ' ●' : ''}</span>}
          </h3>
        )}
        <p className="beat-save-meta">{meta}</p>
        <p className="beat-save-date">Atualizado em {updated}</p>
        {isDirty && <p className="beat-save-dirty">Alterações não salvas neste beat ●</p>}

        {confirmingDelete ? (
          <div className="beat-save-confirm">
            <span>Excluir “{save.name}” pra sempre?</span>
            <button
              className="push-button small yellow"
              onClick={() => {
                const result = beatSaves.remove(save.id);
                report(result, `“${save.name}” excluído.`);
                setConfirmingDelete(false);
              }}
            >Excluir mesmo</button>
            <button className="push-button small gray" onClick={() => setConfirmingDelete(false)}>Cancelar</button>
          </div>
        ) : confirmingOverwrite ? (
          <div className="beat-save-confirm">
            <span>Sobrescrever “{save.name}” com o beat atual?</span>
            <button
              className="push-button small yellow"
              onClick={() => {
                const result = beatSaves.overwrite(bananaDrum, save.id);
                report(result, `“${result.ok ? result.value.name : save.name}” atualizado com o beat atual ✓`);
                setConfirmingOverwrite(false);
              }}
            >Sobrescrever mesmo</button>
            <button className="push-button small gray" onClick={() => setConfirmingOverwrite(false)}>Cancelar</button>
          </div>
        ) : (
          <div className="beat-save-actions">
            <button className="push-button small green" onClick={onLoad}>Carregar</button>
            <button className="push-button small" onClick={() => setConfirmingOverwrite(true)}>Sobrescrever</button>
            <button
              className="push-button small gray"
              onClick={() => {
                setRenameValue(save.name);
                setRenaming(true);
              }}
            >Renomear</button>
            <button
              className="push-button small gray"
              onClick={() => report(beatSaves.duplicate(save.id), `Cópia de “${save.name}” criada 📄`)}
            >Duplicar</button>
            <button className="push-button small gray" onClick={() => setConfirmingDelete(true)}>Excluir</button>
          </div>
        )}
      </div>
    </article>
  );
}


// Tiny tracks × steps grid: a coloured dot wherever a note sounds.
// Long beats are squeezed (dots get thinner, then steps are sampled)
// so the card layout never breaks, however many bars the beat has.
function BeatMiniPreview({save}:{save:BeatSave}): JSX.Element {
  const bananaDrum = useContext(BananaDrumContext);
  const tracks = save.snapshot.tracks;
  const maxSteps = Math.max(1, ...tracks.map(track => track.notes.length));
  const shownSteps = Math.min(maxSteps, 64);
  const stepIndexes = Array.from({length: shownSteps}, (_, index) =>
    Math.floor(index * maxSteps / shownSteps)
  );

  const colourFor = (instrumentId:string): string => {
    const meta = bananaDrum.library.instrumentMetas.find(candidate => candidate.id === instrumentId);
    return getColourGroupColour(meta?.colourGroup ?? '');
  };

  return (
    <div
      className="beat-mini-preview"
      role="img"
      aria-label={`Prévia de ${save.name}: ${tracks.length} trilhas`}
      style={{gridTemplateColumns: `repeat(${shownSteps}, 1fr)`}}
    >
      {tracks.map(track => stepIndexes.map(stepIndex => {
        const note = track.notes[stepIndex];
        const sounds = note !== undefined && note !== '0';
        return (
          <span
            key={`${track.id}-${stepIndex}`}
            className={sounds ? 'beat-mini-dot sounds' : 'beat-mini-dot'}
            style={sounds ? {backgroundColor: colourFor(track.instrumentId)} : undefined}
          />
        );
      }))}
    </div>
  );
}


// Little confirmation pill for Ctrl+S while the panel is closed, so a
// quick save (or a failed one) is never silent.
export function BeatSavesToast(): JSX.Element | null {
  const [message, setMessage] = useState<string | null>(null);
  const timeout = useRef<number>(undefined);

  useEffect(() => {
    const handler = (event:Event) => {
      setMessage((event as CustomEvent<string>).detail);
      window.clearTimeout(timeout.current);
      timeout.current = window.setTimeout(() => setMessage(null), 2600);
    };
    window.addEventListener(BEAT_SAVED_TOAST_EVENT, handler);
    return () => window.removeEventListener(BEAT_SAVED_TOAST_EVENT, handler);
  }, []);

  if (!message)
    return null;
  return <div className="beat-saves-toast" role="status">{message}</div>;
}
