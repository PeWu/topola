import type { AbstractPoint } from './axes.js';
import {
  SLOTS,
  type BoxExtents,
  type MeasuredNode,
  type Region,
  type Slot,
} from './types.js';

export interface TidyTreeNode {
  id: string;
  extents: BoxExtents;
  children: TidyTreeNode[];
  isDummyRoot?: boolean | undefined;
}

export interface TidyTreeOptions {
  siblingSpacing: number;
  generationSpacing: number;
  flipAlong?: boolean | undefined;
  anchorNodeId?: string | undefined;
}

export const ZERO_EXTENTS: BoxExtents = Object.freeze({
  alongBefore: 0,
  alongAfter: 0,
  acrossBefore: 0,
  acrossAfter: 0,
});

export const EMPTY_MEASURED_NODE: MeasuredNode = Object.freeze({
  extents: ZERO_EXTENTS,
  anchors: Object.freeze({
    indiParents: Object.freeze({ along: 0, across: 0 }),
    spouseParents: Object.freeze({ along: 0, across: 0 }),
    children: Object.freeze({ along: 0, across: 0 }),
  }),
  regions: Object.freeze([]) as unknown as MeasuredNode['regions'],
});

function finiteOrZero(n: number): number {
  return Number.isFinite(n) ? n : 0;
}

function isFinitePoint(
  pt: { along?: unknown; across?: unknown } | undefined | null,
): boolean {
  return (
    pt != null &&
    typeof pt === 'object' &&
    typeof pt.along === 'number' &&
    Number.isFinite(pt.along) &&
    typeof pt.across === 'number' &&
    Number.isFinite(pt.across)
  );
}

export function sanitizeMeasuredNode(
  m: MeasuredNode | undefined,
): MeasuredNode {
  if (!m || typeof m !== 'object') return EMPTY_MEASURED_NODE;
  const rawExt = m.extents as Partial<BoxExtents> | undefined | null;
  const rawAnchors = m.anchors as
    | Partial<Record<Slot, { along: number; across: number }>>
    | undefined
    | null;
  const rawExp = m.expanderAnchors;
  const rawRegions = m.regions;

  const extClean =
    rawExt != null &&
    typeof rawExt === 'object' &&
    Number.isFinite(rawExt.alongBefore) &&
    Number.isFinite(rawExt.alongAfter) &&
    Number.isFinite(rawExt.acrossBefore) &&
    Number.isFinite(rawExt.acrossAfter);

  const anchorsClean =
    rawAnchors != null &&
    typeof rawAnchors === 'object' &&
    isFinitePoint(rawAnchors.indiParents) &&
    isFinitePoint(rawAnchors.spouseParents) &&
    isFinitePoint(rawAnchors.children);

  const expClean =
    rawExp === undefined ||
    (rawExp != null &&
      typeof rawExp === 'object' &&
      (rawExp.indiParents === undefined || isFinitePoint(rawExp.indiParents)) &&
      (rawExp.spouseParents === undefined ||
        isFinitePoint(rawExp.spouseParents)) &&
      (rawExp.children === undefined || isFinitePoint(rawExp.children)));

  let regionsClean = Array.isArray(rawRegions);
  if (regionsClean) {
    for (let i = 0; i < rawRegions.length; i++) {
      const r = rawRegions[i]!;
      if (
        r == null ||
        typeof r !== 'object' ||
        !Number.isFinite(r.x) ||
        !Number.isFinite(r.y) ||
        !Number.isFinite(r.width) ||
        r.width < 0 ||
        !Number.isFinite(r.height) ||
        r.height < 0
      ) {
        regionsClean = false;
        break;
      }
    }
  }

  if (extClean && anchorsClean && expClean && regionsClean) {
    return m;
  }

  const extents: BoxExtents = extClean
    ? (rawExt as BoxExtents)
    : {
        alongBefore: finiteOrZero(rawExt?.alongBefore ?? 0),
        alongAfter: finiteOrZero(rawExt?.alongAfter ?? 0),
        acrossBefore: finiteOrZero(rawExt?.acrossBefore ?? 0),
        acrossAfter: finiteOrZero(rawExt?.acrossAfter ?? 0),
      };

  const anchors = {} as Record<Slot, { along: number; across: number }>;
  for (const slot of SLOTS) {
    const a = rawAnchors?.[slot];
    anchors[slot] =
      a != null && isFinitePoint(a)
        ? a
        : {
            along: finiteOrZero(a?.along ?? 0),
            across: finiteOrZero(a?.across ?? 0),
          };
  }

  let expanderAnchors:
    | Partial<Record<Slot, { along: number; across: number }>>
    | undefined;
  if (rawExp && typeof rawExp === 'object') {
    expanderAnchors = {};
    for (const slot of SLOTS) {
      const ea = rawExp[slot];
      if (ea !== undefined && ea !== null && typeof ea === 'object') {
        expanderAnchors[slot] = isFinitePoint(ea)
          ? ea
          : {
              along: finiteOrZero(ea.along),
              across: finiteOrZero(ea.across),
            };
      }
    }
  }

  const regions: Region[] = [];
  if (Array.isArray(rawRegions)) {
    for (const r of rawRegions) {
      if (!r || typeof r !== 'object') continue;
      regions.push({
        kind: r.kind,
        id: r.id,
        x: finiteOrZero(r.x),
        y: finiteOrZero(r.y),
        width: Math.max(0, finiteOrZero(r.width)),
        height: Math.max(0, finiteOrZero(r.height)),
      });
    }
  }

  return {
    extents,
    anchors,
    ...(expanderAnchors !== undefined ? { expanderAnchors } : {}),
    regions,
  };
}

const sanitizedMeasuredMaps = new WeakSet<ReadonlyMap<string, MeasuredNode>>();

export function isSanitizedMeasuredMap(
  measured: ReadonlyMap<string, MeasuredNode> | undefined,
): boolean {
  return measured !== undefined && sanitizedMeasuredMaps.has(measured);
}

export function sanitizeMeasuredNodes(
  measured: ReadonlyMap<string, MeasuredNode> | undefined,
): ReadonlyMap<string, MeasuredNode> {
  if (!measured || typeof measured.entries !== 'function') {
    return new Map();
  }
  if (sanitizedMeasuredMaps.has(measured)) {
    return measured;
  }
  let sanitized: Map<string, MeasuredNode> | null = null;
  for (const [id, m] of measured.entries()) {
    const clean = sanitizeMeasuredNode(m);
    if (clean !== m && !sanitized) {
      sanitized = new Map();
      for (const [prevId, prevM] of measured.entries()) {
        if (prevId === id) break;
        sanitized.set(prevId, prevM);
      }
    }
    if (sanitized) {
      sanitized.set(id, clean);
    }
  }
  const result = sanitized ?? measured;
  sanitizedMeasuredMaps.add(result);
  return result;
}

function safeExtents(ext: BoxExtents): BoxExtents {
  if (
    Number.isFinite(ext.alongBefore) &&
    Number.isFinite(ext.alongAfter) &&
    Number.isFinite(ext.acrossBefore) &&
    Number.isFinite(ext.acrossAfter)
  ) {
    return ext;
  }
  return {
    alongBefore: finiteOrZero(ext.alongBefore),
    alongAfter: finiteOrZero(ext.alongAfter),
    acrossBefore: finiteOrZero(ext.acrossBefore),
    acrossAfter: finiteOrZero(ext.acrossAfter),
  };
}

/** What `toTidyNode` reads of a built tree node. */
interface TidySource {
  id: string;
  children: readonly TidySource[];
  isDummyRoot?: boolean | undefined;
}

/** Converts a built tree to the input of `layoutTidyTree`. */
export function toTidyNode(
  root: TidySource,
  measured: ReadonlyMap<string, { extents: BoxExtents }>,
): TidyTreeNode {
  const convert = (node: TidySource): TidyTreeNode => ({
    id: node.id,
    extents: measured.get(node.id)?.extents ?? ZERO_EXTENTS,
    children: [],
    isDummyRoot: node.isDummyRoot,
  });
  const result = convert(root);
  // With a list instead of recursion: a tree can be thousands of
  // generations deep.
  const todo: Array<[TidySource, TidyTreeNode]> = [[root, result]];
  while (todo.length > 0) {
    const [source, target] = todo.pop()!;
    for (const child of source.children) {
      const converted = convert(child);
      target.children.push(converted);
      todo.push([child, converted]);
    }
  }
  return result;
}

interface FlexNode {
  data: TidyTreeNode;
  depth: number;
  xSize: number;
  ySize: number;
  x: number;
  y: number;
  relX: number;
  prelim: number;
  shift: number;
  change: number;
  lExt: FlexNode;
  lExtRelX: number;
  lThr: FlexNode | null;
  rExt: FlexNode;
  rExtRelX: number;
  rThr: FlexNode | null;
  children: FlexNode[];
}

interface LowItem {
  lowY: number;
  index: number;
  next: LowItem | null;
}

function moveSubtree(subtree: FlexNode, distance: number): void {
  subtree.relX += distance;
  subtree.lExtRelX += distance;
  subtree.rExtRelX += distance;
}

function distributeExtra(
  w: FlexNode,
  curSubtreeI: number,
  leftSibI: number,
  dist: number,
): void {
  const curSubtree = w.children[curSubtreeI]!;
  const n = curSubtreeI - leftSibI;
  if (n > 1) {
    const delta = dist / n;
    w.children[leftSibI + 1]!.shift += delta;
    curSubtree.shift -= delta;
    curSubtree.change -= dist - delta;
  }
}

function nextLContour(w: FlexNode): FlexNode | null {
  return w.children.length > 0 ? w.children[0]! : w.lThr;
}

function nextRContour(w: FlexNode): FlexNode | null {
  return w.children.length > 0 ? w.children[w.children.length - 1]! : w.rThr;
}

function setLThr(
  w: FlexNode,
  i: number,
  lContour: FlexNode,
  lSumMods: number,
): void {
  const firstChild = w.children[0]!;
  const lExt = firstChild.lExt;
  const curSubtree = w.children[i]!;
  lExt.lThr = lContour;
  const diff = lSumMods - lContour.relX - firstChild.lExtRelX;
  lExt.relX += diff;
  lExt.prelim -= diff;
  firstChild.lExt = curSubtree.lExt;
  firstChild.lExtRelX = curSubtree.lExtRelX;
}

function setRThr(
  w: FlexNode,
  i: number,
  rContour: FlexNode,
  rSumMods: number,
): void {
  const curSubtree = w.children[i]!;
  const rExt = curSubtree.rExt;
  const lSib = w.children[i - 1]!;
  rExt.rThr = rContour;
  const diff = rSumMods - rContour.relX - curSubtree.rExtRelX;
  rExt.relX += diff;
  rExt.prelim -= diff;
  curSubtree.rExt = lSib.rExt;
  curSubtree.rExtRelX = lSib.rExtRelX;
}

function separate(
  w: FlexNode,
  i: number,
  lows: LowItem,
  siblingSpacing: number,
): void {
  const lSib = w.children[i - 1]!;
  const curSubtree = w.children[i]!;
  let rContour: FlexNode | null = lSib;
  let rSumMods = lSib.relX;
  let lContour: FlexNode | null = curSubtree;
  let lSumMods = curSubtree.relX;
  let isFirst = true;
  let curLows = lows;

  while (rContour && lContour) {
    const rightBottom = rContour.y + rContour.ySize;
    if (rightBottom > curLows.lowY && curLows.next !== null) {
      curLows = curLows.next;
    }
    const dist =
      rSumMods +
      rContour.prelim -
      (lSumMods + lContour.prelim) +
      rContour.xSize / 2 +
      lContour.xSize / 2 +
      siblingSpacing;
    if (dist > 0 || (dist < 0 && isFirst)) {
      lSumMods += dist;
      moveSubtree(curSubtree, dist);
      distributeExtra(w, i, curLows.index, dist);
    }
    isFirst = false;
    const leftBottom = lContour.y + lContour.ySize;
    if (rightBottom <= leftBottom) {
      rContour = nextRContour(rContour);
      if (rContour) rSumMods += rContour.relX;
    }
    if (rightBottom >= leftBottom) {
      lContour = nextLContour(lContour);
      if (lContour) lSumMods += lContour.relX;
    }
  }

  if (!rContour && lContour) {
    setLThr(w, i, lContour, lSumMods);
  } else if (rContour && !lContour) {
    setRThr(w, i, rContour, rSumMods);
  }
}

function shiftChange(w: FlexNode): void {
  let lastShiftSum = 0;
  let lastChangeSum = 0;
  for (let i = 0; i < w.children.length; i++) {
    const child = w.children[i]!;
    const shiftSum = lastShiftSum + child.shift;
    const changeSum = lastChangeSum + shiftSum + child.change;
    child.relX += changeSum;
    lastShiftSum = shiftSum;
    lastChangeSum = changeSum;
  }
}

function positionRoot(w: FlexNode): void {
  if (w.children.length > 0) {
    const k0 = w.children[0]!;
    const kf = w.children[w.children.length - 1]!;
    w.prelim =
      (k0.prelim +
        k0.relX -
        k0.xSize / 2 +
        kf.relX +
        kf.prelim +
        kf.xSize / 2) /
      2;
    w.lExt = k0.lExt;
    w.lExtRelX = k0.lExtRelX;
    w.rExt = kf.rExt;
    w.rExtRelX = kf.rExtRelX;
  }
}

function updateLows(
  lowY: number,
  index: number,
  lastLows: LowItem | null,
): LowItem {
  while (lastLows !== null && lowY >= lastLows.lowY) {
    lastLows = lastLows.next;
  }
  return { lowY, index, next: lastLows };
}

/**
 * Positions a tree in abstract (along, across) seam space using an iterative
 * van der Ploeg (2014) tidy-tree layout without mutating Stage 2 BoxExtents.
 */
export function layoutTidyTree(
  root: TidyTreeNode,
  options: TidyTreeOptions,
): Map<string, AbstractPoint> {
  const {
    siblingSpacing,
    generationSpacing,
    flipAlong = false,
    anchorNodeId,
  } = options;
  const safeSiblingSpacing = finiteOrZero(siblingSpacing);
  const safeGenerationSpacing = finiteOrZero(generationSpacing);

  if (root.children.length === 0 && !root.isDummyRoot) {
    // One node, as many ancestor blocks of a `relatives` chart are.
    const ext = safeExtents(root.extents);
    const along =
      (Math.max(0, ext.alongBefore) - Math.max(0, ext.alongAfter)) / 2;
    const across = (ext.acrossBefore - ext.acrossAfter) / 2;
    return new Map([
      [
        root.id,
        anchorNodeId === root.id
          ? { along: along - along, across: across - across }
          : { along, across },
      ],
    ]);
  }

  // Pass 1: iterative BFS to measure per-depth row extents
  const maxAlongBefore: number[] = [];
  const maxAlongAfter: number[] = [];
  const bfsQueue: Array<{ node: TidyTreeNode; depth: number }> = [
    { node: root, depth: 0 },
  ];
  for (let i = 0; i < bfsQueue.length; i++) {
    const { node, depth } = bfsQueue[i]!;
    const ext = node.isDummyRoot ? ZERO_EXTENTS : safeExtents(node.extents);
    const prevBefore = maxAlongBefore[depth];
    if (prevBefore === undefined) {
      maxAlongBefore[depth] = Math.max(0, ext.alongBefore);
    } else if (ext.alongBefore > prevBefore) {
      maxAlongBefore[depth] = ext.alongBefore;
    }
    const prevAfter = maxAlongAfter[depth];
    if (prevAfter === undefined) {
      maxAlongAfter[depth] = Math.max(0, ext.alongAfter);
    } else if (ext.alongAfter > prevAfter) {
      maxAlongAfter[depth] = ext.alongAfter;
    }
    for (let c = 0; c < node.children.length; c++) {
      bfsQueue.push({ node: node.children[c]!, depth: depth + 1 });
    }
  }

  const rowAlongSize = new Array<number>(maxAlongBefore.length);
  for (let d = 0; d < maxAlongBefore.length; d++) {
    rowAlongSize[d] = (maxAlongBefore[d] ?? 0) + (maxAlongAfter[d] ?? 0);
  }

  // Pass 2: build FlexNode tree iteratively and compute top-down y coordinates
  const createFlexNode = (
    data: TidyTreeNode,
    depth: number,
    y: number,
  ): FlexNode => {
    const ext = data.isDummyRoot ? ZERO_EXTENTS : safeExtents(data.extents);
    const xSize = Math.max(0, ext.acrossBefore + ext.acrossAfter);
    const thisAlong = rowAlongSize[depth] ?? 0;
    const childAlong =
      data.children.length > 0 ? (rowAlongSize[depth + 1] ?? 0) : 0;
    const ySize = Math.max(
      0,
      (thisAlong + childAlong) / 2 + safeGenerationSpacing,
    );
    const node: FlexNode = {
      data,
      depth,
      xSize,
      ySize,
      x: 0,
      y,
      relX: 0,
      prelim: 0,
      shift: 0,
      change: 0,
      lExt: null as unknown as FlexNode,
      lExtRelX: 0,
      lThr: null,
      rExt: null as unknown as FlexNode,
      rExtRelX: 0,
      rThr: null,
      children: [],
    };
    node.lExt = node;
    node.rExt = node;
    return node;
  };

  const flexRoot = createFlexNode(root, 0, 0);
  const allNodes: FlexNode[] = [flexRoot];
  for (let i = 0; i < allNodes.length; i++) {
    const parent = allNodes[i]!;
    const childDepth = parent.depth + 1;
    const childY = parent.y + parent.ySize;
    const srcChildren = parent.data.children;
    for (let c = 0; c < srcChildren.length; c++) {
      const child = createFlexNode(srcChildren[c]!, childDepth, childY);
      parent.children.push(child);
      allNodes.push(child);
    }
  }

  // Pass 3: iterative post-order first walk (children before parent)
  for (let i = allNodes.length - 1; i >= 0; i--) {
    const w = allNodes[i]!;
    const kids = w.children;
    if (kids.length === 0) continue;
    let lows: LowItem | null = null;
    for (let c = 0; c < kids.length; c++) {
      const kid = kids[c]!;
      const ext = c === 0 ? kid.lExt : kid.rExt;
      const lowY = ext.y + ext.ySize;
      if (c !== 0) {
        separate(w, c, lows!, safeSiblingSpacing);
      }
      lows = updateLows(lowY, c, lows);
    }
    shiftChange(w);
    positionRoot(w);
  }

  // Pass 4: iterative pre-order second walk to resolve absolute x coordinates
  const resolveStack: Array<{
    node: FlexNode;
    prevSum: number;
    parentX: number;
  }> = [
    {
      node: flexRoot,
      prevSum: -flexRoot.relX - flexRoot.prelim,
      parentX: 0,
    },
  ];
  while (resolveStack.length > 0) {
    const { node: w, prevSum, parentX } = resolveStack.pop()!;
    const sum = prevSum + w.relX;
    w.relX = sum + w.prelim - parentX;
    w.prelim = 0;
    w.x = parentX + w.relX;
    for (let c = w.children.length - 1; c >= 0; c--) {
      resolveStack.push({ node: w.children[c]!, prevSum: sum, parentX: w.x });
    }
  }

  const rawPositions = new Map<string, AbstractPoint>();

  for (let i = 0; i < allNodes.length; i++) {
    const n = allNodes[i]!;
    if (n.data.isDummyRoot) continue;
    const ext = safeExtents(n.data.extents);
    const bboxAcross = n.x;
    const bboxAlong = flipAlong ? -n.y : n.y;
    const seamAcross = bboxAcross + (ext.acrossBefore - ext.acrossAfter) / 2;
    const seamAlong =
      bboxAlong +
      ((maxAlongBefore[n.depth] ?? 0) - (maxAlongAfter[n.depth] ?? 0)) / 2;
    rawPositions.set(n.data.id, { along: seamAlong, across: seamAcross });
  }

  if (anchorNodeId !== undefined) {
    const anchor = rawPositions.get(anchorNodeId);
    if (anchor) {
      const dAlong = -anchor.along;
      const dAcross = -anchor.across;
      for (const [id, pt] of rawPositions.entries()) {
        rawPositions.set(id, {
          along: pt.along + dAlong,
          across: pt.across + dAcross,
        });
      }
    }
  }

  return rawPositions;
}
