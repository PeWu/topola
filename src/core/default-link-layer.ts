import { selectAll } from 'd3-selection';
import { interrupt } from 'd3-transition';
import { getAlongSign, isHorizontalDirection } from './axes.js';
import { toClassToken } from './class-token.js';
import {
  ANIMATION_FADE_MS as HIDE_TIME_MS,
  ANIMATION_MOVE_MS as MOVE_TIME_MS,
} from './types.js';
import type {
  CoreTheme,
  Direction,
  Layer,
  LayerRenderContext,
  LayoutLink,
  LayoutNode,
  LayoutResult,
  Point,
} from './types.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

interface LinkEntry {
  id: string;
  path: SVGPathElement;
  d: string;
  cls: string;
  exiting: boolean;
  moving: boolean;
  fading: boolean;
  hasOpacity: boolean;
}

interface LinkGroupState {
  entries: Map<string, LinkEntry>;
  elementToEntry: WeakMap<SVGPathElement, LinkEntry>;
}

/**
 * Keyed by the SVG group so that a replacement `createDefaultLinkLayer()`
 * instance (same id/slot) seamlessly takes over the paths drawn by its
 * predecessor without scanning or duplicating DOM nodes.
 */
const linkGroups = new WeakMap<SVGGElement, LinkGroupState>();
const builtinDefaultLinkLayers = new WeakSet<object>();

/** Returns whether `layer` is an unmodified `createDefaultLinkLayer()` instance. */
export function isBuiltinDefaultLinkLayer(layer: object): boolean {
  return builtinDefaultLinkLayers.has(layer);
}

/** Interrupts active transitions on default links tracked for `group`. */
export function interruptDefaultLinks(group: SVGGElement): void {
  const state = linkGroups.get(group);
  if (!state) return;
  for (const entry of state.entries.values()) {
    if (entry.moving || entry.fading || entry.exiting) {
      interrupt(entry.path);
    }
  }
}

function getOrCreateLinkGroupState(group: SVGGElement): LinkGroupState {
  let state = linkGroups.get(group);
  if (state) return state;

  const entries = new Map<string, LinkEntry>();
  const elementToEntry = new WeakMap<SVGPathElement, LinkEntry>();
  // Adopt any pre-existing direct `path.link` children with bound link data.
  for (
    let child = group.firstElementChild;
    child;
    child = child.nextElementSibling
  ) {
    if (child.localName !== 'path' || !child.classList.contains('link')) {
      continue;
    }
    const bound = (child as unknown as { __data__?: LayoutLink }).__data__;
    if (!bound || typeof bound.id !== 'string') continue;
    const path = child as SVGPathElement;
    const entry: LinkEntry = {
      id: bound.id,
      path,
      d: path.getAttribute('d') ?? '',
      cls: path.getAttribute('class') ?? '',
      exiting: false,
      moving: false,
      fading: false,
      hasOpacity: path.style.opacity !== '',
    };
    entries.set(bound.id, entry);
    elementToEntry.set(path, entry);
  }

  state = { entries, elementToEntry };
  linkGroups.set(group, state);
  return state;
}

/**
 * Computes the route of a parent-child or additional-marriage link as the
 * corner points of an orthogonal line, for all four growth directions
 * ('down', 'up', 'right', 'left'). Returns no points if a node is missing.
 */
export function computeLinkRoute(
  link: LayoutLink,
  nodeMap: ReadonlyMap<string, LayoutNode>,
  rowDownstreamEdge: ReadonlyMap<number, number>,
  direction: Direction,
  generationSpacing: number,
): Point[] {
  const fromNode = nodeMap.get(link.fromNodeId);
  const toNode = nodeMap.get(link.toNodeId);
  if (!fromNode || !toNode) return [];

  const horizontal = isHorizontalDirection(direction);
  const sign = getAlongSign(direction);

  const fromAnchor = fromNode.anchors[link.fromSlot];
  const toAnchor = toNode.anchors[link.toSlot];
  const sx = fromNode.x + fromAnchor.x;
  const sy = fromNode.y + fromAnchor.y;
  const dx = toNode.x + toAnchor.x;
  const dy = toNode.y + toAnchor.y;

  if (link.kind === 'additionalMarriage') {
    if (
      link.hopOffset &&
      link.hopOffset > 0 &&
      Number.isFinite(link.hopOffset)
    ) {
      // Stepped 6px orthogonal hop outside the upstream perimeter
      if (horizontal) {
        const hopX = sx - sign * link.hopOffset;
        return [
          { x: sx, y: sy },
          { x: hopX, y: sy },
          { x: hopX, y: dy },
          { x: dx, y: dy },
        ];
      }
      const hopY = sy - sign * link.hopOffset;
      return [
        { x: sx, y: sy },
        { x: sx, y: hopY },
        { x: dx, y: hopY },
        { x: dx, y: dy },
      ];
    }

    // Adjacent additional marriage: straight line across person-box midpoint
    if (horizontal) {
      const midX =
        fromNode.x +
        (sign === 1
          ? -fromNode.extents.alongBefore / 2
          : fromNode.extents.alongBefore / 2);
      return [
        { x: midX, y: sy },
        { x: midX, y: dy },
      ];
    }
    const midY =
      fromNode.y +
      (sign === 1
        ? -fromNode.extents.alongBefore / 2
        : fromNode.extents.alongBefore / 2);
    return [
      { x: sx, y: midY },
      { x: dx, y: midY },
    ];
  }

  // Parent-child orthogonal elbow
  if (horizontal) {
    const seamKey = Math.round(fromNode.x * 100);
    const edge =
      rowDownstreamEdge.get(seamKey) ??
      fromNode.x +
        (sign === 1
          ? fromNode.extents.alongAfter
          : -fromNode.extents.alongAfter);
    const midX = edge + sign * (generationSpacing / 2);
    return [
      { x: sx, y: sy },
      { x: midX, y: sy },
      { x: midX, y: dy },
      { x: dx, y: dy },
    ];
  }

  const seamKey = Math.round(fromNode.y * 100);
  const edge =
    rowDownstreamEdge.get(seamKey) ??
    fromNode.y +
      (sign === 1 ? fromNode.extents.alongAfter : -fromNode.extents.alongAfter);
  const midY = edge + sign * (generationSpacing / 2);
  return [
    { x: sx, y: sy },
    { x: sx, y: midY },
    { x: dx, y: midY },
    { x: dx, y: dy },
  ];
}

/**
 * Returns the SVG path `d` attribute of a route. Every path has four points,
 * so that it can morph when its link changes between a straight line and a
 * stepped one: a straight line has each of its ends twice.
 */
function routeToPath(route: readonly Point[]): string {
  const len = route.length;
  if (len === 4) {
    const p0 = route[0]!;
    const p1 = route[1]!;
    const p2 = route[2]!;
    const p3 = route[3]!;
    return `M ${p0.x} ${p0.y} L ${p1.x} ${p1.y} L ${p2.x} ${p2.y} L ${p3.x} ${p3.y}`;
  }
  if (len === 2) {
    const p0 = route[0]!;
    const p1 = route[1]!;
    return `M ${p0.x} ${p0.y} L ${p0.x} ${p0.y} L ${p1.x} ${p1.y} L ${p1.x} ${p1.y}`;
  }
  return route.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
}

/**
 * Returns a function that gives the route of any link of a layout: the corner
 * points of the orthogonal line the default link layer draws, in the
 * coordinates of the nodes. A custom link layer can draw the same routes in
 * its own style.
 */
export function createLinkRouter(
  layout: Pick<LayoutResult, 'nodes' | 'direction'>,
  theme: Pick<CoreTheme, 'generationSpacing'>,
): (link: LayoutLink) => Point[] {
  const nodeMap = new Map<string, LayoutNode>();
  for (const n of layout.nodes) {
    nodeMap.set(n.id, n);
  }
  const rowEdges = buildRowDownstreamEdgeMap(layout.nodes, layout.direction);
  const generationSpacing = Number.isFinite(theme.generationSpacing)
    ? theme.generationSpacing
    : 0;
  return (link) =>
    computeLinkRoute(
      link,
      nodeMap,
      rowEdges,
      layout.direction,
      generationSpacing,
    );
}

export function buildRowDownstreamEdgeMap(
  nodes: readonly LayoutNode[],
  direction: Direction,
): Map<number, number> {
  const horizontal = isHorizontalDirection(direction);
  const sign = getAlongSign(direction);
  const map = new Map<number, number>();

  for (const n of nodes) {
    const seamAlongScreen = horizontal ? n.x : n.y;
    const downstreamEdge = seamAlongScreen + sign * n.extents.alongAfter;
    if (!Number.isFinite(seamAlongScreen) || !Number.isFinite(downstreamEdge)) {
      continue;
    }
    const key = Math.round(seamAlongScreen * 100);
    const prev = map.get(key);
    if (prev === undefined) {
      map.set(key, downstreamEdge);
    } else {
      map.set(
        key,
        sign === 1
          ? Math.max(prev, downstreamEdge)
          : Math.min(prev, downstreamEdge),
      );
    }
  }
  return map;
}

/**
 * Creates the layer that draws the links as lines with corners, with the
 * classes the style schemes give them. The chart uses it when no layer of the
 * config has the `links` slot; add it to `ChartConfig.layers` to keep it next
 * to a link layer of your own.
 */
export function createDefaultLinkLayer<
  TTheme extends CoreTheme = CoreTheme,
>(): Layer<TTheme> {
  const layer: Layer<TTheme> = {
    id: 'default-links',
    slot: 'links',
    render(ctx: LayerRenderContext<TTheme>): Promise<void> | void {
      const { group, layout, animate, theme, schemes, viewState } = ctx;
      const doc = group.ownerDocument;
      const route = createLinkRouter(layout, theme);
      const shouldAnimate = animate && ctx.prevLayout !== null;

      const hasLinkSchemes = schemes.some(
        (scheme) => scheme.classifyLink !== undefined,
      );
      const getLinkClass = (link: LayoutLink): string => {
        if (!hasLinkSchemes) {
          return link.kind === 'additionalMarriage'
            ? 'link additional-marriage'
            : 'link';
        }
        const classes = ['link'];
        if (link.kind === 'additionalMarriage') {
          classes.push('additional-marriage');
        }
        for (const scheme of schemes) {
          const token = scheme.classifyLink?.({ link, viewState });
          if (token) {
            const clean = toClassToken(token);
            if (clean) classes.push(clean);
          }
        }
        return classes.join(' ');
      };

      const { entries, elementToEntry } = getOrCreateLinkGroupState(group);
      // Interrupt any active transitions on tracked paths so rapid updates glide cleanly
      for (const entry of entries.values()) {
        if (entry.moving || entry.fading || entry.exiting) {
          interrupt(entry.path);
        }
      }

      const nextIds = new Set<string>();
      let enterFrag: DocumentFragment | null = null;
      const enteringEls: SVGPathElement[] = [];
      const moveOnlyEls: SVGPathElement[] = [];
      const fadeOnlyEls: SVGPathElement[] = [];
      const moveAndFadeEls: SVGPathElement[] = [];

      const links = layout.links;
      for (let i = 0; i < links.length; i++) {
        const link = links[i]!;
        nextIds.add(link.id);
        const cls = getLinkClass(link);
        const nextD = routeToPath(route(link));

        let entry = entries.get(link.id);
        if (entry && entry.path.parentNode !== group) {
          entries.delete(link.id);
          entry = undefined;
        }

        if (!entry) {
          const path = doc.createElementNS(SVG_NS, 'path');
          path.setAttribute('class', cls);
          path.setAttribute('d', nextD);
          (path as unknown as { __data__?: LayoutLink }).__data__ = link;
          entry = {
            id: link.id,
            path,
            d: nextD,
            cls,
            exiting: false,
            moving: false,
            fading: false,
            hasOpacity: false,
          };
          entries.set(link.id, entry);
          elementToEntry.set(path, entry);
          if (!enterFrag) enterFrag = doc.createDocumentFragment();
          enterFrag.appendChild(path);

          if (shouldAnimate) {
            path.style.opacity = '0';
            entry.fading = true;
            entry.hasOpacity = true;
            enteringEls.push(path);
          }
        } else {
          const path = entry.path;
          (path as unknown as { __data__?: LayoutLink }).__data__ = link;
          if (entry.cls !== cls) {
            path.setAttribute('class', cls);
            entry.cls = cls;
          }
          const wasExiting = entry.exiting;
          if (wasExiting) {
            entry.exiting = false;
          }

          if (!shouldAnimate) {
            if (entry.hasOpacity || entry.fading) {
              path.style.removeProperty('opacity');
              entry.hasOpacity = false;
              entry.fading = false;
            }
            if (entry.moving || entry.d !== nextD) {
              path.setAttribute('d', nextD);
              entry.d = nextD;
              entry.moving = false;
            }
          } else {
            const needsMove = entry.moving || entry.d !== nextD;
            const needsFade = entry.fading || wasExiting;
            if (needsMove || needsFade) {
              if (needsMove) {
                entry.d = nextD;
                entry.moving = true;
              }
              if (needsFade) {
                entry.fading = true;
                entry.hasOpacity = true;
              }
              if (needsMove && needsFade) {
                moveAndFadeEls.push(path);
              } else if (needsMove) {
                moveOnlyEls.push(path);
              } else {
                fadeOnlyEls.push(path);
              }
            }
          }
        }
      }

      if (enterFrag) {
        group.appendChild(enterFrag);
      }

      const exitingEls: SVGPathElement[] = [];
      for (const [id, entry] of entries.entries()) {
        if (nextIds.has(id)) continue;
        if (!shouldAnimate || entry.path.parentNode !== group) {
          entries.delete(id);
          entry.path.remove();
        } else {
          entry.exiting = true;
          entry.fading = true;
          entry.hasOpacity = true;
          exitingEls.push(entry.path);
        }
      }

      if (!shouldAnimate) {
        return;
      }

      const promises: Promise<unknown>[] = [];

      const markSettled = function (this: SVGPathElement): void {
        const e = elementToEntry.get(this);
        if (e) {
          e.moving = false;
          e.fading = false;
        }
      };

      if (exitingEls.length > 0) {
        const exitT = selectAll<SVGPathElement, unknown>(exitingEls)
          .transition()
          .duration(HIDE_TIME_MS)
          .style('opacity', '0')
          .on('end.cleanup', function () {
            const e = elementToEntry.get(this);
            if (e && e.exiting && entries.get(e.id) === e) {
              entries.delete(e.id);
            }
          })
          .remove();
        promises.push(exitT.end());
      }

      if (moveOnlyEls.length > 0) {
        const moveT = selectAll<SVGPathElement, unknown>(moveOnlyEls)
          .transition()
          .delay(HIDE_TIME_MS)
          .duration(MOVE_TIME_MS)
          .attr('d', function () {
            return elementToEntry.get(this)!.d;
          })
          .on('end.settled', markSettled);
        promises.push(moveT.end());
      }

      if (fadeOnlyEls.length > 0) {
        // A link whose fade was interrupted finishes fading in during the move phase.
        const fadeT = selectAll<SVGPathElement, unknown>(fadeOnlyEls)
          .transition()
          .delay(HIDE_TIME_MS)
          .duration(MOVE_TIME_MS)
          .style('opacity', '1')
          .on('end.settled', markSettled);
        promises.push(fadeT.end());
      }

      if (moveAndFadeEls.length > 0) {
        const moveFadeT = selectAll<SVGPathElement, unknown>(moveAndFadeEls)
          .transition()
          .delay(HIDE_TIME_MS)
          .duration(MOVE_TIME_MS)
          .attr('d', function () {
            return elementToEntry.get(this)!.d;
          })
          .style('opacity', '1')
          .on('end.settled', markSettled);
        promises.push(moveFadeT.end());
      }

      if (enteringEls.length > 0) {
        const enterT = selectAll<SVGPathElement, unknown>(enteringEls)
          .transition()
          .delay(HIDE_TIME_MS + MOVE_TIME_MS)
          .duration(HIDE_TIME_MS)
          .style('opacity', '1')
          .on('end.settled', markSettled);
        promises.push(enterT.end());
      }

      if (promises.length === 0) return;
      return Promise.allSettled(promises).then(() => undefined);
    },
    dispose({ group }): void {
      linkGroups.delete(group);
    },
  };
  builtinDefaultLinkLayers.add(layer);
  return layer;
}
