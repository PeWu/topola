import {
  SLOTS,
  isHorizontalDirection,
  type BoundingBox,
  type CoreTheme,
  type Direction,
  type Layer,
  type LayerRenderContext,
  type LayoutLink,
  type LayoutNode,
  type LayoutResult,
  type Point,
  type PrunedSlotInfo,
  type Slot,
  type TextMeasurer,
} from '../core/index.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const EXPANDER_SIZE = 12;
const PILL_GAP = 4;

export interface ImplexSpecificTheme {
  /** Fill color of primary occurrence badges. Default `'#0d9488'`. */
  implexBadgeFill: string;
  /** Stroke color of primary occurrence badges. Default `'#ffffff'`. */
  implexBadgeStroke: string;
  /** Text color inside primary occurrence badges. Default `'#ffffff'`. */
  implexBadgeText: string;
  /** Fill color of duplicate/stub badges and jump pills. Default `'#d97706'`. */
  implexStubFill: string;
  /** Stroke color of duplicate/stub badges and jump pills. Default `'#ffffff'`. */
  implexStubStroke: string;
  /** Text color inside duplicate/stub badges and jump pills. Default `'#ffffff'`. */
  implexStubText: string;
  /** Base radius (and half-height) of badges and jump pills in px. Default `8`. */
  implexBadgeRadius: number;
  /** Font size of badge / pill labels in px. Default `10`. */
  implexBadgeFontSize: number;
  /** Stroke color of hover connector arcs between duplicate copies. Default `'#0d9488'`. */
  implexArcColor: string;
  /** CSS `stroke-dasharray` applied to stub node frames (`g.node.is-stub`). Default `'4 3'`. */
  implexStubDash: string;
}

export type ImplexTheme = CoreTheme & ImplexSpecificTheme;

export const DEFAULT_IMPLEX_THEME: ImplexSpecificTheme = {
  implexBadgeFill: '#0d9488',
  implexBadgeStroke: '#ffffff',
  implexBadgeText: '#ffffff',
  implexStubFill: '#d97706',
  implexStubStroke: '#ffffff',
  implexStubText: '#ffffff',
  implexBadgeRadius: 8,
  implexBadgeFontSize: 10,
  implexArcColor: '#0d9488',
  implexStubDash: '4 3',
};

export const DARK_IMPLEX_THEME: ImplexSpecificTheme = {
  implexBadgeFill: '#14b8a6',
  implexBadgeStroke: '#1e293b',
  implexBadgeText: '#0f172a',
  implexStubFill: '#f59e0b',
  implexStubStroke: '#1e293b',
  implexStubText: '#0f172a',
  implexBadgeRadius: 8,
  implexBadgeFontSize: 10,
  implexArcColor: '#2dd4bf',
  implexStubDash: '4 3',
};

export interface ImplexOccurrence {
  readonly nodeId: string;
  readonly role: 'indi' | 'spouse';
  readonly isPrimary: boolean;
  readonly x: number;
  readonly y: number;
}

export interface ImplexDuplicateGroup {
  /** Deterministic 1-based group index (`1`, `2`, `3`, ...). */
  readonly index: number;
  /** Shared person ID (primary key of the duplicate group). */
  readonly personId: string;
  /** Additional partner ID when both spouses are duplicated on the exact same node set. */
  readonly coPartnerId?: string | undefined;
  /** Canonical expanded node ID for this group. */
  readonly primaryNodeId: string;
  /** All occurrences of this person across distinct marriage components. */
  readonly occurrences: readonly ImplexOccurrence[];
}

export interface ImplexBadgeClickInfo {
  readonly index: number;
  readonly entityId: string;
  readonly fromNodeId: string;
  readonly targetNodeId: string;
  readonly slot?: Slot | undefined;
  readonly event: MouseEvent;
}

export interface ImplexLayerOptions {
  /** Layer id (unique within the `'front'` slot). Default `'implex'`. */
  id?: string | undefined;
  /**
   * Draw a small directional pointer on corner badges pointing toward the peer
   * copy (or toward the primary copy when 3+ copies exist). Default `true`.
   */
  showPointers?: boolean | undefined;
  /**
   * Draw curved dashed connector arcs between all copies of a duplicate group
   * while hovering its badge or jump pill. Default `true`.
   */
  showHoverArcs?: boolean | undefined;
  /**
   * Soften stub node frames (`g.node.is-stub`) with a dashed border via layer
   * CSS. Default `true`.
   */
  softenStubs?: boolean | undefined;
  /**
   * Custom text for Fold & Jump pills rendered beside pruned slots.
   * Default: `({ index }) => '↪ ' + index`.
   */
  jumpLabel?:
    | ((info: {
        index: number;
        targetNodeId: string;
        entityId: string;
        slot: Slot;
      }) => string)
    | undefined;
  /**
   * Optional theme overrides for this layer instance (e.g. `DARK_IMPLEX_THEME`).
   */
  theme?: Partial<ImplexSpecificTheme> | undefined;
  /**
   * Called when the user clicks (or presses Enter/Space on) an implex badge or
   * jump pill. Hosts typically pan/zoom to `targetNodeId` and highlight it.
   */
  onBadgeClick?: ((info: ImplexBadgeClickInfo) => void) | undefined;
}

/**
 * Finds all genuine graphical duplicates (implex) in a layout while excluding
 * normal remarriage chains via union-find over `additionalMarriage` links.
 *
 * When both spouses of a couple appear together on the exact same set of
 * duplicate nodes (e.g. a shared grandparent couple), they are merged into one
 * group (`coPartnerId` set) so the chart shows a single clean badge per couple
 * instead of stacking two badges on the same corner.
 */
export function findDuplicateGroups(
  layout: Pick<LayoutResult, 'nodes' | 'links'>,
): ImplexDuplicateGroup[] {
  const { nodes, links } = layout;
  if (nodes.length === 0) return [];

  const parent = new Map<string, string>();
  const nodeById = new Map<string, LayoutNode>();
  const nodeOrder = new Map<string, number>();

  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]!;
    parent.set(n.id, n.id);
    nodeById.set(n.id, n);
    nodeOrder.set(n.id, i);
  }

  const find = (x: string): string => {
    let root = x;
    while (parent.get(root) !== root) {
      root = parent.get(root)!;
    }
    let cur = x;
    while (cur !== root) {
      const next = parent.get(cur)!;
      parent.set(cur, root);
      cur = next;
    }
    return root;
  };

  for (const link of links) {
    if (link.kind !== 'additionalMarriage') continue;
    if (!parent.has(link.fromNodeId) || !parent.has(link.toNodeId)) continue;
    const ra = find(link.fromNodeId);
    const rb = find(link.toNodeId);
    if (ra !== rb) parent.set(rb, ra);
  }

  // personId -> Map<componentRoot, { node, role }>
  const byPerson = new Map<
    string,
    Map<string, { node: LayoutNode; role: 'indi' | 'spouse' }>
  >();

  for (const node of nodes) {
    const comp = find(node.id);
    const entries: Array<[string | undefined, 'indi' | 'spouse']> = [
      [node.indiId, 'indi'],
      [node.spouseId, 'spouse'],
    ];
    for (const [personId, role] of entries) {
      if (!personId) continue;
      let compMap = byPerson.get(personId);
      if (!compMap) {
        compMap = new Map();
        byPerson.set(personId, compMap);
      }
      if (!compMap.has(comp)) {
        compMap.set(comp, { node, role });
      }
    }
  }

  interface RawGroup {
    personId: string;
    coPartnerId?: string | undefined;
    primaryNodeId: string;
    primaryOrder: number;
    nodeKey: string;
    occurrences: ImplexOccurrence[];
  }

  const rawByNodeKey = new Map<string, RawGroup>();
  const rawGroups: RawGroup[] = [];

  for (const [personId, compMap] of byPerson.entries()) {
    if (compMap.size < 2) continue;

    const list = Array.from(compMap.values());
    // Prefer a canonical (non-stub) node; tie-break by smallest |generation|,
    // then layout order.
    let primary = list[0]!;
    for (let i = 1; i < list.length; i++) {
      const cand = list[i]!;
      const pStub = primary.node.duplicateOf !== undefined;
      const cStub = cand.node.duplicateOf !== undefined;
      if (pStub && !cStub) {
        primary = cand;
        continue;
      }
      if (!pStub && cStub) continue;
      const pGen = Math.abs(primary.node.generation);
      const cGen = Math.abs(cand.node.generation);
      if (
        cGen < pGen ||
        (cGen === pGen &&
          (nodeOrder.get(cand.node.id) ?? 0) <
            (nodeOrder.get(primary.node.id) ?? 0))
      ) {
        primary = cand;
      }
    }

    const sortedIds = list.map((e) => e.node.id).sort();
    const nodeKey = `${primary.node.id}|${sortedIds.join('\0')}`;
    const existing = rawByNodeKey.get(nodeKey);
    if (existing && existing.coPartnerId === undefined) {
      // Exact same couple nodes duplicated together — coalesce into one group.
      existing.coPartnerId = personId;
      continue;
    }

    const occurrences: ImplexOccurrence[] = list.map(({ node, role }) => ({
      nodeId: node.id,
      role,
      isPrimary: node.id === primary.node.id,
      x: node.x,
      y: node.y,
    }));
    const rg: RawGroup = {
      personId,
      primaryNodeId: primary.node.id,
      primaryOrder: nodeOrder.get(primary.node.id) ?? 0,
      nodeKey,
      occurrences,
    };
    rawByNodeKey.set(nodeKey, rg);
    rawGroups.push(rg);
  }

  rawGroups.sort((a, b) => a.primaryOrder - b.primaryOrder);

  return rawGroups.map((g, i) => ({
    index: i + 1,
    personId: g.personId,
    ...(g.coPartnerId !== undefined ? { coPartnerId: g.coPartnerId } : {}),
    primaryNodeId: g.primaryNodeId,
    occurrences: g.occurrences,
  }));
}

interface PlacedItem {
  kind: 'badge' | 'pill';
  groupIndex: number;
  entityId: string;
  fromNodeId: string;
  targetNodeId: string;
  slot?: Slot | undefined;
  isStub: boolean;
  label: string;
  /** Center position in chart coordinates. */
  cx: number;
  cy: number;
  width: number;
  height: number;
  pointerAngle?: number | undefined;
}

function resolveImplexTheme<TTheme extends CoreTheme>(
  theme: TTheme,
  layerTheme?: Partial<ImplexSpecificTheme> | undefined,
): ImplexSpecificTheme {
  const partial = theme as Partial<ImplexSpecificTheme>;
  return {
    implexBadgeFill:
      layerTheme?.implexBadgeFill ??
      partial.implexBadgeFill ??
      DEFAULT_IMPLEX_THEME.implexBadgeFill,
    implexBadgeStroke:
      layerTheme?.implexBadgeStroke ??
      partial.implexBadgeStroke ??
      DEFAULT_IMPLEX_THEME.implexBadgeStroke,
    implexBadgeText:
      layerTheme?.implexBadgeText ??
      partial.implexBadgeText ??
      DEFAULT_IMPLEX_THEME.implexBadgeText,
    implexStubFill:
      layerTheme?.implexStubFill ??
      partial.implexStubFill ??
      DEFAULT_IMPLEX_THEME.implexStubFill,
    implexStubStroke:
      layerTheme?.implexStubStroke ??
      partial.implexStubStroke ??
      DEFAULT_IMPLEX_THEME.implexStubStroke,
    implexStubText:
      layerTheme?.implexStubText ??
      partial.implexStubText ??
      DEFAULT_IMPLEX_THEME.implexStubText,
    implexBadgeRadius:
      layerTheme?.implexBadgeRadius ??
      partial.implexBadgeRadius ??
      DEFAULT_IMPLEX_THEME.implexBadgeRadius,
    implexBadgeFontSize:
      layerTheme?.implexBadgeFontSize ??
      partial.implexBadgeFontSize ??
      DEFAULT_IMPLEX_THEME.implexBadgeFontSize,
    implexArcColor:
      layerTheme?.implexArcColor ??
      partial.implexArcColor ??
      DEFAULT_IMPLEX_THEME.implexArcColor,
    implexStubDash:
      layerTheme?.implexStubDash ??
      partial.implexStubDash ??
      DEFAULT_IMPLEX_THEME.implexStubDash,
  };
}

function measurePillWidth(
  label: string,
  radius: number,
  fontSize: number,
  fontFamily: string,
  measurer: TextMeasurer,
): number {
  const textW = measurer.measureWidth(label, {
    fontFamily,
    fontSize,
    fontWeight: 700,
  });
  return Math.max(radius * 2, Math.ceil(textW + radius * 1.4));
}

/**
 * Computes the anchor point of a corner badge for a specific person/couple on
 * `node`. Uses the person's matching `Region` when available (so remarried
 * partner badges sit on the right partner half), falling back to the node's
 * top-right corner.
 */
function badgeCenterForNode(
  node: LayoutNode,
  personId: string,
  coPartnerId: string | undefined,
): Point {
  if (!coPartnerId) {
    const region = node.regions.find(
      (r) => r.kind === 'person' && r.id === personId,
    );
    if (region) {
      return {
        x: node.x + region.x + region.width - 2,
        y: node.y + region.y + 2,
      };
    }
  }
  return {
    x: node.x + node.bounds.x + node.bounds.width - 2,
    y: node.y + node.bounds.y + 2,
  };
}

/**
 * Computes the center of a Fold & Jump pill positioned cleanly beside the
 * `[+]` expander box at `node.expanderAnchors[slot]` without overlapping the
 * node or the expander.
 */
function jumpPillCenter(
  node: LayoutNode,
  slot: Slot,
  direction: Direction,
  pillWidth: number,
  pillHeight: number,
): Point {
  const anchor = node.expanderAnchors[slot];
  const ax = node.x + anchor.x;
  const ay = node.y + anchor.y;
  const alongSign = direction === 'down' || direction === 'right' ? 1 : -1;
  const outwardSign = slot === 'children' ? alongSign : -alongSign;

  if (isHorizontalDirection(direction)) {
    const expX = outwardSign === 1 ? ax : ax - EXPANDER_SIZE;
    const cx =
      outwardSign === 1
        ? expX + pillWidth / 2
        : expX + EXPANDER_SIZE - pillWidth / 2;
    const cy = ay + EXPANDER_SIZE / 2 + PILL_GAP + pillHeight / 2;
    return { x: cx, y: cy };
  }

  const expY = outwardSign === 1 ? ay : ay - EXPANDER_SIZE;
  const cx = ax + EXPANDER_SIZE / 2 + PILL_GAP + pillWidth / 2;
  const cy = expY + EXPANDER_SIZE / 2;
  return { x: cx, y: cy };
}

function buildPlacedItems<TTheme extends CoreTheme>(
  layout: Pick<LayoutResult, 'nodes' | 'links' | 'direction'>,
  theme: TTheme,
  measurer: TextMeasurer,
  options: ImplexLayerOptions,
): {
  items: PlacedItem[];
  groups: ImplexDuplicateGroup[];
  groupCenters: Map<number, Point[]>;
} {
  const implexTheme = resolveImplexTheme(theme, options.theme);
  const groups = findDuplicateGroups(layout);
  const nodeById = new Map<string, LayoutNode>();
  for (const n of layout.nodes) nodeById.set(n.id, n);

  // Map primaryNodeId and entityId -> group index so pruned-slot pills share
  // the exact same number as their corresponding duplicate group badge.
  const indexByNodeAndEntity = new Map<string, number>();
  const indexByPrimaryNode = new Map<string, number>();
  const indexByPerson = new Map<string, number>();
  let nextIndex = groups.length + 1;

  for (const g of groups) {
    indexByPrimaryNode.set(g.primaryNodeId, g.index);
    indexByPerson.set(g.personId, g.index);
    if (g.coPartnerId) indexByPerson.set(g.coPartnerId, g.index);
    for (const occ of g.occurrences) {
      indexByNodeAndEntity.set(`${occ.nodeId}\0${g.personId}`, g.index);
      if (g.coPartnerId) {
        indexByNodeAndEntity.set(`${occ.nodeId}\0${g.coPartnerId}`, g.index);
      }
    }
  }

  const radius = implexTheme.implexBadgeRadius;
  const fontSize = implexTheme.implexBadgeFontSize;
  const height = radius * 2;
  const showPointers = options.showPointers ?? true;

  const items: PlacedItem[] = [];
  const groupCenters = new Map<number, Point[]>();
  const addGroupCenter = (idx: number, pt: Point) => {
    let arr = groupCenters.get(idx);
    if (!arr) {
      arr = [];
      groupCenters.set(idx, arr);
    }
    arr.push(pt);
  };

  // Track nodes that already get a pruned-slot jump pill for a group so we
  // don't double-badge the same duplicate node with both a pill and a corner stub.
  const pillCoveredNodeGroup = new Set<string>();

  // 1. Pruned-slot Fold & Jump pills (anchored at `expanderAnchors[slot]`).
  for (const node of layout.nodes) {
    if (!node.prunedSlots) continue;
    for (const slot of SLOTS) {
      const info: PrunedSlotInfo | undefined = node.prunedSlots[slot];
      if (!info || info.expanded) continue;

      let groupIndex =
        indexByNodeAndEntity.get(`${node.id}\0${info.entityId}`) ??
        indexByPerson.get(info.entityId) ??
        indexByPrimaryNode.get(info.targetNodeId);
      if (groupIndex === undefined) {
        groupIndex = nextIndex++;
        indexByPrimaryNode.set(info.targetNodeId, groupIndex);
      }

      const label = options.jumpLabel
        ? options.jumpLabel({
            index: groupIndex,
            targetNodeId: info.targetNodeId,
            entityId: info.entityId,
            slot,
          })
        : `↪ ${groupIndex}`;
      const width = measurePillWidth(
        label,
        radius,
        fontSize,
        theme.fontFamily,
        measurer,
      );
      const center = jumpPillCenter(
        node,
        slot,
        layout.direction,
        width,
        height,
      );

      items.push({
        kind: 'pill',
        groupIndex,
        entityId: info.entityId,
        fromNodeId: node.id,
        targetNodeId: info.targetNodeId,
        slot,
        isStub: true,
        label,
        cx: center.x,
        cy: center.y,
        width,
        height,
      });
      pillCoveredNodeGroup.add(`${node.id}\0${groupIndex}`);
      addGroupCenter(groupIndex, center);
    }
  }

  // 2. Corner badges for duplicate groups (primary copy + any duplicate copy
  // not already carrying a pruned-slot jump pill, e.g. `'expand'` mode or leaf
  // stubs with no hidden children/parents).
  const usedCornerOffsets = new Map<string, number>();

  for (const group of groups) {
    const primaryNode = nodeById.get(group.primaryNodeId);
    const primaryCenter = primaryNode
      ? badgeCenterForNode(primaryNode, group.personId, group.coPartnerId)
      : undefined;

    for (const occ of group.occurrences) {
      if (
        !occ.isPrimary &&
        pillCoveredNodeGroup.has(`${occ.nodeId}\0${group.index}`)
      ) {
        continue;
      }
      const node = nodeById.get(occ.nodeId);
      if (!node) continue;

      const isStub = !occ.isPrimary && node.duplicateOf !== undefined;
      const label = isStub ? `↪ ${group.index}` : String(group.index);
      const width = measurePillWidth(
        label,
        radius,
        fontSize,
        theme.fontFamily,
        measurer,
      );
      const base = badgeCenterForNode(node, group.personId, group.coPartnerId);
      const cornerKey = `${Math.round(base.x)},${Math.round(base.y)}`;
      const stackIdx = usedCornerOffsets.get(cornerKey) ?? 0;
      usedCornerOffsets.set(cornerKey, stackIdx + 1);
      const cx = base.x - stackIdx * (width + 3);
      const cy = base.y;

      // Determine jump target: stubs/duplicates jump to primary; primary jumps
      // to the first secondary occurrence.
      const peerOcc = occ.isPrimary
        ? group.occurrences.find((o) => o.nodeId !== occ.nodeId)
        : group.occurrences.find((o) => o.isPrimary);
      const targetNodeId = peerOcc?.nodeId ?? group.primaryNodeId;

      let pointerAngle: number | undefined;
      if (showPointers && peerOcc) {
        const peerNode = nodeById.get(peerOcc.nodeId);
        const peerPt = occ.isPrimary
          ? peerNode
            ? badgeCenterForNode(peerNode, group.personId, group.coPartnerId)
            : undefined
          : primaryCenter;
        if (peerPt && (group.occurrences.length === 2 || !occ.isPrimary)) {
          const dx = peerPt.x - cx;
          const dy = peerPt.y - cy;
          if (Math.hypot(dx, dy) > radius * 2) {
            pointerAngle = Math.atan2(dy, dx);
          }
        }
      }

      items.push({
        kind: 'badge',
        groupIndex: group.index,
        entityId: group.personId,
        fromNodeId: occ.nodeId,
        targetNodeId,
        isStub: !occ.isPrimary,
        label,
        cx,
        cy,
        width,
        height,
        pointerAngle,
      });
      addGroupCenter(group.index, { x: cx, y: cy });
    }
  }

  return { items, groups, groupCenters };
}

interface ImplexContainerState {
  onBadgeClick: ((info: ImplexBadgeClickInfo) => void) | undefined;
  showHoverArcs: boolean;
  elementToItem: WeakMap<Element, PlacedItem>;
  arcsByGroup: Map<number, SVGPathElement[]>;
  activeHoverGroup: number | null;
  onClick: (event: MouseEvent) => void;
  onKeyDown: (event: KeyboardEvent) => void;
  onMouseOver: (event: MouseEvent) => void;
  onMouseOut: (event: MouseEvent) => void;
}

/**
 * WeakMap-backed delegated listeners (matching `expander-renderer.ts`) so that
 * replacing a `createImplexLayer()` instance across `setConfig`/`patchConfig`
 * reuses the existing `<g>` cleanly without duplicate listener registration.
 */
const containerStates = new WeakMap<SVGGElement, ImplexContainerState>();

function setGroupArcVisibility(
  state: ImplexContainerState,
  groupIndex: number | null,
): void {
  if (state.activeHoverGroup === groupIndex) return;
  if (state.activeHoverGroup !== null) {
    for (const path of state.arcsByGroup.get(state.activeHoverGroup) ?? []) {
      path.style.display = 'none';
    }
  }
  state.activeHoverGroup = groupIndex;
  if (groupIndex !== null && state.showHoverArcs) {
    for (const path of state.arcsByGroup.get(groupIndex) ?? []) {
      path.style.display = '';
    }
  }
}

function getOrCreateContainerState(group: SVGGElement): ImplexContainerState {
  let state = containerStates.get(group);
  if (state) return state;

  const elementToItem = new WeakMap<Element, PlacedItem>();
  const arcsByGroup = new Map<number, SVGPathElement[]>();

  const findItem = (target: EventTarget | null): PlacedItem | undefined => {
    let cur = target instanceof Element ? target : null;
    while (cur && cur !== group) {
      const item = elementToItem.get(cur);
      if (item) return item;
      cur = cur.parentElement;
    }
    return undefined;
  };

  const stateObj: ImplexContainerState = {
    onBadgeClick: undefined,
    showHoverArcs: true,
    elementToItem,
    arcsByGroup,
    activeHoverGroup: null,
    onClick: (event: MouseEvent) => {
      const item = findItem(event.target);
      if (!item) return;
      event.stopPropagation();
      stateObj.onBadgeClick?.({
        index: item.groupIndex,
        entityId: item.entityId,
        fromNodeId: item.fromNodeId,
        targetNodeId: item.targetNodeId,
        ...(item.slot !== undefined ? { slot: item.slot } : {}),
        event,
      });
    },
    onKeyDown: (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat) return;
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const item = findItem(event.target);
      if (!item || !(event.target instanceof Element)) return;
      event.preventDefault();
      const Click =
        event.target.ownerDocument.defaultView?.MouseEvent ?? MouseEvent;
      event.target.dispatchEvent(
        new Click('click', {
          bubbles: true,
          cancelable: true,
          shiftKey: event.shiftKey,
          ctrlKey: event.ctrlKey,
          altKey: event.altKey,
          metaKey: event.metaKey,
        }),
      );
    },
    onMouseOver: (event: MouseEvent) => {
      const item = findItem(event.target);
      setGroupArcVisibility(stateObj, item ? item.groupIndex : null);
    },
    onMouseOut: (event: MouseEvent) => {
      const nextItem = findItem(event.relatedTarget);
      setGroupArcVisibility(stateObj, nextItem ? nextItem.groupIndex : null);
    },
  };

  group.addEventListener('click', stateObj.onClick);
  group.addEventListener('keydown', stateObj.onKeyDown);
  group.addEventListener('mouseover', stateObj.onMouseOver);
  group.addEventListener('mouseout', stateObj.onMouseOut);
  containerStates.set(group, stateObj);
  return stateObj;
}

/**
 * Creates a `'front'`-slot `Layer` that marks graphical duplicates (implex)
 * across both `implex: 'expand'` and `implex: 'prune'` modes:
 *
 * - In `'expand'` mode: draws numbered badges (`1`, `2`, ...) with optional
 *   directional pointers on all genuine duplicate occurrences (ignoring normal
 *   remarriage chains via union-find over `additionalMarriage` links).
 * - In `'prune'` mode: draws primary badges (`1`) on canonical copies and
 *   clickable Fold & Jump pills (`↪ 1`) beside pruned slots via
 *   `node.expanderAnchors[slot]` (plus corner badges on leaf stubs).
 * - Hovering any badge or pill reveals curved dashed connector arcs to all
 *   peer copies; clicking invokes `onBadgeClick` so the host can pan/highlight.
 */
export function createImplexLayer<TTheme extends CoreTheme = CoreTheme>(
  options: ImplexLayerOptions = {},
): Layer<TTheme> {
  const id = options.id ?? 'implex';
  const showHoverArcs = options.showHoverArcs ?? true;
  const softenStubs = options.softenStubs ?? true;

  return {
    id,
    slot: 'front',
    defaultTheme: DEFAULT_IMPLEX_THEME as unknown as Partial<TTheme>,

    getCss(scopeSelector, theme) {
      const t = resolveImplexTheme(theme, options.theme);
      const rules = [
        `${scopeSelector} .implex-badge, ${scopeSelector} .implex-pill { cursor: pointer; }`,
        `${scopeSelector} .implex-badge text, ${scopeSelector} .implex-pill text { pointer-events: none; user-select: none; font-family: ${theme.fontFamily}; font-size: ${t.implexBadgeFontSize}px; font-weight: 700; }`,
        `${scopeSelector} .implex-arc { pointer-events: none; fill: none; stroke: ${t.implexArcColor}; stroke-width: 1.8; stroke-dasharray: 4 3; opacity: 0.85; }`,
      ];
      if (softenStubs) {
        rules.push(
          `${scopeSelector} g.node.is-stub rect, ${scopeSelector} g.node.is-stub circle { stroke-dasharray: ${t.implexStubDash}; }`,
        );
      }
      return rules.join('\n');
    },

    getBounds(layout, { theme, measurer }): BoundingBox | null {
      const { items } = buildPlacedItems(layout, theme, measurer, options);
      if (items.length === 0) return null;

      const t = resolveImplexTheme(theme, options.theme);
      const pointerPad = (options.showPointers ?? true) ? 5 : 1;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      for (const item of items) {
        const x0 = item.cx - item.width / 2 - pointerPad;
        const y0 = item.cy - item.height / 2 - pointerPad;
        const x1 = item.cx + item.width / 2 + pointerPad;
        const y1 = item.cy + item.height / 2 + pointerPad;
        if (x0 < minX) minX = x0;
        if (y0 < minY) minY = y0;
        if (x1 > maxX) maxX = x1;
        if (y1 > maxY) maxY = y1;
      }

      const strokePad = Math.max(1, t.implexBadgeRadius * 0.15);
      return {
        x: minX - strokePad,
        y: minY - strokePad,
        width: maxX - minX + strokePad * 2,
        height: maxY - minY + strokePad * 2,
      };
    },

    render(ctx: LayerRenderContext<TTheme>) {
      const { group, layout, theme, measurer } = ctx;
      const doc = group.ownerDocument;
      const t = resolveImplexTheme(theme, options.theme);
      const cState = getOrCreateContainerState(group);
      cState.onBadgeClick = options.onBadgeClick;
      cState.showHoverArcs = showHoverArcs;
      cState.arcsByGroup.clear();
      cState.activeHoverGroup = null;

      while (group.firstChild) {
        group.removeChild(group.firstChild);
      }

      const { items, groupCenters } = buildPlacedItems(
        layout,
        theme,
        measurer,
        options,
      );
      if (items.length === 0) return;

      // Hidden hover connector arcs rendered underneath badges/pills so
      // badges stay crisp on top and standalone SVG exports remain clean.
      if (showHoverArcs) {
        const arcsG = doc.createElementNS(SVG_NS, 'g');
        arcsG.setAttribute('class', 'implex-arcs');
        for (const [idx, pts] of groupCenters.entries()) {
          if (pts.length < 2) continue;
          const origin = pts[0]!;
          const paths: SVGPathElement[] = [];
          for (let i = 1; i < pts.length; i++) {
            const peer = pts[i]!;
            const mx = (origin.x + peer.x) / 2;
            const dist = Math.hypot(peer.x - origin.x, peer.y - origin.y);
            const lift = Math.min(60, Math.max(18, dist * 0.18));
            const my = Math.min(origin.y, peer.y) - lift;
            const path = doc.createElementNS(SVG_NS, 'path');
            path.setAttribute('class', 'implex-arc');
            path.setAttribute('data-implex-group', String(idx));
            path.setAttribute(
              'd',
              `M ${origin.x} ${origin.y} Q ${mx} ${my} ${peer.x} ${peer.y}`,
            );
            path.setAttribute('fill', 'none');
            path.setAttribute('stroke', t.implexArcColor);
            path.setAttribute('stroke-width', '1.8');
            path.setAttribute('stroke-dasharray', '4 3');
            path.style.display = 'none';
            arcsG.appendChild(path);
            paths.push(path);
          }
          cState.arcsByGroup.set(idx, paths);
        }
        group.appendChild(arcsG);
      }

      const frag = doc.createDocumentFragment();
      const radius = t.implexBadgeRadius;

      for (const item of items) {
        const itemG = doc.createElementNS(SVG_NS, 'g');
        const cls = [
          item.kind === 'pill' ? 'implex-pill' : 'implex-badge',
          ...(item.isStub ? ['is-stub'] : ['is-primary']),
        ].join(' ');
        itemG.setAttribute('class', cls);
        itemG.setAttribute('data-implex-group', String(item.groupIndex));
        itemG.setAttribute('data-node-id', item.fromNodeId);
        itemG.setAttribute('data-target-node-id', item.targetNodeId);
        if (item.slot) itemG.setAttribute('data-slot', item.slot);
        itemG.setAttribute('transform', `translate(${item.cx}, ${item.cy})`);
        if (options.onBadgeClick) {
          itemG.setAttribute('role', 'button');
          itemG.setAttribute('tabindex', '0');
          itemG.setAttribute(
            'aria-label',
            item.isStub
              ? `Jump to duplicate ${item.groupIndex}`
              : `Duplicate ${item.groupIndex}`,
          );
        }

        const fill = item.isStub ? t.implexStubFill : t.implexBadgeFill;
        const stroke = item.isStub ? t.implexStubStroke : t.implexBadgeStroke;
        const textFill = item.isStub ? t.implexStubText : t.implexBadgeText;

        // Optional directional teardrop pointer behind the pill/circle
        if (item.pointerAngle !== undefined) {
          const deg = (item.pointerAngle * 180) / Math.PI;
          const ptr = doc.createElementNS(SVG_NS, 'path');
          const tip = radius + 4.5;
          const base = radius - 1;
          ptr.setAttribute('class', 'implex-pointer');
          ptr.setAttribute(
            'd',
            `M ${tip} 0 L ${base - 3} -3.8 L ${base - 3} 3.8 Z`,
          );
          ptr.setAttribute('transform', `rotate(${deg.toFixed(1)})`);
          ptr.setAttribute('fill', fill);
          ptr.setAttribute('stroke', stroke);
          ptr.setAttribute('stroke-width', '1');
          itemG.appendChild(ptr);
        }

        const rect = doc.createElementNS(SVG_NS, 'rect');
        rect.setAttribute('x', String(-item.width / 2));
        rect.setAttribute('y', String(-item.height / 2));
        rect.setAttribute('width', String(item.width));
        rect.setAttribute('height', String(item.height));
        rect.setAttribute('rx', String(radius));
        rect.setAttribute('ry', String(radius));
        rect.setAttribute('fill', fill);
        rect.setAttribute('stroke', stroke);
        rect.setAttribute('stroke-width', '1.4');
        itemG.appendChild(rect);

        const text = doc.createElementNS(SVG_NS, 'text');
        text.setAttribute('x', '0');
        text.setAttribute('y', String(t.implexBadgeFontSize * 0.35));
        text.setAttribute('text-anchor', 'middle');
        text.setAttribute('fill', textFill);
        text.setAttribute('font-size', String(t.implexBadgeFontSize));
        text.setAttribute('font-weight', '700');
        text.textContent = item.label;
        itemG.appendChild(text);

        cState.elementToItem.set(itemG, item);
        frag.appendChild(itemG);
      }

      group.appendChild(frag);
    },

    dispose({ group }) {
      const state = containerStates.get(group);
      if (!state) return;
      group.removeEventListener('click', state.onClick);
      group.removeEventListener('keydown', state.onKeyDown);
      group.removeEventListener('mouseover', state.onMouseOver);
      group.removeEventListener('mouseout', state.onMouseOut);
      containerStates.delete(group);
    },
  };
}
