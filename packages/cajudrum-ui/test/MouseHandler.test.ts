import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SelectionManager } from '../src/prod/SelectionManager.js';

vi.mock('../src/prod/isMobile.js', () => ({isMobile:false}));

describe('mouse handler', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('resets drag selection when the window blurs', async () => {
    const {windowListeners, modeManager, startDrag, moveMouse} = await setup();

    startDrag();
    expect(modeManager.selectByMouseOverMode).toBe(true);

    windowListeners.get('blur')?.();

    expect(modeManager.selectByMouseOverMode).toBe(false);
    moveMouse();
    expect(modeManager.selectByMouseOverMode).toBe(false);
  });

  it('resets drag selection when the document becomes hidden', async () => {
    const {documentListeners, modeManager, startDrag, moveMouse, setVisibilityState} = await setup();

    startDrag();
    expect(modeManager.selectByMouseOverMode).toBe(true);

    setVisibilityState('hidden');
    documentListeners.get('visibilitychange')?.();

    expect(modeManager.selectByMouseOverMode).toBe(false);
    moveMouse();
    expect(modeManager.selectByMouseOverMode).toBe(false);
  });
});

async function setup() {
  const windowListeners = new Map<string, (event:MouseEvent) => void>();
  const documentListeners = new Map<string, () => void>();
  let visibilityState = 'visible';
  class MockHTMLElement {
    closest() {
      return {};
    }
  }

  vi.stubGlobal('HTMLElement', MockHTMLElement);
  vi.stubGlobal('window', {
    addEventListener: (type:string, listener:(event:MouseEvent) => void) => windowListeners.set(type, listener)
  });
  vi.stubGlobal('document', {
    addEventListener: (type:string, listener:() => void) => documentListeners.set(type, listener),
    body: {addEventListener: vi.fn()},
    get visibilityState() {
      return visibilityState;
    }
  });

  const {createMouseHandler} = await import('../src/prod/MouseHandler.js');
  const modeManager = {
    mobileSelectionMode: false,
    selectByMouseOverMode: false
  };
  createMouseHandler(modeManager, {
    selections: new Map(),
    deselectAll: vi.fn()
  } as unknown as SelectionManager);

  const noteElement = new MockHTMLElement();
  const startDrag = () => {
    windowListeners.get('mousedown')?.({target:noteElement, pageX:0, pageY:0} as unknown as MouseEvent);
    moveMouse();
  };
  const moveMouse = () => {
    windowListeners.get('mousemove')?.({target:noteElement, pageX:20, pageY:0, buttons:1} as unknown as MouseEvent);
  };

  return {
    windowListeners,
    documentListeners,
    modeManager,
    startDrag,
    moveMouse,
    setVisibilityState: (state:string) => visibilityState = state
  };
}
