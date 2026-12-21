import type { ArrangementView } from "cajudrum-core/types";
import { getEventEngine } from "cajudrum-player";
import { useCallback, useContext, useRef, useState } from "react";
import { ServicesContext } from "../../components/CajuDrumViewer.js";
import { useSubscription } from "../../hooks/useSubscription";
import { ExpandingSpacer } from "../ExpandingSpacer";
import { Overlay, toggleOverlay } from "../Overlay";
import { SelectionControls } from "../SelectionControls";
import { ShareButton } from "../ShareButton";
import { SmallSpacer } from "../SmallSpacer";
import { ArrangementPlayerContext } from "./ArrangementViewer";
import { TimeControls } from "./TimeControls";
import { ArrangementTitle } from "./ArrangementTitle";
import { UndoRedo } from './UndoRedo';



const eventEngine = getEventEngine();


export function ArrangementControlsTop(): JSX.Element {
  const [playing, setPlaying] = useState(eventEngine.state === 'playing');
  useSubscription(eventEngine, () => setPlaying(eventEngine.state === 'playing'));

  const arrangement:ArrangementView = useContext(ArrangementPlayerContext).arrangement;

  const selectionManager = useContext(ServicesContext).selectionManager;
  useSubscription(selectionManager, () => toggleOverlay('selection_controls', selectionManager.selections.size ? 'show' : 'hide'));

  const [editingTitle, setEditingTitle] = useState(false);

  // The click that ends an edit (blur) must not immediately reopen it
  // now that the title itself is the rename control.
  const justFinishedEditingTitle = useRef(false);
  const onEditEnd = useCallback(() => {
    setEditingTitle(false);
    justFinishedEditingTitle.current = true;
    setTimeout(() => justFinishedEditingTitle.current = false, 100);
  }, []);

  const onEditStart = useCallback(() => {
    if (!justFinishedEditingTitle.current)
      setEditingTitle(true);
  }, []);

  return (
    <>
      <ArrangementTitle editMode={editingTitle} onEditStart={onEditStart} onEditEnd={onEditEnd} />
      <div className="arrangement-controls arrangement-controls-top overlay-wrapper">
        {
          playing ? (
            <button className="playback-control push-button" onClick={() => eventEngine.stop()}>
              <img src="images/icons/pause.svg" alt="parar" />
            </button>
          ) : (
            <button className="playback-control push-button" onClick={() => eventEngine.play()}>
              <img src="images/icons/play.svg" alt="tocar" />
            </button>
          )
        }
        <SmallSpacer />
        <TimeControls arrangement={arrangement} />
        <SmallSpacer />
        <div className='other-controls-wrapper'>
          <UndoRedo />
        </div>
        <SmallSpacer />
        <ExpandingSpacer />
        <button
          id="beat-saves-button"
          className="push-button yellow"
          onClick={() => toggleOverlay('beat_saves', 'show')}
          title="Meus beats salvos neste navegador (Ctrl+Shift+S)"
        >
          <span>Meus beats</span>
          <span className="beat-saves-button-icon" aria-hidden="true">💾</span>
        </button>
        <SmallSpacer />
        <ShareButton />
        <SmallSpacer />
        <button
          className="push-button small gray"
          onClick={() => toggleOverlay('shortcuts', 'show')}
          aria-label="Abrir atalhos do teclado"
          title="Atalhos do teclado"
        >?</button>
        <Overlay name="selection_controls">
          <SelectionControls />
        </Overlay>
      </div>
    </>
  );
}
