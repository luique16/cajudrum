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

  it('seeks from the selected step without adding markers and wraps to the arrangement start', () => {
    const timeCoordinator = createTimeCoordinator(createTimeParams('4/4', 120, 2, '1/4', 16));

    timeCoordinator.seek({bar: 2, step: 1});

    expect(timeCoordinator.loopMarkers).toEqual({start:null, end:null});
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

  it.each([40, 300])('splits lookahead intervals across one-step and one-beat loops at %i BPM', tempo => {
    for (const loopSteps of [1, 4]) {
      eventEngine.time = 0;
      const timeCoordinator = createTimeCoordinator(createTimeParams('4/4', tempo, 1, '1/4', 16));
      const loopStartIndex = 4;
      timeCoordinator.setLoopMarkers(loopStartIndex, loopStartIndex + loopSteps);
      const loopStart = timeCoordinator.realTimeLength * loopStartIndex / 16;
      const loopLength = timeCoordinator.realTimeLength * loopSteps / 16;
      const stepTimes = Array.from({length:16}, (_, index) => index * timeCoordinator.realTimeLength / 16);
      const observedNotes = new Set<string>();

      for (let intervalIndex = 0; intervalIndex < 8; intervalIndex++) {
        const requestStart = intervalIndex * 0.25;
        const requestEnd = requestStart + 0.25;
        const intervals = timeCoordinator.convertToLoopIntervals({start:requestStart, end:requestEnd});

        intervals.forEach(({loopNumber, start, end}) => {
          expect(start).toBeGreaterThanOrEqual(loopStart);
          expect(end).toBeLessThanOrEqual(loopStart + loopLength + Number.EPSILON);
          expect(end).toBeGreaterThan(start);
          stepTimes.slice(loopStartIndex, loopStartIndex + loopSteps).filter(time => time >= start && time < end)
            .forEach(time => {
              const audioTime = timeCoordinator.convertToAudioTime(time, loopNumber);
              expect(audioTime).toBeGreaterThanOrEqual(requestStart - Number.EPSILON);
              expect(audioTime).toBeLessThan(requestEnd + Number.EPSILON);
              const key = `${loopNumber}:${time}`;
              expect(observedNotes.has(key)).toBe(false);
              observedNotes.add(key);
            });
        });
      }

      expect(observedNotes.size).toBeGreaterThan(1);
    }
  });

  it.each([60, 110, 120, 180])('schedules the cycle-start event once per cycle at %i BPM, with and without markers', tempo => {
    for (const useMarkers of [false, true]) {
      eventEngine.time = 0;
      const timeCoordinator = createTimeCoordinator(createTimeParams('4/4', tempo, 1, '1/4', 16));
      if (useMarkers)
        timeCoordinator.setLoopMarkers(0, 16);

      const loopLength = timeCoordinator.realTimeLength;
      const cycleCount = 100;
      const lookahead = 0.25;
      const loopFrequency = 0.125;
      let timeCovered = 0;
      const scheduledCycles:number[] = [];

      for (let iteration = 0; timeCovered < cycleCount * loopLength + lookahead; iteration++) {
        const requestEnd = (iteration * loopFrequency) + lookahead;
        const interval = {start:timeCovered, end:requestEnd};
        timeCoordinator.convertToLoopIntervals(interval).forEach(({loopNumber, start, end}) => {
          if (start <= 0 && 0 < end) {
            const eventTime = timeCoordinator.convertToAudioTime(0, loopNumber);
            expect(eventTime).toBeGreaterThanOrEqual(interval.start - 1e-10);
            expect(eventTime).toBeLessThan(interval.end + 1e-10);
            if (loopNumber < cycleCount)
              scheduledCycles.push(loopNumber);
          }
        });
        timeCovered = requestEnd;
      }

      expect(scheduledCycles).toEqual(Array.from({length:cycleCount}, (_, cycle) => cycle));
    }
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
