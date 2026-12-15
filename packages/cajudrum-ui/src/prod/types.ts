import type { RealTime, Subscribable } from 'cajudrum-core/types'
import type { CajuDrumPlayer, EventEngineState } from 'cajudrum-player/types'

export interface CajuDrumUi {
  cajuDrumPlayer: CajuDrumPlayer
  wrapper: HTMLElement
}

export interface AnimationEngine extends Subscribable {
  connect(animation:(realTime:RealTime) => void): void
  disconnect(animation:(realTime:RealTime) => void): void
  get state(): EventEngineState
}
