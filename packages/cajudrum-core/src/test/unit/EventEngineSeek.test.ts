import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const audioClock = vi.hoisted(() => {
  const clock = {time: 0};
  class TestAudioContext {
    state = 'running';
    get currentTime() {
      return clock.time;
    }
    async resume() {}
  }
  Object.defineProperty(globalThis, 'AudioContext', {configurable: true, value: TestAudioContext});
  return clock;
});

vi.mock('cajudrum-core', () => ({
  createPublisher: () => ({subscribe: vi.fn(), unsubscribe: vi.fn(), publish: vi.fn()})
}));

import { getEventEngine } from '../../../../cajudrum-player/src/prod/EventEngine.js';

const eventEngine = getEventEngine();

describe('EventEngine seeking', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    audioClock.time = 0;
    eventEngine.seek(0);
  });

  afterEach(() => {
    if (eventEngine.state === 'playing')
      eventEngine.stop();
    vi.useRealTimers();
  });

  it('keeps the stopped position and resumes from it', async () => {
    eventEngine.seek(1.25);
    await eventEngine.play();

    audioClock.time = 2;
    expect(eventEngine.getTime()).toBeCloseTo(3.25);
    eventEngine.stop();
    audioClock.time = 10;
    expect(eventEngine.getTime()).toBeCloseTo(3.25);

    await eventEngine.play();
    expect(eventEngine.getTime()).toBeCloseTo(3.25);
  });

  it('seeks immediately without stopping playback', async () => {
    await eventEngine.play();
    audioClock.time = 1;

    eventEngine.seek(1.5);

    expect(eventEngine.state).toBe('playing');
    expect(eventEngine.getTime()).toBeCloseTo(1.5);
    audioClock.time = 1.4;
    expect(eventEngine.getTime()).toBeCloseTo(1.9);
  });
});
