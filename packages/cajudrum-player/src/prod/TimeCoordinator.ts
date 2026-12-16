import type { RealTime, TimeParamsView, Timing } from 'cajudrum-core/types';
import { createPublisher } from 'cajudrum-core';
import { getEventEngine } from './EventEngine.js';
import type { Interval, LoopInterval, TimeCoordinator } from './types.js';


const eventEngine = getEventEngine();


// TimeCoordinator handles all maths that need to be done with TimeParams
// In the EventEngine, time always marches forward (except when paused)
// In music-related objects, times are always between 0 and the length of the section
// A TimeCoordinator adjust times from the EventEngine to make sense to music objects
export function createTimeCoordinator(timeParams:TimeParamsView): TimeCoordinator {
  const publisher = createPublisher();
  let secondsPerBar:RealTime, secondsPerStep:RealTime, realTimeLength:RealTime;
  setInternalParams(); // Sets the variables above
  let loopStartIndex:number|null = null;
  let loopEndIndex:number|null = null;
  let cachedStepCount = timeParams.timings.length;

  // Tempo and length changes incur offset changes
  let cachedTempo = timeParams.tempo;
  let cachedLength = timeParams.length;
  let offset = 0;

  timeParams.subscribe(handleTimeParamsChange);
  return {
    get realTimeLength() {return realTimeLength;},
    get currentPosition() {return getArrangementPosition(eventEngine.getTime());},
    get loopMarkers() {return {start:loopStartIndex, end:loopEndIndex};},
    convertToRealTime, seek, setLoopStart, setLoopEnd, setLoopMarkers, clearLoopMarkers, resetToLoopStart,
    convertToLoopIntervals, convertToAudioTime, convertToLoopProgress,
    subscribe:publisher.subscribe, unsubscribe:publisher.unsubscribe
  };






  // ==================================================================
  //                          Public Functions
  // ==================================================================


  // Converting is currently extremely easy, but will become more complicated with polyrhythms
  function convertToRealTime(timing:Timing): RealTime {
    return (secondsPerBar * (timing.bar - 1)) + (secondsPerStep * (timing.step - 1));
  }

  function seek(timing:Timing) {
    const audioTime = eventEngine.getTime();
    const requestedTime = convertToRealTime(timing);
    const {start, end} = getLoopBounds();
    const targetTime = requestedTime >= start && requestedTime < end ? requestedTime : start;
    eventEngine.seek(audioTime);
    offset = targetTime - audioTime;
  }

  function setLoopStart(index:number|null) {
    let start = clampStartIndex(index);
    const end = loopEndIndex;
    if (start !== null && end !== null && start >= end)
      start = end - 1;
    applyLoopMarkers(start, end);
  }

  function setLoopEnd(index:number|null) {
    let end = clampEndIndex(index);
    let start = loopStartIndex;
    if (start !== null && end !== null && end <= start)
      end = start + 1;
    if (end !== null && start !== null && end > getStepCount())
      start = getStepCount() - 1;
    applyLoopMarkers(start, end);
  }

  function setLoopMarkers(startIndex:number|null, endIndex:number|null) {
    let start = clampStartIndex(startIndex);
    let end = clampEndIndex(endIndex);
    if (start !== null && end !== null && end <= start)
      end = Math.min(getStepCount(), start + 1);
    if (start !== null && end !== null && start >= end)
      start = end - 1;
    applyLoopMarkers(start, end);
  }

  function clearLoopMarkers() {
    applyLoopMarkers(null, null);
  }

  function resetToLoopStart() {
    offset = getLoopBounds().start - eventEngine.getTime();
    publisher.publish();
  }

  // Takes an interval whose times may be beyond the end of the loop
  // And returns intervals with times within the loop
  function convertToLoopIntervals({start, end}:Interval):LoopInterval[] {
    const offsetStart = start + offset;
    const offsetEnd = end + offset;
    const {start:loopStart, end:loopEnd, length:loopLength} = getLoopBounds();
    const intervals:LoopInterval[] = [];
    if (!(loopLength > 0) || !Number.isFinite(offsetStart) || !Number.isFinite(offsetEnd))
      return intervals;

    let cursor = offsetStart;

    while (cursor < offsetEnd) {
      const {loopNumber, loopPosition} = getLoopPosition(cursor, loopStart, loopLength);
      const intervalStart = loopStart + loopPosition;
      const timeToLoopEnd = loopEnd - intervalStart;
      const timeToIntervalEnd = offsetEnd - cursor;
      const reachesLoopEnd = timeToLoopEnd <= timeToIntervalEnd;
      const segmentLength = Math.min(timeToIntervalEnd, timeToLoopEnd);
      const nextCursor = reachesLoopEnd
        ? loopStart + ((loopNumber + 1) * loopLength)
        : cursor + segmentLength;
      if (!(segmentLength > 0) || !(nextCursor > cursor)) {
        const nextLoopStart = loopStart + ((loopNumber + 1) * loopLength);
        if (!(nextLoopStart > cursor))
          return intervals;
        cursor = Math.min(offsetEnd, nextLoopStart);
        continue;
      }

      intervals.push({
        loopNumber,
        start:intervalStart,
        end:intervalStart + segmentLength
      });
      cursor = nextCursor;
    }

    return intervals;
  }

  // Take a time relative to the start of a particular loop
  // And return a time relative to time zero
  function convertToAudioTime(realTime:number, loopNumber:number) {
    return realTime + (loopNumber * getLoopBounds().length) - offset;
  }


  function convertToLoopProgress(realTime:number): RealTime {
    return getArrangementPosition(realTime) / realTimeLength;
  }






  // ==================================================================
  //                          Private Functions
  // ==================================================================


  function setInternalParams() {
    ({secondsPerBar, secondsPerStep} = calcNoteTimes(timeParams));
    realTimeLength = convertToRealTime({bar:timeParams.length + 1, step:1});
  }


  // We must only ever have one timeParam change at a time
  function handleTimeParamsChange() {
    const oldStepCount = cachedStepCount;
    if (timeParams.tempo !== cachedTempo)
      handleTempoChange(); // MUST call setInternalParams
    else if (timeParams.length !== cachedLength)
      handleLengthChange(); // MUST call setInternalParams
    else
      setInternalParams();
    const markersChanged = normalizeLoopMarkers();
    if (markersChanged || oldStepCount !== getStepCount())
      rescheduleAtCurrentPosition();
    publisher.publish();
  }


  // A tempo change shrinks or stretches the whole piece across real time
  // The audio-time does not change, so we are jumped to a different point in the music
  // We use offset to move back to the correct point in the music
  function handleTempoChange() {
    setInternalParams();
    const oldTempo = cachedTempo;
    const newTempo = timeParams.tempo;
    const audioTime = eventEngine.getTime();
    const oldOffsetTime = audioTime + offset;
    const newOffsetTime = oldOffsetTime * (oldTempo / newTempo);
    offset = newOffsetTime - audioTime;
    cachedTempo = newTempo;
  }


  // A length change means that audio time no longer lines up with the same loop, or bar within the loop
  // We use offset to move back to the correct loop and bar within it
  function handleLengthChange() {
    const oldRealTimeLength = realTimeLength;
    const audioTime = eventEngine.getTime();
    const hadMarkers = loopStartIndex !== null || loopEndIndex !== null;
    const oldPosition = getArrangementPosition(audioTime);
    const oldVirtualTime = audioTime + offset;
    const oldLoopBounds = getLoopBounds();
    setInternalParams();

    normalizeLoopMarkers();
    let newOffsetTime:number;
    if (!hadMarkers) {
      const oldOffsetTime = audioTime + offset;
      const oldTimeWithinLoop = oldOffsetTime % oldRealTimeLength;
      const targetTimeWithinLoop = oldTimeWithinLoop % realTimeLength;
      let loopsFinished = Math.floor(oldOffsetTime / oldRealTimeLength);
      if (targetTimeWithinLoop < oldTimeWithinLoop)
        loopsFinished++;
      newOffsetTime = (loopsFinished * realTimeLength) + targetTimeWithinLoop;
    } else {
      const {start, end, length} = getLoopBounds();
      const targetPosition = oldPosition >= start && oldPosition < end ? oldPosition : start;
      const loopNumber = Math.floor((oldVirtualTime - oldLoopBounds.start) / oldLoopBounds.length);
      newOffsetTime = targetPosition + (loopNumber * length);
      if (newOffsetTime < oldVirtualTime)
        newOffsetTime += length;
    }
    offset = newOffsetTime - audioTime;

    cachedLength = timeParams.length; // Everything actually worked fine without this line, which suggests there's an optimisation we could make
  }

  function applyLoopMarkers(start:number|null, end:number|null) {
    if (start === loopStartIndex && end === loopEndIndex)
      return;

    const currentPosition = getArrangementPosition(eventEngine.getTime());
    loopStartIndex = start;
    loopEndIndex = end;
    const {start:loopStart, end:loopEnd} = getLoopBounds();
    const targetPosition = currentPosition >= loopStart && currentPosition < loopEnd
      ? currentPosition
      : loopStart;
    const audioTime = eventEngine.getTime();
    eventEngine.seek(audioTime);
    offset = targetPosition - audioTime;
    publisher.publish();
  }

  function normalizeLoopMarkers(): boolean {
    const stepCount = getStepCount();
    let start = loopStartIndex;
    let end = loopEndIndex;
    if (start !== null)
      start = Math.max(0, Math.min(stepCount - 1, start));
    if (end !== null)
      end = Math.max(1, Math.min(stepCount, end));
    if (start !== null && end !== null && start >= end) {
      if (start < stepCount - 1)
        end = start + 1;
      else
        start = stepCount - 1;
    }
    cachedStepCount = stepCount;
    const changed = start !== loopStartIndex || end !== loopEndIndex;
    loopStartIndex = start;
    loopEndIndex = end;
    return changed;
  }

  function rescheduleAtCurrentPosition() {
    const audioTime = eventEngine.getTime();
    const currentPosition = getArrangementPosition(audioTime);
    const {start, end} = getLoopBounds();
    const targetPosition = currentPosition >= start && currentPosition < end ? currentPosition : start;
    eventEngine.seek(audioTime);
    offset = targetPosition - audioTime;
  }

  function clampStartIndex(index:number|null): number|null {
    if (index === null)
      return null;
    return Math.max(0, Math.min(getStepCount() - 1, Math.floor(index)));
  }

  function clampEndIndex(index:number|null): number|null {
    if (index === null)
      return null;
    return Math.max(1, Math.min(getStepCount(), Math.floor(index)));
  }

  function getStepCount(): number {
    return timeParams.timings.length;
  }

  function getLoopBounds() {
    const stepDuration = realTimeLength / getStepCount();
    const start = loopStartIndex === null ? 0 : loopStartIndex * stepDuration;
    const end = loopEndIndex === null ? realTimeLength : loopEndIndex * stepDuration;
    return {start, end, length:end - start};
  }

  function getArrangementPosition(realTime:number): RealTime {
    const {start, length} = getLoopBounds();
    return start + getLoopPosition(realTime + offset, start, length).loopPosition;
  }


}





// ==================================================================
//                       Private Static Functions
// ==================================================================


function calcNoteTimes({timeSignature, tempo, pulse, stepResolution}:TimeParamsView) {
  const [beatsPerBar, beatUnit] = timeSignature.split('/').map(str => Number(str));
  const [pulseFrequency, pulseResolution] = pulse.split('/').map(str => Number(str));

  // Lay some ground work...
  const stepsPerBeat = stepResolution / beatUnit;
  const stepsPerBar = stepsPerBeat * beatsPerBar;
  const stepsPerPulse = stepResolution * pulseFrequency / pulseResolution;
  const secondsPerPulse = 60 / tempo;

  // And produce our actually useful values
  const secondsPerStep = secondsPerPulse / stepsPerPulse;
  const secondsPerBar = secondsPerStep * stepsPerBar;

  return {secondsPerBar, secondsPerStep};
}

function getLoopPosition(time:number, loopStart:number, loopLength:number): {loopNumber:number, loopPosition:number} {
  const nearestLoopNumber = Math.round((time - loopStart) / loopLength);
  const nearestBoundary = loopStart + (nearestLoopNumber * loopLength);
  const tolerance = Number.EPSILON * Math.max(1, Math.abs(time), Math.abs(nearestBoundary), Math.abs(loopLength)) * 4;

  if (Math.abs(time - nearestBoundary) <= tolerance) {
    if (time < nearestBoundary) {
      const loopNumber = nearestLoopNumber - 1;
      return {
        loopNumber,
        loopPosition:time - (loopStart + (loopNumber * loopLength))
      };
    }

    return {loopNumber:nearestLoopNumber, loopPosition:time - nearestBoundary};
  }

  const loopNumber = Math.floor((time - loopStart) / loopLength);
  return {
    loopNumber,
    loopPosition:time - (loopStart + (loopNumber * loopLength))
  };
}
