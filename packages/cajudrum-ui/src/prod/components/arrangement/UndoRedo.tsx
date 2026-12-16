import { useContext } from 'react';
import { CajuDrumContext } from '../CajuDrumViewer.js';
import { useStateSubscription } from '../../hooks/useStateSubscription';
import { SmallSpacer } from '../SmallSpacer.js';

export function UndoRedo(): JSX.Element {
  const cajuDrum = useContext(CajuDrumContext);

   const canUndo = useStateSubscription(cajuDrum.topics.canUndo, () => cajuDrum.canUndo);
   const canRedo = useStateSubscription(cajuDrum.topics.canRedo, () => cajuDrum.canRedo);

   return (<div className='undo-redo-wrapper'>
    <button className='push-button medium gray' disabled={!canUndo} onClick={cajuDrum.undo}>
      <img src="images/icons/undo_white.svg" style={{height:'0.78em'}} />
    </button>
    <SmallSpacer />
    <button className='push-button medium gray' disabled={!canRedo}onClick={cajuDrum.redo}>
    <img src="images/icons/redo_white.svg" style={{height:'0.78em'}} />
    </button>
  </div>);
}
