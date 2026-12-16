import type { ArrangementPlayer } from 'cajudrum-player/types';
import { getEventEngine } from 'cajudrum-player';
import { useEffect, useRef } from 'react';
import { useStateSubscription } from '../../hooks/useStateSubscription.js';
import type { AnimationEngine } from '../../types.js';


const eventEngine = getEventEngine();


export function TimelineRuler({
  arrangementPlayer,
  animationEngine,
  wrapperRef,
  trackCount,
  onInteraction
}:{
  arrangementPlayer:ArrangementPlayer
  animationEngine:AnimationEngine
  wrapperRef:React.MutableRefObject<HTMLDivElement>
  trackCount:number
  onInteraction:() => void
}): JSX.Element {
  const {timeParams} = arrangementPlayer.arrangement;
  const timings = useStateSubscription(timeParams, params => params.timings.map(timing => timing));
  const loopMarkers = useStateSubscription(
    arrangementPlayer.loopMarkersPublisher,
    () => arrangementPlayer.loopMarkers
  );
  const gridRef = useRef<HTMLDivElement>(null);
  const playheadRef = useRef<HTMLDivElement>(null);
  const gestureRef = useRef<{
    pointerId:number
    mode:'seek'|'end'|'both'|'start-handle'|'end-handle'|'pending-touch'
    startIndex:number
    moved:boolean
    startX:number
    longPressTimer:number|null
  }|null>(null);
  const resumeAfterScrub = useRef(false);

  useEffect(() => {
    const updatePlayhead = (realTime = eventEngine.getTime()) => {
      const grid = gridRef.current;
      const wrapper = wrapperRef.current;
      const playhead = playheadRef.current;
      const body = wrapper?.closest('.arrangement-viewer-body') as HTMLElement|null;
      if (!grid || !wrapper || !playhead || !body)
        return;

      const progress = arrangementPlayer.convertToLoopProgress(realTime);
      const gridRect = grid.getBoundingClientRect();
      const gridStart = grid.firstElementChild?.getBoundingClientRect().left ?? gridRect.left;
      const wrapperRect = wrapper.getBoundingClientRect();
      const bodyRect = body.getBoundingClientRect();
      const steps = grid.querySelectorAll('.timeline-step');
      const stepPosition = progress * timings.length;
      const stepIndex = Math.min(timings.length - 1, Math.floor(stepPosition));
      const stepFraction = stepPosition - stepIndex;
      const step = steps[stepIndex] as HTMLElement|undefined;
      const nextStep = steps[stepIndex + 1] as HTMLElement|undefined;
      const stepRect = step?.getBoundingClientRect();
      const nextStepLeft = nextStep?.getBoundingClientRect().left ?? stepRect?.right ?? gridStart;
      const playheadPosition = stepRect
        ? stepRect.left + stepFraction * (nextStepLeft - stepRect.left)
        : gridStart;
      playhead.style.left = `${playheadPosition - bodyRect.left}px`;
      playhead.style.top = `${wrapperRect.top - bodyRect.top}px`;
      grid.setAttribute('aria-valuenow', String(Math.min(timings.length - 1, Math.round(progress * timings.length))));
    };
    const handleScroll = () => updatePlayhead();

    animationEngine.connect(updatePlayhead);
    arrangementPlayer.currentPositionPublisher.subscribe(updatePlayhead);
    const resizeObserver = new ResizeObserver(() => updatePlayhead());
    if (gridRef.current)
      resizeObserver.observe(gridRef.current);
    if (wrapperRef.current)
      resizeObserver.observe(wrapperRef.current);
    wrapperRef.current?.addEventListener('scroll', handleScroll);
    updatePlayhead();

    return () => {
      animationEngine.disconnect(updatePlayhead);
      arrangementPlayer.currentPositionPublisher.unsubscribe(updatePlayhead);
      wrapperRef.current?.removeEventListener('scroll', handleScroll);
      resizeObserver.disconnect();
    };
  }, [arrangementPlayer, animationEngine, timings, wrapperRef]);

  const indexAt = (clientX:number) => {
    const grid = gridRef.current;
    if (!grid || !timings.length)
      return 0;

    const steps = Array.from(grid.querySelectorAll('.timeline-step')) as HTMLElement[];
    const foundIndex = steps.findIndex(step => {
      const rect = step.getBoundingClientRect();
      return clientX < rect.right;
    });
    return foundIndex === -1 ? steps.length : foundIndex;
  };
  const endIndexAfter = (index:number) => Math.min(timings.length, index + 1);

  const onPointerDown = (event:React.PointerEvent<HTMLDivElement>) => {
    if ((event.button !== 0 && event.button !== 2) || !timings.length)
      return;

    event.preventDefault();
    const rawIndex = Math.min(timings.length, indexAt(event.clientX));
    const index = Math.min(timings.length - 1, rawIndex);
    const marker = (event.target as HTMLElement).closest<HTMLElement>('[data-marker]');
    const isEndGesture = event.button === 2 || event.shiftKey;
    const mode = marker
      ? marker.dataset.marker === 'start' ? 'start-handle' : 'end-handle'
      : isEndGesture ? 'end' : event.pointerType === 'touch' ? 'pending-touch' : 'seek';
    const gesture = {
      pointerId:event.pointerId,
      mode,
      startIndex:index,
      moved:false,
      startX:event.clientX,
      longPressTimer:null as number|null
    };
    gestureRef.current = gesture;
    resumeAfterScrub.current = !marker && !isEndGesture && eventEngine.state === 'playing';
    if (resumeAfterScrub.current)
      eventEngine.stop();
    onInteraction();
    event.currentTarget.setPointerCapture(event.pointerId);

    if (mode === 'end') {
      arrangementPlayer.setLoopEnd(endIndexAfter(rawIndex));
    } else if (mode === 'pending-touch') {
      gesture.longPressTimer = window.setTimeout(() => {
        if (gestureRef.current !== gesture || gesture.moved)
          return;
        gesture.mode = 'end';
        arrangementPlayer.setLoopEnd(endIndexAfter(index));
      }, 500);
    }
  };

  const onPointerMove = (event:React.PointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || event.pointerId !== gesture.pointerId)
      return;

    const rawIndex = Math.min(timings.length, indexAt(event.clientX));
    const index = Math.min(timings.length - 1, rawIndex);
    let touchDrag = false;
    if (!gesture.moved && Math.abs(event.clientX - gesture.startX) > 4) {
      gesture.moved = true;
      if (gesture.longPressTimer !== null) {
        window.clearTimeout(gesture.longPressTimer);
        gesture.longPressTimer = null;
      }
      if (gesture.mode === 'pending-touch') {
        gesture.mode = 'both';
        touchDrag = true;
      }
    }

    if (!gesture.moved)
      return;
    if (gesture.mode === 'seek') {
      gesture.mode = 'both';
      arrangementPlayer.setLoopMarkers(gesture.startIndex, Math.max(gesture.startIndex + 1, endIndexAfter(rawIndex)));
      arrangementPlayer.seek(timings[gesture.startIndex]);
    } else if (gesture.mode === 'both') {
      arrangementPlayer.setLoopMarkers(gesture.startIndex, Math.max(gesture.startIndex + 1, endIndexAfter(rawIndex)));
      if (touchDrag)
        arrangementPlayer.seek(timings[gesture.startIndex]);
    } else if (gesture.mode === 'end') {
      arrangementPlayer.setLoopEnd(endIndexAfter(rawIndex));
    } else if (gesture.mode === 'end-handle') {
      arrangementPlayer.setLoopEnd(rawIndex);
    } else if (gesture.mode === 'start-handle') {
      arrangementPlayer.setLoopStart(index);
    }
  };

  const finishScrub = (event:React.PointerEvent<HTMLDivElement>, commitFinalPosition = false) => {
    const gesture = gestureRef.current;
    if (!gesture || event.pointerId !== gesture.pointerId)
      return;

    if (commitFinalPosition && !gesture.moved && Math.abs(event.clientX - gesture.startX) > 4) {
      gesture.moved = true;
      if (gesture.mode === 'seek' || gesture.mode === 'pending-touch') {
        gesture.mode = 'both';
        arrangementPlayer.setLoopMarkers(gesture.startIndex, Math.max(gesture.startIndex + 1, indexAt(event.clientX)));
        arrangementPlayer.seek(timings[gesture.startIndex]);
      }
    } else if (commitFinalPosition && gesture.moved) {
      const rawIndex = Math.min(timings.length, indexAt(event.clientX));
      if (gesture.mode === 'both')
        arrangementPlayer.setLoopMarkers(gesture.startIndex, Math.max(gesture.startIndex + 1, endIndexAfter(rawIndex)));
      else if (gesture.mode === 'end')
        arrangementPlayer.setLoopEnd(endIndexAfter(rawIndex));
      else if (gesture.mode === 'end-handle')
        arrangementPlayer.setLoopEnd(rawIndex);
      else if (gesture.mode === 'start-handle')
        arrangementPlayer.setLoopStart(Math.min(timings.length - 1, rawIndex));
    }

    if (gesture.longPressTimer !== null)
      window.clearTimeout(gesture.longPressTimer);
    if (!gesture.moved && (gesture.mode === 'seek' || gesture.mode === 'pending-touch')) {
      arrangementPlayer.seek(timings[gesture.startIndex]);
    } else if (!gesture.moved && gesture.mode === 'start-handle') {
      arrangementPlayer.setLoopStart(null);
    } else if (!gesture.moved && gesture.mode === 'end-handle') {
      arrangementPlayer.setLoopEnd(null);
    }

    gestureRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    if (resumeAfterScrub.current) {
      resumeAfterScrub.current = false;
      void eventEngine.play();
    }
  };

  const progress = arrangementPlayer.convertToLoopProgress(eventEngine.getTime());

  return (
    <>
      <div className="timeline-ruler">
        <div className="timeline-ruler-meta" />
        <div
          className="timeline-step-grid"
          ref={gridRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={event => finishScrub(event, true)}
          onPointerCancel={event => finishScrub(event)}
          onLostPointerCapture={event => finishScrub(event)}
          onContextMenu={event => event.preventDefault()}
          role="slider"
          aria-label="Posição na linha do tempo"
          aria-valuemin={0}
          aria-valuemax={timings.length - 1}
          aria-valuenow={Math.min(timings.length - 1, Math.round(progress * timings.length))}
        >
          {timings.map(({bar, step}) => (
            <div className={`timeline-step note-width ${step === 1 ? 'start-of-bar' : ''}`} key={`${bar}.${step}`}>
              {step === 1 ? bar : ''}
            </div>
          ))}
          {(loopMarkers.start !== null || loopMarkers.end !== null) && (
            <div
              className="timeline-loop-region"
              style={{
                left:`${((loopMarkers.start ?? 0) / timings.length) * 100}%`,
                width:`${(((loopMarkers.end ?? timings.length) - (loopMarkers.start ?? 0)) / timings.length) * 100}%`
              }}
              aria-hidden="true"
            />
          )}
          {loopMarkers.start !== null && (
            <div
              className="timeline-marker timeline-marker-start"
              data-marker="start"
              role="button"
              aria-label="Marcador de início; arraste para ajustar ou clique para remover"
              style={{left:`${(loopMarkers.start / timings.length) * 100}%`}}
            />
          )}
          {loopMarkers.end !== null && (
            <div
              className="timeline-marker timeline-marker-end"
              data-marker="end"
              role="button"
              aria-label="Marcador de fim; arraste para ajustar ou clique para remover"
              style={{left:`${(loopMarkers.end / timings.length) * 100}%`}}
            />
          )}
        </div>
      </div>
      <div
        className="timeline-playhead"
        ref={playheadRef}
        style={{height: `calc(24pt + ${timeParams.length > 1 ? '20pt' : '0pt'} + var(--note-height) * ${trackCount})`}}
        aria-hidden="true"
      />
    </>
  );
}
