import type { ArrangementView } from 'cajudrum-core/types';
import { useContext } from 'react';
import { ArrangementPlayerContext } from './ArrangementViewer.js';
import { Overlay, toggleOverlay } from '../Overlay.js';
import { ExpandingSpacer } from '../ExpandingSpacer.js';
import { SmallSpacer } from '../SmallSpacer.js';
import { useEditCommand } from '../../hooks/useEditCommand.js';



export function ArrangementControlsBottom(): JSX.Element {
  const arrangement:ArrangementView = useContext(ArrangementPlayerContext).arrangement;
  const edit = useEditCommand();

  return (
    <div className="arrangement-controls arrangement-controls-bottom overlay-wrapper">
      <button
        className="push-button"
        onClick={() => toggleOverlay('instrument_browser', 'show')}
      >Adicionar instrumento</button>

      <SmallSpacer />
      <ExpandingSpacer />

      <button
        className="push-button"
        onClick={() => toggleOverlay('clear_tracks', 'show')}
      >Limpar todos os sons</button>

      <Overlay name="clear_tracks">
        <div style={{
          display: 'flex',
          height: '100%',
          width: '100%',
          boxSizing: 'border-box'
        }}>
          <ExpandingSpacer />
          <button
            className="push-button"
            onClick={() => (edit({arrangement, command:'clear all tracks'}), toggleOverlay('clear_tracks', 'hide'))}
          >Limpar os sons mesmo</button>
          <SmallSpacer />
          <button
            className="push-button"
            onClick={() => toggleOverlay('clear_tracks', 'hide')}
          >Não, voltar</button>
        </div>
      </Overlay>

    </div>
  );
}
