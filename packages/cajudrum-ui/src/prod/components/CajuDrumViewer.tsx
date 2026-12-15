import type { CajuDrumPlayer } from 'cajudrum-player/types';
import { ArrangementViewer } from './arrangement/ArrangementViewer.js';
import { Overlay, toggleOverlay } from './Overlay.js';
import { createContext } from 'react';
import { About } from './About.js';
import type { CajuDrumUiServices } from '../CajuDrumUi.js';
import type { CajuDrum } from 'cajudrum-core/types';


export const ServicesContext = createContext<CajuDrumUiServices>(null);
export const CajuDrumContext = createContext<CajuDrum>(null)


export function CajuDrumViewer({cajuDrumPlayer, services}:{cajuDrumPlayer:CajuDrumPlayer, services:CajuDrumUiServices}): JSX.Element {
  return (
    <div id="banana-drum" className="overlay-wrapper">
      <CajuDrumContext.Provider value={cajuDrumPlayer.cajuDrum}>
      <ServicesContext.Provider value={services}>
        <ArrangementViewer arrangementPlayer={cajuDrumPlayer.arrangementPlayer}/>
        <div id="footer">
          <button className="anchor-button" onClick={() => toggleOverlay('about', 'show')}>About</button>
        </div>
        <Overlay name="about">
          <About />
        </Overlay>
      </ServicesContext.Provider>
      </CajuDrumContext.Provider>
    </div>
  );
}
