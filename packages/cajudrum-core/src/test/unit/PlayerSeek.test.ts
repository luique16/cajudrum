import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createTimeParams } from '../../prod/TimeParams.js';

const eventEngine = vi.hoisted(() => ({
  time: 0,
  getTime() {
    return this.time;
  },
  seek(time: number) {
    this.time = time;
  },
  subscribe: vi.fn(),
  unsubscribe: vi.fn()
}));

vi.mock('../../../../cajudrum-player/src/prod/EventEngine.js', () => ({
  getEventEngine: () => eventEngine
}));

vi.mock('cajudrum-core', () => ({
  createPublisher: () => ({subscribe: vi.fn(), unsubscribe: vi.fn(), publish: vi.fn()})
}));

import { createTimeCoordinator } from '../../../../cajudrum-player/src/prod/TimeCoordinator.js';

describe('TimeCoordinator seeking', () => {
  beforeEach(() => {
    eventEngine.time = 0;
  });

  it('starts from the selected step and wraps to the arrangement start', () => {
    const timeCoordinator = createTimeCoordinator(createTimeParams('4/4', 120, 2, '1/4', 16));

    timeCoordinator.seek({bar: 2, step: 1});

    expect(timeCoordinator.currentPosition).toBe(2);
    expect(timeCoordinator.convertToLoopIntervals({start: 0, end: 2.5})).toEqual([
      {loopNumber: 0, start: 2, end: 4},
      {loopNumber: 1, start: 0, end: 0.5}
    ]);
    expect(timeCoordinator.convertToAudioTime(0, 1)).toBe(2);
  });

  it('keeps the selected arrangement position across tempo and length changes', () => {
    const timeParams = createTimeParams('4/4', 120, 2, '1/4', 16);
    const timeCoordinator = createTimeCoordinator(timeParams);

    timeCoordinator.seek({bar: 2, step: 1});
    eventEngine.time = 1;
    expect(timeCoordinator.currentPosition).toBe(3);

    timeParams.tempo = 60;
    expect(timeCoordinator.currentPosition).toBe(6);

    timeParams.length = 1;
    expect(timeCoordinator.currentPosition).toBe(2);
  });
});
