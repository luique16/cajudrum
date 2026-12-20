import { createPublisher } from "cajudrum-core";
import type { Subscribable } from "cajudrum-core/types";
import type { SelectionManager } from "./SelectionManager";

export interface ModeManager extends Subscribable {
  mobileSelectionMode: boolean
  selectByMouseOverMode: boolean
}

export function createModeManager(selectionManager:SelectionManager): ModeManager {
  const publisher = createPublisher();
  let mobileSelectionMode = false;
  let selectByMouseOverMode = false;

  const modeManager = {
    get mobileSelectionMode() {
      return mobileSelectionMode;
    },
    set mobileSelectionMode(newValue:boolean) {
      if (newValue !== mobileSelectionMode) {
        mobileSelectionMode = newValue;
        publisher.publish();
      }
    },
    get selectByMouseOverMode() {
      return selectByMouseOverMode;
    },
    set selectByMouseOverMode(newValue:boolean) {
      if (newValue !== selectByMouseOverMode) {
        selectByMouseOverMode = newValue;
        publisher.publish();
      }
    },
    subscribe: publisher.subscribe,
    unsubscribe: publisher.unsubscribe
  };

  selectionManager.subscribe(() => {
    if (!selectionManager.selections.size)
      modeManager.mobileSelectionMode = false;
  });

  return modeManager;
}
