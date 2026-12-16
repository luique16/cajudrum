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

  it('loops between independent start and exclusive end markers across multiple wraps', () => {
    const timeCoordinator = createTimeCoordinator(createTimeParams('4/4', 120, 2, '1/4', 16));

    timeCoordinator.setLoopMarkers(4, 8);

    expect(timeCoordinator.loopMarkers).toEqual({start:4, end:8});
    expect(timeCoordinator.currentPosition).toBe(0.5);
    expect(timeCoordinator.convertToLoopIntervals({start:0, end:1.25})).toEqual([
      {loopNumber:0, start:0.5, end:1},
      {loopNumber:1, start:0.5, end:1},
      {loopNumber:2, start:0.5, end:0.75}
    ]);
    expect(timeCoordinator.convertToAudioTime(0.5, 0)).toBe(0);
    expect(timeCoordinator.convertToAudioTime(0.5, 1)).toBe(0.5);
  });

  it('uses the arrangement boundary when only one marker is set', () => {
    const withStart = createTimeCoordinator(createTimeParams('4/4', 120, 2, '1/4', 16));
    withStart.setLoopStart(4);
    expect(withStart.convertToLoopIntervals({start:0, end:4})).toEqual([
      {loopNumber:0, start:0.5, end:4},
      {loopNumber:1, start:0.5, end:1}
    ]);

    eventEngine.time = 0;
    const withEnd = createTimeCoordinator(createTimeParams('4/4', 120, 2, '1/4', 16));
    withEnd.setLoopEnd(8);
    expect(withEnd.convertToLoopIntervals({start:0, end:1.25})).toEqual([
      {loopNumber:0, start:0, end:1},
      {loopNumber:1, start:0, end:0.25}
    ]);
  });

  it('keeps at least one step between markers and clamps them after shortening', () => {
    const timeParams = createTimeParams('4/4', 120, 2, '1/4', 16);
    const timeCoordinator = createTimeCoordinator(timeParams);

    timeCoordinator.setLoopMarkers(20, 20);
    expect(timeCoordinator.loopMarkers).toEqual({start:20, end:21});

    timeParams.length = 1;
    expect(timeCoordinator.loopMarkers).toEqual({start:15, end:16});
  });

  it('clamps seeks to the marked range and resets stopped playback to its start', () => {
    const timeCoordinator = createTimeCoordinator(createTimeParams('4/4', 120, 2, '1/4', 16));
    timeCoordinator.setLoopMarkers(4, 8);

    timeCoordinator.seek({bar:1, step:1});
    expect(timeCoordinator.currentPosition).toBe(0.5);

    eventEngine.time = 3;
    timeCoordinator.resetToLoopStart();
    expect(timeCoordinator.currentPosition).toBe(0.5);
    eventEngine.time = 3.1;
    expect(timeCoordinator.currentPosition).toBeCloseTo(0.6);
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
