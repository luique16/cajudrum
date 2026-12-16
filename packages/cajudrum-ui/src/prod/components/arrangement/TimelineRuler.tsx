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
  const gridRef = useRef<HTMLDivElement>(null);
  const playheadRef = useRef<HTMLDivElement>(null);
  const pointerId = useRef<number|null>(null);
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
      const stepPosition = progress * timings.length;
      const stepIndex = Math.min(timings.length - 1, Math.floor(stepPosition));
      const stepFraction = stepPosition - stepIndex;
      const step = grid.children[stepIndex] as HTMLElement|undefined;
      const nextStep = grid.children[stepIndex + 1] as HTMLElement|undefined;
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

  const seekAt = (clientX:number) => {
    const grid = gridRef.current;
    if (!grid || !timings.length)
      return;

    const steps = Array.from(grid.children) as HTMLElement[];
    const index = steps.findIndex((step, stepIndex) => {
      if (stepIndex === steps.length - 1)
        return true;
      const rect = step.getBoundingClientRect();
      return clientX < (rect.left + rect.right) / 2;
    });
    arrangementPlayer.seek(timings[index]);
  };

  const onPointerDown = (event:React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !timings.length)
      return;

    event.preventDefault();
    pointerId.current = event.pointerId;
    resumeAfterScrub.current = eventEngine.state === 'playing';
    if (resumeAfterScrub.current)
      eventEngine.stop();
    onInteraction();
    event.currentTarget.setPointerCapture(event.pointerId);
    seekAt(event.clientX);
  };

  const onPointerMove = (event:React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerId === pointerId.current)
      seekAt(event.clientX);
  };

  const finishScrub = (event:React.PointerEvent<HTMLDivElement>, seekFinalPosition:boolean) => {
    if (event.pointerId !== pointerId.current)
      return;

    if (seekFinalPosition)
      seekAt(event.clientX);
    pointerId.current = null;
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
          onPointerCancel={event => finishScrub(event, false)}
          onLostPointerCapture={event => finishScrub(event, false)}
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
