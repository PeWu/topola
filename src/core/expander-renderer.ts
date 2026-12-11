import { selectAll } from 'd3-selection';
import { interrupt } from 'd3-transition';
import { getAlongSign, isHorizontalDirection } from './axes.js';
import {
  ANIMATION_FADE_MS as HIDE_TIME_MS,
  ANIMATION_MOVE_MS as MOVE_TIME_MS,
  SLOTS,
} from './types.js';
import type {
  Direction,
  ExpanderClickInfo,
  ExpanderKey,
  ExpanderLabelInfo,
  ExpanderState,
  LayoutNode,
  Point,
  Slot,
} from './types.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const EXPANDER_SIZE = 12;

type ExpanderClickHandler = (info: ExpanderClickInfo) => void;

interface ExpanderEntry {
  key: ExpanderKey;
  nodeId: string;
  slot: Slot;
  group: SVGGElement;
  vLine: SVGLineElement;
  state: ExpanderState;
  transform: string;
  keyboard: boolean;
  label: string;
  exiting: boolean;
  moving: boolean;
  fading: boolean;
  hasOpacity: boolean;
}

interface ExpanderContainerState {
  onClick: ExpanderClickHandler | undefined;
  keyboard: boolean;
  entries: Map<ExpanderKey, ExpanderEntry>;
  elementToEntry: WeakMap<Element, ExpanderEntry>;
}

/**
 * Per-container state for expanders: delegated click/keydown handlers look up
 * the latest callback and tracked entries here instead of attaching listeners
 * to every expander element.
 */
const containerStates = new WeakMap<Element, ExpanderContainerState>();

function getOrCreateContainerState(
  container: SVGGElement,
): ExpanderContainerState {
  let state = containerStates.get(container);
  if (state) return state;

  const entries = new Map<ExpanderKey, ExpanderEntry>();
  const elementToEntry = new WeakMap<Element, ExpanderEntry>();
  state = {
    onClick: undefined,
    keyboard: false,
    entries,
    elementToEntry,
  };
  containerStates.set(container, state);

  const capturedState = state;
  container.addEventListener('click', (event: MouseEvent) => {
    let cur = event.target instanceof Element ? event.target : null;
    while (cur && cur !== container) {
      const entry = capturedState.elementToEntry.get(cur);
      if (entry) {
        if (
          entry.exiting ||
          entry.group.hasAttribute('data-exiting') ||
          capturedState.entries.get(entry.key) !== entry
        ) {
          return;
        }
        event.stopPropagation();
        capturedState.onClick?.({
          nodeId: entry.nodeId,
          slot: entry.slot,
          event,
        });
        return;
      }
      cur = cur.parentElement;
    }
  });

  container.addEventListener('keydown', (event: KeyboardEvent) => {
    if (!capturedState.keyboard) return;
    const targetEl = event.target instanceof Element ? event.target : null;
    if (!targetEl) return;
    const entry = capturedState.elementToEntry.get(targetEl);
    if (
      !entry ||
      entry.exiting ||
      entry.group.hasAttribute('data-exiting') ||
      capturedState.entries.get(entry.key) !== entry
    ) {
      return;
    }
    if (isActivationKey(event)) {
      // Space would scroll the page.
      event.preventDefault();
      clickFromKeyboard(targetEl, event);
    }
  });

  return state;
}

/** Interrupts active transitions on all expanders tracked for `container`. */
export function interruptExpanders(container: SVGGElement): void {
  const state = containerStates.get(container);
  if (!state) return;
  for (const entry of state.entries.values()) {
    if (entry.moving || entry.fading || entry.exiting) {
      interrupt(entry.group);
    }
  }
}

/** Whether the key press is one that presses a button: Enter or Space. */
export function isActivationKey(event: KeyboardEvent): boolean {
  return (
    !event.defaultPrevented &&
    !event.repeat &&
    (event.key === 'Enter' || event.key === ' ')
  );
}

/**
 * Sends the element the click that a key press stands for, with the
 * modifier keys of the press, so that click callbacks get a `MouseEvent`.
 */
export function clickFromKeyboard(
  element: Element,
  event: KeyboardEvent,
): void {
  const Click = element.ownerDocument.defaultView?.MouseEvent ?? MouseEvent;
  element.dispatchEvent(
    new Click('click', {
      bubbles: true,
      cancelable: true,
      shiftKey: event.shiftKey,
      ctrlKey: event.ctrlKey,
      altKey: event.altKey,
      metaKey: event.metaKey,
    }),
  );
}

export interface ExpanderDescriptor {
  key: ExpanderKey;
  nodeId: string;
  slot: Slot;
  state: ExpanderState;
  node: LayoutNode;
  x: number;
  y: number;
}

/**
 * Returns the top left corner of the expander of a slot. The expander touches
 * the anchor (`expanderAnchor`, relative to `nodeOrigin`) with the middle of
 * one side and points away from the node: towards the descendants for
 * `children`, towards the ancestors for the parent slots.
 */
export function computeExpanderPosition(
  nodeOrigin: Point,
  expanderAnchor: Point,
  slot: Slot,
  direction: Direction,
): Point {
  const ax = nodeOrigin.x + expanderAnchor.x;
  const ay = nodeOrigin.y + expanderAnchor.y;
  const alongSign = getAlongSign(direction);
  const outwardSign = slot === 'children' ? alongSign : -alongSign;

  if (isHorizontalDirection(direction)) {
    const x = outwardSign === 1 ? ax : ax - EXPANDER_SIZE;
    const y = ay - EXPANDER_SIZE / 2;
    return { x, y };
  }

  const x = ax - EXPANDER_SIZE / 2;
  const y = outwardSign === 1 ? ay : ay - EXPANDER_SIZE;
  return { x, y };
}

/**
 * Lists the expanders of the nodes: for every slot that has one, its state and
 * the position of its top left corner.
 */
export function collectExpanders(
  nodes: readonly LayoutNode[],
  direction: Direction,
): ExpanderDescriptor[] {
  const list: ExpanderDescriptor[] = [];
  for (const node of nodes) {
    for (const slot of SLOTS) {
      const state = node.expanders[slot];
      if (!state) continue;
      const pos = computeExpanderPosition(
        { x: node.x, y: node.y },
        node.expanderAnchors[slot],
        slot,
        direction,
      );
      list.push({
        key: `${node.id}:${slot}`,
        nodeId: node.id,
        slot,
        state,
        node,
        x: pos.x,
        y: pos.y,
      });
    }
  }
  return list;
}

/**
 * Draws the expanders of the nodes into the container and keeps those that are
 * there from the call before. Without `enabled` it removes them all.
 *
 * Returns a promise for the end of the animation, or nothing if nothing is
 * animated.
 */
export function renderExpanders(options: {
  container: SVGGElement;
  nodes: readonly LayoutNode[];
  direction: Direction;
  enabled: boolean;
  animate: boolean;
  onExpanderClick?: ((info: ExpanderClickInfo) => void) | undefined;
  /**
   * Makes the expanders tab stops with the role of a button that Enter and
   * Space press, see `ChartConfig.keyboard`. Default: no.
   */
  keyboard?: boolean | undefined;
  /** The accessible name of an expander, see `ChartConfig.expanderLabel`. */
  label?: ((info: ExpanderLabelInfo) => string) | undefined;
}): Promise<void> | undefined {
  const { container, nodes, direction, enabled, animate, onExpanderClick } =
    options;
  const keyboard = Boolean(options.keyboard);
  const doc = container.ownerDocument;
  const cState = getOrCreateContainerState(container);
  cState.onClick = onExpanderClick;
  cState.keyboard = keyboard;

  const { entries, elementToEntry } = cState;
  for (const entry of entries.values()) {
    if (entry.moving || entry.fading || entry.exiting) {
      interrupt(entry.group);
    }
  }

  if (!enabled) {
    entries.clear();
    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }
    return undefined;
  }

  const descriptors = collectExpanders(nodes, direction);
  const nextKeys = new Set<ExpanderKey>();
  let enterFrag: DocumentFragment | null = null;

  const enteringEls: SVGGElement[] = [];
  const moveOnlyEls: SVGGElement[] = [];
  const fadeOnlyEls: SVGGElement[] = [];
  const moveAndFadeEls: SVGGElement[] = [];

  for (let i = 0; i < descriptors.length; i++) {
    const d = descriptors[i]!;
    nextKeys.add(d.key);
    const targetTransform = `translate(${d.x}, ${d.y})`;

    let entry = entries.get(d.key);
    if (entry && entry.group.parentNode !== container) {
      entries.delete(d.key);
      entry = undefined;
    }

    const isEnter = !entry;
    let wasExiting = false;

    if (!entry) {
      const g = doc.createElementNS(SVG_NS, 'g');
      g.setAttribute('class', 'expander');
      g.setAttribute('data-expander-key', d.key);
      g.setAttribute('data-node-id', d.nodeId);
      g.setAttribute('data-slot', d.slot);
      g.setAttribute('transform', targetTransform);
      g.setAttribute('data-state', d.state);

      const rect = doc.createElementNS(SVG_NS, 'rect');
      rect.setAttribute('width', String(EXPANDER_SIZE));
      rect.setAttribute('height', String(EXPANDER_SIZE));
      g.appendChild(rect);

      const hLine = doc.createElementNS(SVG_NS, 'line');
      hLine.setAttribute('class', 'expander-h');
      hLine.setAttribute('x1', '3');
      hLine.setAttribute('y1', '6');
      hLine.setAttribute('x2', '9');
      hLine.setAttribute('y2', '6');
      g.appendChild(hLine);

      const vLine = doc.createElementNS(SVG_NS, 'line');
      vLine.setAttribute('class', 'expander-v');
      vLine.setAttribute('x1', '6');
      vLine.setAttribute('y1', '3');
      vLine.setAttribute('x2', '6');
      vLine.setAttribute('y2', '9');
      if (d.state !== 'plus') {
        vLine.style.display = 'none';
      }
      g.appendChild(vLine);

      entry = {
        key: d.key,
        nodeId: d.nodeId,
        slot: d.slot,
        group: g,
        vLine,
        state: d.state,
        transform: targetTransform,
        keyboard: false,
        label: '',
        exiting: false,
        moving: false,
        fading: false,
        hasOpacity: false,
      };
      entries.set(d.key, entry);
      elementToEntry.set(g, entry);
      if (!enterFrag) enterFrag = doc.createDocumentFragment();
      enterFrag.appendChild(g);
    } else {
      const g = entry.group;
      wasExiting = entry.exiting || g.hasAttribute('data-exiting');
      if (wasExiting) {
        entry.exiting = false;
        g.removeAttribute('data-exiting');
        g.style.removeProperty('pointer-events');
      }
      if (entry.state !== d.state) {
        entry.state = d.state;
        g.setAttribute('data-state', d.state);
        entry.vLine.style.display = d.state === 'plus' ? '' : 'none';
      }
    }

    const g = entry.group;
    if (keyboard) {
      const nextLabel = options.label
        ? options.label({
            nodeId: d.nodeId,
            slot: d.slot,
            state: d.state,
            node: d.node,
          })
        : d.slot === 'children'
          ? 'Children'
          : 'Parents';
      const stateChanged =
        isEnter ||
        !entry.keyboard ||
        wasExiting ||
        g.getAttribute('aria-expanded') !== String(d.state === 'minus');
      if (isEnter || !entry.keyboard || wasExiting) {
        g.setAttribute('tabindex', '0');
        g.setAttribute('role', 'button');
      }
      if (stateChanged) {
        g.setAttribute('aria-expanded', String(d.state === 'minus'));
      }
      if (
        isEnter ||
        !entry.keyboard ||
        wasExiting ||
        entry.label !== nextLabel
      ) {
        g.setAttribute('aria-label', nextLabel);
        entry.label = nextLabel;
      }
      entry.keyboard = true;
    } else if (entry.keyboard) {
      for (const name of ['tabindex', 'role', 'aria-expanded', 'aria-label']) {
        g.removeAttribute(name);
      }
      entry.keyboard = false;
      entry.label = '';
    }

    if (!animate) {
      if (!isEnter) {
        if (entry.hasOpacity || entry.fading) {
          g.style.removeProperty('opacity');
          entry.hasOpacity = false;
          entry.fading = false;
        }
        if (entry.moving || entry.transform !== targetTransform) {
          g.setAttribute('transform', targetTransform);
          entry.transform = targetTransform;
          entry.moving = false;
        }
      }
    } else if (isEnter) {
      g.style.opacity = '0';
      entry.fading = true;
      entry.hasOpacity = true;
      enteringEls.push(g);
    } else {
      const needsMove = entry.moving || entry.transform !== targetTransform;
      const needsFade = entry.fading || wasExiting;
      if (needsMove || needsFade) {
        if (needsMove) {
          entry.transform = targetTransform;
          entry.moving = true;
        }
        if (needsFade) {
          entry.fading = true;
          entry.hasOpacity = true;
        }
        if (needsMove && needsFade) {
          moveAndFadeEls.push(g);
        } else if (needsMove) {
          moveOnlyEls.push(g);
        } else {
          fadeOnlyEls.push(g);
        }
      }
    }
  }

  if (enterFrag) {
    container.appendChild(enterFrag);
  }

  const exitingEls: SVGGElement[] = [];
  for (const [key, entry] of entries.entries()) {
    if (nextKeys.has(key)) continue;
    if (!animate || entry.group.parentNode !== container) {
      entries.delete(key);
      entry.group.remove();
    } else {
      const g = entry.group;
      if (!entry.exiting) {
        entry.exiting = true;
        g.setAttribute('data-exiting', 'true');
        g.style.pointerEvents = 'none';
        if (entry.keyboard) {
          for (const name of [
            'tabindex',
            'role',
            'aria-expanded',
            'aria-label',
          ]) {
            g.removeAttribute(name);
          }
          entry.keyboard = false;
          entry.label = '';
        }
      }
      entry.fading = true;
      entry.hasOpacity = true;
      exitingEls.push(g);
    }
  }

  if (!animate) {
    return undefined;
  }

  const promises: Promise<unknown>[] = [];

  const markSettled = function (this: SVGGElement): void {
    const e = elementToEntry.get(this);
    if (e) {
      e.moving = false;
      e.fading = false;
    }
  };

  if (exitingEls.length > 0) {
    const exitT = selectAll<SVGGElement, unknown>(exitingEls)
      .transition()
      .duration(HIDE_TIME_MS)
      .style('opacity', '0')
      .on('end.cleanup', function () {
        const e = elementToEntry.get(this);
        if (e && e.exiting && entries.get(e.key) === e) {
          entries.delete(e.key);
        }
      })
      .remove();
    promises.push(exitT.end());
  }

  if (moveOnlyEls.length > 0) {
    const moveT = selectAll<SVGGElement, unknown>(moveOnlyEls)
      .transition()
      .delay(HIDE_TIME_MS)
      .duration(MOVE_TIME_MS)
      .attr('transform', function () {
        return elementToEntry.get(this)!.transform;
      })
      .on('end.settled', markSettled);
    promises.push(moveT.end());
  }

  if (fadeOnlyEls.length > 0) {
    // An expander whose fade was interrupted finishes fading in during the move phase.
    const fadeT = selectAll<SVGGElement, unknown>(fadeOnlyEls)
      .transition()
      .delay(HIDE_TIME_MS)
      .duration(MOVE_TIME_MS)
      .style('opacity', '1')
      .on('end.settled', markSettled);
    promises.push(fadeT.end());
  }

  if (moveAndFadeEls.length > 0) {
    const moveFadeT = selectAll<SVGGElement, unknown>(moveAndFadeEls)
      .transition()
      .delay(HIDE_TIME_MS)
      .duration(MOVE_TIME_MS)
      .attr('transform', function () {
        return elementToEntry.get(this)!.transform;
      })
      .style('opacity', '1')
      .on('end.settled', markSettled);
    promises.push(moveFadeT.end());
  }

  if (enteringEls.length > 0) {
    const enterT = selectAll<SVGGElement, unknown>(enteringEls)
      .transition()
      .delay(HIDE_TIME_MS + MOVE_TIME_MS)
      .duration(HIDE_TIME_MS)
      .style('opacity', '1')
      .on('end.settled', markSettled);
    promises.push(enterT.end());
  }

  if (promises.length === 0) return undefined;
  return Promise.allSettled(promises).then(() => undefined);
}
