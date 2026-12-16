import type { CajuDrum } from 'cajudrum-core/types';
import { createArrangementPlayer } from "./ArrangementPlayer.js";
import { getEventEngine } from "./EventEngine.js";
import type { CajuDrumPlayer } from './types.js';

export function createCajuDrumPlayer(cajuDrum:CajuDrum): CajuDrumPlayer {
  const eventEngine = getEventEngine();
  const arrangementPlayer = createArrangementPlayer(cajuDrum.arrangement);
  eventEngine.connect(arrangementPlayer);

  return {cajuDrum, eventEngine, arrangementPlayer};
}
