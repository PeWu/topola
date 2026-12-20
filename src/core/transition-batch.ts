import { selectAll } from 'd3-selection';
import {
  ANIMATION_FADE_MS as HIDE_TIME_MS,
  ANIMATION_MOVE_MS as MOVE_TIME_MS,
} from './types.js';

export interface TransitionState {
  moving: boolean;
  fading: boolean;
  hasOpacity: boolean;
}

export interface TransitionBuckets<T extends Element> {
  entering: T[];
  moveOnly: T[];
  fadeOnly: T[];
  moveAndFade: T[];
  exiting: T[];
}

export function createTransitionBuckets<
  T extends Element,
>(): TransitionBuckets<T> {
  return {
    entering: [],
    moveOnly: [],
    fadeOnly: [],
    moveAndFade: [],
    exiting: [],
  };
}

/**
 * Classifies a retained element into one of the transition buckets when
 * `animate` is true, or applies its target attribute immediately otherwise.
 */
export function scheduleRetainedTransition<T extends SVGElement>(options: {
  element: T;
  state: TransitionState;
  animate: boolean;
  attrName: string;
  currentTarget: string;
  nextTarget: string;
  setTarget: (value: string) => void;
  wasExiting?: boolean;
  buckets: TransitionBuckets<T>;
}): void {
  const {
    element,
    state,
    animate,
    attrName,
    currentTarget,
    nextTarget,
    setTarget,
    wasExiting = false,
    buckets,
  } = options;

  if (!animate) {
    if (state.hasOpacity || state.fading) {
      element.style.removeProperty('opacity');
      state.hasOpacity = false;
      state.fading = false;
    }
    if (state.moving || currentTarget !== nextTarget) {
      element.setAttribute(attrName, nextTarget);
      setTarget(nextTarget);
      state.moving = false;
    }
    return;
  }

  const needsMove = state.moving || currentTarget !== nextTarget;
  const needsFade = state.fading || wasExiting;
  if (needsMove || needsFade) {
    if (needsMove) {
      setTarget(nextTarget);
      state.moving = true;
    }
    if (needsFade) {
      state.fading = true;
      state.hasOpacity = true;
    }
    if (needsMove && needsFade) {
      buckets.moveAndFade.push(element);
    } else if (needsMove) {
      buckets.moveOnly.push(element);
    } else {
      buckets.fadeOnly.push(element);
    }
  }
}

/**
 * Runs batched D3 transitions for exiting, moving, fading, and entering
 * elements in step with `ANIMATION_FADE_MS` and `ANIMATION_MOVE_MS`.
 */
export function runTransitionBatch<T extends Element>(options: {
  buckets: TransitionBuckets<T>;
  attrName: string;
  getAttrValue: (el: T) => string;
  onSettled: (el: T) => void;
  onExitCleanup?: (el: T) => void;
  track?: (transition: { end(): Promise<void> }) => void;
}): Promise<void> | undefined {
  const { buckets, attrName, getAttrValue, onSettled, onExitCleanup, track } =
    options;
  const promises: Promise<unknown>[] = [];

  const record = (transition: { end(): Promise<void> }): void => {
    if (track) {
      track(transition);
    } else {
      promises.push(transition.end());
    }
  };

  const markSettled = function (this: T): void {
    onSettled(this);
  };

  if (buckets.exiting.length > 0) {
    const exitT = selectAll<T, unknown>(buckets.exiting)
      .transition()
      .duration(HIDE_TIME_MS)
      .style('opacity', '0');
    if (onExitCleanup) {
      exitT.on('end.cleanup', function () {
        onExitCleanup(this);
      });
    }
    exitT.remove();
    record(exitT);
  }

  if (buckets.moveOnly.length > 0) {
    record(
      selectAll<T, unknown>(buckets.moveOnly)
        .transition()
        .delay(HIDE_TIME_MS)
        .duration(MOVE_TIME_MS)
        .attr(attrName, function () {
          return getAttrValue(this);
        })
        .on('end.settled', markSettled),
    );
  }

  if (buckets.fadeOnly.length > 0) {
    // Elements whose fade was interrupted finish fading in during the move phase.
    record(
      selectAll<T, unknown>(buckets.fadeOnly)
        .transition()
        .delay(HIDE_TIME_MS)
        .duration(MOVE_TIME_MS)
        .style('opacity', '1')
        .on('end.settled', markSettled),
    );
  }

  if (buckets.moveAndFade.length > 0) {
    record(
      selectAll<T, unknown>(buckets.moveAndFade)
        .transition()
        .delay(HIDE_TIME_MS)
        .duration(MOVE_TIME_MS)
        .attr(attrName, function () {
          return getAttrValue(this);
        })
        .style('opacity', '1')
        .on('end.settled', markSettled),
    );
  }

  if (buckets.entering.length > 0) {
    record(
      selectAll<T, unknown>(buckets.entering)
        .transition()
        .delay(HIDE_TIME_MS + MOVE_TIME_MS)
        .duration(HIDE_TIME_MS)
        .style('opacity', '1')
        .on('end.settled', markSettled),
    );
  }

  if (track || promises.length === 0) return undefined;
  return Promise.allSettled(promises).then(() => undefined);
}
