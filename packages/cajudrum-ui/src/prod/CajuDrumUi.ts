import type { CajuDrumPlayer } from 'cajudrum-player/types';
import { createRoot } from 'react-dom/client';
import { StrictMode, createElement } from 'react';
import { CajuDrumViewer } from "./components/CajuDrumViewer.js";
import type { AnimationEngine, CajuDrumUi } from './types.js';
import { getAnimationEngine } from './AnimationEngine.js';
import { createKeyboardHandler } from './KeyboardHandler.js';
import { createModeManager, type ModeManager } from './ModeManager.js';
import { createMouseHandler } from './MouseHandler.js';
import { createSelectionManager, type SelectionManager } from './SelectionManager.js';
import { initSessionRecovery } from './session-recovery.js';


export function createCajuDrumUi(cajuDrumPlayer:CajuDrumPlayer, wrapper:HTMLElement): CajuDrumUi {
  const services = initServices(cajuDrumPlayer)

  createRoot(wrapper).render(
    createElement(StrictMode, {},
      createElement(CajuDrumViewer, {cajuDrumPlayer, services})
    )
  );

  return {cajuDrumPlayer, wrapper};
}


export interface CajuDrumUiServices {
  animationEngine: AnimationEngine
  selectionManager: SelectionManager
  modeManager: ModeManager
}


function initServices(cajuDrumPlayer:CajuDrumPlayer): CajuDrumUiServices {

  const animationEngine = getAnimationEngine(cajuDrumPlayer.eventEngine);
  const selectionManager = createSelectionManager();
  const modeManager = createModeManager(selectionManager);

  createKeyboardHandler(cajuDrumPlayer.eventEngine, cajuDrumPlayer.arrangementPlayer, cajuDrumPlayer.cajuDrum, selectionManager, modeManager);
  createMouseHandler(modeManager, selectionManager);
  initSessionRecovery(cajuDrumPlayer.cajuDrum);

  return {animationEngine, selectionManager, modeManager}
}
