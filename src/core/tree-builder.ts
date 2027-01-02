import type { IdGenerator } from './id-generator.js';
import type {
  ExpanderState,
  FamilyGraph,
  LayoutLink,
  Problem,
  PrunedSlotInfo,
  SizeNodeInput,
  Slot,
} from './types.js';

export interface BuiltTreeNode {
  id: string;
  rowId: string;
  generation: number;
  isRoot: boolean;
  indiId?: string | undefined;
  spouseId?: string | undefined;
  familyId?: string | undefined;
  expanders: Partial<Record<Slot, ExpanderState>>;
  children: BuiltTreeNode[];
  isDummyRoot?: boolean | undefined;
  duplicateOf?: string | undefined;
  prunedSlots?: Partial<Record<Slot, PrunedSlotInfo>> | undefined;
  /** Path-stable prefix (built from real entity IDs + slots) used when `implex === 'prune'`. */
  stablePath?: string | undefined;
}

/**
 * Tracks canonical occurrences across Stage 1 tree builders when
 * `ChartConfig.implex === 'prune'`. Omitted (`undefined`) on the default
 * `'expand'` path so there is zero overhead.
 */
export interface ImplexTracker {
  /** Family ID -> nodeId of the canonical occurrence owning expansion. */
  readonly seenFamilies: Map<string, string>;
  /** Person ID -> nodeId of the canonical occurrence (for remarried partners and unmarried individuals). */
  readonly seenPersons: Map<string, string>;
}

export function createImplexTracker(): ImplexTracker {
  return { seenFamilies: new Map(), seenPersons: new Map() };
}

export function setPrunedSlot(
  node: BuiltTreeNode,
  slot: Slot,
  info: PrunedSlotInfo,
): void {
  if (!node.prunedSlots) {
    node.prunedSlots = { [slot]: info };
  } else {
    node.prunedSlots[slot] = info;
  }
}

/**
 * Returns the nodes of a tree level by level, without the dummy root. This is
 * the order of the nodes of a layout.
 */
export function collectBfsNodes(root: BuiltTreeNode | null): BuiltTreeNode[] {
  if (!root) return [];
  const result: BuiltTreeNode[] = [];
  const queue: BuiltTreeNode[] = [root];
  // Read with an index: Array.shift() is linear on large arrays.
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i]!;
    if (!cur.isDummyRoot) {
      result.push(cur);
    }
    for (const child of cur.children) {
      queue.push(child);
    }
  }
  return result;
}

export function toSizeInput(node: BuiltTreeNode): SizeNodeInput {
  return {
    nodeId: node.id,
    rowId: node.rowId,
    generation: node.generation,
    isRoot: node.isRoot,
    ...(node.indiId !== undefined ? { indiId: node.indiId } : {}),
    ...(node.spouseId !== undefined ? { spouseId: node.spouseId } : {}),
    ...(node.familyId !== undefined ? { familyId: node.familyId } : {}),
  };
}

/**
 * The id of a link between two nodes: the length of the first node id, the
 * id itself, a sign for the kind of link, and the second node id. No two
 * links of a layout share an id, whatever the ids of the people and families
 * are: node ids are unique, the length tells where the first one ends (ids
 * may contain any character, and the id generator adds `:1`, `:2` to
 * copies), and the sign tells the kinds apart.
 */
function linkId(fromNodeId: string, sign: '>' | '=', toNodeId: string): string {
  return `${fromNodeId.length}:${fromNodeId}${sign}${toNodeId}`;
}

/** The id of the link from a parent node to the node of a child. */
export function parentChildLinkId(
  fromNodeId: string,
  toNodeId: string,
): string {
  return linkId(fromNodeId, '>', toNodeId);
}

/**
 * The id of the link between two marriages of one person. It names both
 * nodes, so that a node with several such links (a remarried ancestor couple
 * in `relatives`) gives each a different id.
 */
export function additionalMarriageLinkId(
  fromNodeId: string,
  toNodeId: string,
): string {
  return linkId(fromNodeId, '=', toNodeId);
}

export interface NodeBudget {
  count: number;
  limit: number;
  reached: boolean;
}

export function normalizeMaxNodes(
  limit: number | undefined,
): number | undefined {
  if (limit === undefined || Number.isNaN(limit) || limit === Infinity) {
    return undefined;
  }
  return Math.max(0, Math.floor(limit));
}

export function createNodeBudget(
  maxNodes: number | undefined,
): NodeBudget | undefined {
  const limit = normalizeMaxNodes(maxNodes);
  return limit !== undefined ? { count: 0, limit, reached: false } : undefined;
}

export function tryConsumeNodeBudget(
  budget: NodeBudget | undefined,
  problems: Problem[],
): boolean {
  if (!budget) return true;
  if (budget.count >= budget.limit) {
    if (!budget.reached) {
      budget.reached = true;
      problems.push({
        code: 'NODE_LIMIT_REACHED',
        message: `Node limit of ${budget.limit} reached; remaining branches were truncated.`,
      });
    }
    return false;
  }
  budget.count++;
  return true;
}

export interface AncestorBuildOptions {
  graph: FamilyGraph;
  rootSpec:
    | { kind: 'person'; personId: string }
    | {
        kind: 'family';
        familyId: string;
        swapPartners?: boolean | undefined;
        omitSpouseAncestors?: boolean | undefined;
      };
  baseGeneration: number;
  maxGenerations?: number | undefined;
  maxNodes?: number | undefined;
  nodeBudget?: NodeBudget | undefined;
  /** True when `rootNodeId` is shared with a descendant tree that already counted it. */
  rootAlreadyCounted?: boolean | undefined;
  collapsed?: ReadonlySet<`${string}:${Slot}`> | undefined;
  expanded?: ReadonlySet<string> | undefined;
  implexTracker?: ImplexTracker | undefined;
  retainParentlessFamilies?: boolean | undefined;
  idGenerator: IdGenerator;
  /**
   * The id of the root node, if it has one already (the node is also the
   * root of a descendant tree). Otherwise the id generator gives it one.
   */
  rootNodeId?: string | undefined;
  rowPrefix: string;
  problems: Problem[];
}

export interface AncestorMarriageSeed {
  familyId: string;
  indiId?: string | undefined;
  spouseId?: string | undefined;
  isPrimary?: boolean | undefined;
  /** The id of the node, if it has one already; else it is generated. */
  nodeId?: string | undefined;
}

export interface DescendantBuildOptions {
  /** The direct line is drawn separately in relatives blocks. */
  hiddenChildId?: string;
  graph: FamilyGraph;
  rootSpec:
    | { kind: 'person'; personId: string }
    | { kind: 'customRoots'; roots: AncestorMarriageSeed[] };
  baseGeneration: number;
  maxGenerations?: number | undefined;
  maxNodes?: number | undefined;
  nodeBudget?: NodeBudget | undefined;
  /** True when the primary seed of `customRoots` was already counted in the ancestor skeleton. */
  primaryAlreadyCounted?: boolean | undefined;
  collapsed?: ReadonlySet<`${string}:${Slot}`> | undefined;
  expanded?: ReadonlySet<string> | undefined;
  implexTracker?: ImplexTracker | undefined;
  rootStablePath?: string | undefined;
  idGenerator: IdGenerator;
  rowPrefix: string;
  markIsRoot: boolean;
  problems: Problem[];
}

/**
 * The builders walk a tree with a stack, and know the people and families on
 * the way from the root to the item they work on (the path), to find cycles.
 * There is one set for the path, not one per item (a copy per item takes
 * time and memory by the square of the depth): an item names the keys it
 * adds to the path, and an `ExitItem` below its children on the stack takes
 * them out again when the walk has left the item.
 */
interface ExitItem {
  exitKeys: readonly string[];
}

interface AncestorStackItem {
  node: BuiltTreeNode;
  familyId: string;
  depth: number;
  swapPartners?: boolean | undefined;
  omitSpouseAncestors?: boolean | undefined;
  pathKeys: readonly string[];
}

interface DescendantStackItem {
  node: BuiltTreeNode;
  familyId: string;
  depth: number;
  pathKeys: readonly string[];
}

interface PathLink {
  readonly key: string;
  readonly prev: PathLink | null;
}

function hasPathKey(link: PathLink | null, key: string): boolean {
  for (let cur = link; cur !== null; cur = cur.prev) {
    if (cur.key === key) return true;
  }
  return false;
}

function pushPathKey(prev: PathLink | null, key: string): PathLink {
  return { key, prev };
}

/**
 * Lazily checks whether `familyId` has at least one valid child (other than
 * `hiddenChildId`) that does not close a cycle on `activePath`. Stops at the
 * first match without traversing deeper.
 */
export function hasValidNonCyclicChild(
  graph: FamilyGraph,
  familyId: string,
  hiddenChildId: string | undefined,
  activePath: ReadonlySet<string> | undefined,
  problems: Problem[],
): boolean {
  for (const childId of getValidChildren(
    graph,
    familyId,
    problems,
    hiddenChildId,
  )) {
    if (activePath?.has(`p:${childId}`)) continue;
    return true;
  }
  return false;
}

/**
 * Takes the next item off the stack and brings the path up to date: the path
 * then leads to the item, the item included. Returns nothing when the walk
 * is over.
 */
function nextStackItem<T extends { pathKeys: readonly string[] }>(
  stack: Array<T | ExitItem>,
  activePath: Set<string>,
): T | undefined {
  for (;;) {
    const item = stack.pop();
    if (item === undefined) return undefined;
    if ('exitKeys' in item) {
      for (const key of item.exitKeys) activePath.delete(key);
      continue;
    }
    // No key is on the path already: that was checked before the item was
    // put on the stack, and the path is the same now as it was then.
    for (const key of item.pathKeys) activePath.add(key);
    stack.push({ exitKeys: item.pathKeys });
    return item;
  }
}

export function normalizeMaxGenerations(
  limit: number | undefined,
): number | undefined {
  if (limit === undefined || Number.isNaN(limit) || limit === Infinity) {
    return undefined;
  }
  return Math.max(0, Math.floor(limit));
}

export function normalizeBaseGeneration(
  baseGeneration: number | undefined,
): number {
  if (typeof baseGeneration !== 'number' || !Number.isFinite(baseGeneration)) {
    return 0;
  }
  return Object.is(baseGeneration, -0) ? 0 : baseGeneration;
}

function getValidPartners(
  graph: FamilyGraph,
  familyId: string,
  problems: Problem[],
): [string | null, string | null] {
  const [rawFather, rawMother] = graph.getFamilyPartners(familyId);
  let father = rawFather;
  let mother = rawMother;
  if (father && !graph.hasPerson(father)) {
    problems.push({
      code: 'MISSING_PERSON',
      message: `Family "${familyId}" references missing partner "${father}".`,
      entityId: father,
    });
    father = null;
  }
  if (mother && !graph.hasPerson(mother)) {
    problems.push({
      code: 'MISSING_PERSON',
      message: `Family "${familyId}" references missing partner "${mother}".`,
      entityId: mother,
    });
    mother = null;
  }
  if (father && mother === father) {
    mother = null;
  }
  return [father, mother];
}

function* getValidChildren(
  graph: FamilyGraph,
  familyId: string,
  problems: Problem[],
  hiddenChildId?: string,
): Generator<string> {
  const seen = new Set<string>();
  for (const childId of graph.getFamilyChildren(familyId)) {
    if (childId === hiddenChildId || seen.has(childId)) continue;
    seen.add(childId);
    if (!graph.hasPerson(childId)) {
      problems.push({
        code: 'MISSING_PERSON',
        message: `Family "${familyId}" references missing child "${childId}".`,
        entityId: childId,
      });
      continue;
    }
    yield childId;
  }
}

function shouldKeepParentFamily(
  graph: FamilyGraph,
  personId: string,
  famc: string,
  retainParentlessFamilies: boolean,
  problems: Problem[],
): boolean {
  if (!graph.hasFamily(famc)) {
    problems.push({
      code: 'MISSING_FAMILY',
      message: `Person "${personId}" references missing parent family "${famc}".`,
      entityId: famc,
    });
    return false;
  }
  const [father, mother] = getValidPartners(graph, famc, problems);
  if (father || mother) {
    return true;
  }
  if (!retainParentlessFamilies) {
    return false;
  }
  const [, second] = getValidChildren(graph, famc, []);
  return second !== undefined;
}

/**
 * Builds an ancestor hierarchy (Stage 1) matching Topola 3's traversal and
 * duplicate-ID assignment order while adding cycle and missing-ref safety.
 */
export function buildAncestorTree(options: AncestorBuildOptions): {
  root: BuiltTreeNode | null;
  nodes: BuiltTreeNode[];
  links: LayoutLink[];
} {
  if (options.implexTracker) {
    return buildAncestorTreeWithImplex(options, options.implexTracker);
  }
  const {
    graph,
    rootSpec,
    collapsed,
    retainParentlessFamilies = false,
    idGenerator,
    rowPrefix,
    problems,
  } = options;
  const baseGeneration = normalizeBaseGeneration(options.baseGeneration);
  const maxGenerations = normalizeMaxGenerations(options.maxGenerations);
  const budget = options.nodeBudget ?? createNodeBudget(options.maxNodes);

  const nodes: BuiltTreeNode[] = [];
  const links: LayoutLink[] = [];
  const stack: Array<AncestorStackItem | ExitItem> = [];
  // The people and families from the root to the item that is worked on.
  const activePath = new Set<string>();

  /**
   * Adds the parent family of a person of `node` above the node, unless it
   * is missing, on the path already (a cycle), beyond the generation limit,
   * beyond `maxNodes`, or collapsed. Returns the new node.
   */
  const climb = (
    node: BuiltTreeNode,
    personId: string,
    slot: 'indiParents' | 'spouseParents',
    depth: number,
  ): BuiltTreeNode | undefined => {
    const famc = graph.getPersonParentFamily(personId);
    if (
      !famc ||
      !shouldKeepParentFamily(
        graph,
        personId,
        famc,
        retainParentlessFamilies,
        problems,
      )
    ) {
      return undefined;
    }
    if (activePath.has(`f:${famc}`) || activePath.has(`p:${personId}`)) {
      problems.push({
        code: 'CYCLE_DETECTED',
        message: `Cycle detected while climbing ancestors of "${personId}" via "${famc}".`,
        entityId: famc,
      });
      return undefined;
    }
    if (maxGenerations !== undefined && !(depth + 1 <= maxGenerations)) {
      return undefined;
    }
    if (collapsed?.has(`${node.id}:${slot}`)) {
      node.expanders[slot] = 'plus';
      return undefined;
    }
    if (!tryConsumeNodeBudget(budget, problems)) {
      return undefined;
    }
    const parentNodeId = idGenerator.getId(famc);
    node.expanders[slot] = 'minus';
    const parentNode: BuiltTreeNode = {
      id: parentNodeId,
      rowId: `${rowPrefix}:${-(depth + 1)}`,
      generation: baseGeneration - (depth + 1),
      isRoot: false,
      familyId: famc,
      expanders: {},
      children: [],
    };
    links.push({
      id: parentChildLinkId(parentNodeId, node.id),
      kind: 'parentChild',
      fromNodeId: parentNodeId,
      fromSlot: 'children',
      toNodeId: node.id,
      toSlot: slot,
      childIndiId: personId,
    });
    stack.push({
      node: parentNode,
      familyId: famc,
      depth: depth + 1,
      pathKeys: [`p:${personId}`, `f:${famc}`],
    });
    return parentNode;
  };

  let root: BuiltTreeNode;

  if (rootSpec.kind === 'person') {
    const { personId } = rootSpec;
    if (!graph.hasPerson(personId)) {
      problems.push({
        code: 'MISSING_START_PERSON',
        message: `Start person "${personId}" was not found in graph.`,
        entityId: personId,
      });
      return { root: null, nodes: [], links: [] };
    }
    if (
      !options.rootAlreadyCounted &&
      !tryConsumeNodeBudget(budget, problems)
    ) {
      return { root: null, nodes: [], links: [] };
    }
    root = {
      id: options.rootNodeId ?? idGenerator.getId(personId),
      rowId: `${rowPrefix}:0`,
      generation: baseGeneration,
      isRoot: true,
      indiId: personId,
      expanders: {},
      children: [],
    };
    nodes.push(root);

    const parentNode = climb(root, personId, 'indiParents', 0);
    if (parentNode) root.children.push(parentNode);
  } else {
    const { familyId, swapPartners, omitSpouseAncestors } = rootSpec;
    if (!graph.hasFamily(familyId)) {
      problems.push({
        code: 'MISSING_FAMILY',
        message: `Root family "${familyId}" was not found in graph.`,
        entityId: familyId,
      });
      return { root: null, nodes: [], links: [] };
    }
    if (
      !options.rootAlreadyCounted &&
      !tryConsumeNodeBudget(budget, problems)
    ) {
      return { root: null, nodes: [], links: [] };
    }
    root = {
      id: options.rootNodeId ?? idGenerator.getId(familyId),
      rowId: `${rowPrefix}:0`,
      generation: baseGeneration,
      isRoot: true,
      familyId,
      expanders: {},
      children: [],
    };
    stack.push({
      node: root,
      familyId,
      depth: 0,
      swapPartners,
      omitSpouseAncestors,
      pathKeys: [`f:${familyId}`],
    });
  }

  for (;;) {
    const item = nextStackItem(stack, activePath);
    if (!item) break;
    const { node, familyId, depth, swapPartners, omitSpouseAncestors } = item;
    if (!graph.hasFamily(familyId)) {
      continue;
    }

    const [rawFather, rawMother] = getValidPartners(graph, familyId, problems);
    const [indiPartner, spousePartner] = swapPartners
      ? [rawMother, rawFather]
      : [rawFather, rawMother];

    if (!indiPartner && !spousePartner) {
      if (retainParentlessFamilies) {
        const [, second] = getValidChildren(graph, familyId, []);
        if (second !== undefined) {
          nodes.push(node);
        }
      }
      continue;
    }

    if (indiPartner) node.indiId = indiPartner;
    if (spousePartner) node.spouseId = spousePartner;
    nodes.push(node);

    // Match Topola 3's exact IdGenerator & LIFO stack order:
    // 1) Process spouse (mother) first (allocates ID first, pushed onto stack first -> popped second / right child)
    // 2) Process indi (father) second (allocates ID second, pushed onto stack second -> popped first / left child)
    const spouseChildNode =
      spousePartner && !omitSpouseAncestors
        ? climb(node, spousePartner, 'spouseParents', depth)
        : undefined;
    const indiChildNode = indiPartner
      ? climb(node, indiPartner, 'indiParents', depth)
      : undefined;

    // Left child is indiParents, right child is spouseParents
    if (indiChildNode) node.children.push(indiChildNode);
    if (spouseChildNode) node.children.push(spouseChildNode);
  }

  return { root, nodes, links };
}

interface AncestorBfsItem {
  node: BuiltTreeNode;
  familyId: string;
  depth: number;
  swapPartners?: boolean | undefined;
  omitSpouseAncestors?: boolean | undefined;
  path: PathLink | null;
  stablePath: string;
}

/**
 * FIFO BFS ancestor builder used when `implex === 'prune'`. Expanding level by
 * level ensures the shallowest occurrence of a repeated ancestor couple or
 * remarried individual always claims the canonical slot regardless of partner
 * order.
 */
function buildAncestorTreeWithImplex(
  options: AncestorBuildOptions,
  tracker: ImplexTracker,
): {
  root: BuiltTreeNode | null;
  nodes: BuiltTreeNode[];
  links: LayoutLink[];
} {
  const {
    graph,
    rootSpec,
    collapsed,
    expanded,
    retainParentlessFamilies = false,
    idGenerator,
    rowPrefix,
    problems,
  } = options;
  const baseGeneration = normalizeBaseGeneration(options.baseGeneration);
  const maxGenerations = normalizeMaxGenerations(options.maxGenerations);
  const budget = options.nodeBudget ?? createNodeBudget(options.maxNodes);

  const nodes: BuiltTreeNode[] = [];
  const links: LayoutLink[] = [];
  const queue: AncestorBfsItem[] = [];

  const hasValidParent = (personId: string, path: PathLink | null): boolean => {
    const famc = graph.getPersonParentFamily(personId);
    if (
      !famc ||
      !shouldKeepParentFamily(
        graph,
        personId,
        famc,
        retainParentlessFamilies,
        problems,
      )
    ) {
      return false;
    }
    return !hasPathKey(path, `f:${famc}`) && !hasPathKey(path, `p:${personId}`);
  };

  const climb = (
    node: BuiltTreeNode,
    personId: string,
    slot: 'indiParents' | 'spouseParents',
    depth: number,
    path: PathLink | null,
    nodeStablePath: string,
    forceExpand = false,
  ): BuiltTreeNode | undefined => {
    const famc = graph.getPersonParentFamily(personId);
    if (
      !famc ||
      !shouldKeepParentFamily(
        graph,
        personId,
        famc,
        retainParentlessFamilies,
        problems,
      )
    ) {
      return undefined;
    }
    if (hasPathKey(path, `f:${famc}`) || hasPathKey(path, `p:${personId}`)) {
      problems.push({
        code: 'CYCLE_DETECTED',
        message: `Cycle detected while climbing ancestors of "${personId}" via "${famc}".`,
        entityId: famc,
      });
      return undefined;
    }
    if (maxGenerations !== undefined && !(depth + 1 <= maxGenerations)) {
      return undefined;
    }
    if (collapsed?.has(`${node.id}:${slot}`)) {
      node.expanders[slot] = 'plus';
      return undefined;
    }

    // Remarried shared partner: `node` itself is a distinct marriage, while
    // `personId` already appeared as a partner on `seenPersonOwner`. Prune
    // only this partner's parent slot so the other partner can climb freely.
    const seenPersonOwner = tracker.seenPersons.get(personId);
    if (
      !forceExpand &&
      node.duplicateOf === undefined &&
      seenPersonOwner !== undefined &&
      seenPersonOwner !== node.id
    ) {
      const slotStableKey = `${nodeStablePath}:${slot}`;
      if (!expanded?.has(slotStableKey)) {
        setPrunedSlot(node, slot, {
          targetNodeId: seenPersonOwner,
          entityId: personId,
          stableKey: slotStableKey,
        });
        node.expanders[slot] = 'plus';
        return undefined;
      }
      setPrunedSlot(node, slot, {
        targetNodeId: seenPersonOwner,
        entityId: personId,
        stableKey: slotStableKey,
        expanded: true,
      });
      // Force-expanding this remarried partner's parent family directly
      // creates the parent node even if `famc` is already in `seenFamilies`.
      return admitParentNode(
        node,
        personId,
        famc,
        slot,
        depth,
        path,
        nodeStablePath,
        true,
      );
    }

    return admitParentNode(
      node,
      personId,
      famc,
      slot,
      depth,
      path,
      nodeStablePath,
      forceExpand,
    );
  };

  const admitParentNode = (
    node: BuiltTreeNode,
    personId: string,
    famc: string,
    slot: 'indiParents' | 'spouseParents',
    depth: number,
    path: PathLink | null,
    nodeStablePath: string,
    forceExpand: boolean,
  ): BuiltTreeNode | undefined => {
    if (!tryConsumeNodeBudget(budget, problems)) {
      return undefined;
    }
    const parentNodeId = idGenerator.getId(famc);
    const parentStablePath = `${nodeStablePath}>${slot}:${famc}`;
    node.expanders[slot] = 'minus';
    const parentPath = pushPathKey(
      pushPathKey(path, `p:${personId}`),
      `f:${famc}`,
    );

    const seenFamOwner = tracker.seenFamilies.get(famc);
    if (!forceExpand && seenFamOwner !== undefined) {
      // Repeated ancestor couple: emit a stub box so the local branch stays
      // readable, and prune parent climbing on its partners unless individually
      // force-expanded via `ViewState.expanded`.
      const [father, mother] = getValidPartners(graph, famc, problems);
      const stubNode: BuiltTreeNode = {
        id: parentNodeId,
        rowId: `${rowPrefix}:${-(depth + 1)}`,
        generation: baseGeneration - (depth + 1),
        isRoot: false,
        ...(father ? { indiId: father } : {}),
        ...(mother ? { spouseId: mother } : {}),
        familyId: famc,
        expanders: {},
        children: [],
        duplicateOf: seenFamOwner,
        stablePath: parentStablePath,
      };
      links.push({
        id: parentChildLinkId(parentNodeId, node.id),
        kind: 'parentChild',
        fromNodeId: parentNodeId,
        fromSlot: 'children',
        toNodeId: node.id,
        toSlot: slot,
        childIndiId: personId,
      });
      nodes.push(stubNode);

      if (maxGenerations === undefined || depth + 2 <= maxGenerations) {
        const partnerChecks: Array<
          [string | null, 'indiParents' | 'spouseParents']
        > = [
          [father, 'indiParents'],
          [mother, 'spouseParents'],
        ];
        for (const [partnerId, subSlot] of partnerChecks) {
          if (!partnerId || !hasValidParent(partnerId, parentPath)) continue;
          const subKey = `${parentStablePath}:${subSlot}`;
          if (expanded?.has(subKey)) {
            setPrunedSlot(stubNode, subSlot, {
              targetNodeId: seenFamOwner,
              entityId: partnerId,
              stableKey: subKey,
              expanded: true,
            });
            const grandParent = climb(
              stubNode,
              partnerId,
              subSlot,
              depth + 1,
              parentPath,
              parentStablePath,
              true,
            );
            if (grandParent) stubNode.children.push(grandParent);
          } else {
            setPrunedSlot(stubNode, subSlot, {
              targetNodeId: seenFamOwner,
              entityId: partnerId,
              stableKey: subKey,
            });
            stubNode.expanders[subSlot] = 'plus';
          }
        }
      }
      return stubNode;
    }

    // Canonical (shallowest) occurrence: claim `famc` immediately at admission
    // so any later occurrence at the same or deeper depth becomes a stub.
    if (!forceExpand && seenFamOwner === undefined) {
      tracker.seenFamilies.set(famc, parentNodeId);
    }
    const parentNode: BuiltTreeNode = {
      id: parentNodeId,
      rowId: `${rowPrefix}:${-(depth + 1)}`,
      generation: baseGeneration - (depth + 1),
      isRoot: false,
      familyId: famc,
      expanders: {},
      children: [],
      ...(seenFamOwner !== undefined ? { duplicateOf: seenFamOwner } : {}),
      stablePath: parentStablePath,
    };
    links.push({
      id: parentChildLinkId(parentNodeId, node.id),
      kind: 'parentChild',
      fromNodeId: parentNodeId,
      fromSlot: 'children',
      toNodeId: node.id,
      toSlot: slot,
      childIndiId: personId,
    });
    queue.push({
      node: parentNode,
      familyId: famc,
      depth: depth + 1,
      path: parentPath,
      stablePath: parentStablePath,
    });
    return parentNode;
  };

  let root: BuiltTreeNode;

  if (rootSpec.kind === 'person') {
    const { personId } = rootSpec;
    if (!graph.hasPerson(personId)) {
      problems.push({
        code: 'MISSING_START_PERSON',
        message: `Start person "${personId}" was not found in graph.`,
        entityId: personId,
      });
      return { root: null, nodes: [], links: [] };
    }
    if (
      !options.rootAlreadyCounted &&
      !tryConsumeNodeBudget(budget, problems)
    ) {
      return { root: null, nodes: [], links: [] };
    }
    const rootStablePath = `anc:${personId}`;
    root = {
      id: options.rootNodeId ?? idGenerator.getId(personId),
      rowId: `${rowPrefix}:0`,
      generation: baseGeneration,
      isRoot: true,
      indiId: personId,
      expanders: {},
      children: [],
      stablePath: rootStablePath,
    };
    if (!tracker.seenPersons.has(personId)) {
      tracker.seenPersons.set(personId, root.id);
    }
    nodes.push(root);

    const parentNode = climb(
      root,
      personId,
      'indiParents',
      0,
      null,
      rootStablePath,
    );
    if (parentNode) root.children.push(parentNode);
  } else {
    const { familyId, swapPartners, omitSpouseAncestors } = rootSpec;
    if (!graph.hasFamily(familyId)) {
      problems.push({
        code: 'MISSING_FAMILY',
        message: `Root family "${familyId}" was not found in graph.`,
        entityId: familyId,
      });
      return { root: null, nodes: [], links: [] };
    }
    if (
      !options.rootAlreadyCounted &&
      !tryConsumeNodeBudget(budget, problems)
    ) {
      return { root: null, nodes: [], links: [] };
    }
    const rootStablePath = `anc:${familyId}`;
    root = {
      id: options.rootNodeId ?? idGenerator.getId(familyId),
      rowId: `${rowPrefix}:0`,
      generation: baseGeneration,
      isRoot: true,
      familyId,
      expanders: {},
      children: [],
      stablePath: rootStablePath,
    };
    if (!tracker.seenFamilies.has(familyId)) {
      tracker.seenFamilies.set(familyId, root.id);
    }
    queue.push({
      node: root,
      familyId,
      depth: 0,
      swapPartners,
      omitSpouseAncestors,
      path: pushPathKey(null, `f:${familyId}`),
      stablePath: rootStablePath,
    });
  }

  for (let head = 0; head < queue.length; head++) {
    const item = queue[head]!;
    const {
      node,
      familyId,
      depth,
      swapPartners,
      omitSpouseAncestors,
      path,
      stablePath,
    } = item;
    if (!graph.hasFamily(familyId)) {
      continue;
    }

    const [rawFather, rawMother] = getValidPartners(graph, familyId, problems);
    const [indiPartner, spousePartner] = swapPartners
      ? [rawMother, rawFather]
      : [rawFather, rawMother];

    if (!indiPartner && !spousePartner) {
      if (retainParentlessFamilies) {
        const [, second] = getValidChildren(graph, familyId, []);
        if (second !== undefined) {
          nodes.push(node);
        }
      }
      continue;
    }

    if (indiPartner) node.indiId = indiPartner;
    if (spousePartner) node.spouseId = spousePartner;
    nodes.push(node);

    // Record partners on the canonical node before climbing so a remarried
    // ancestor at the same or deeper depth sees the canonical owner even if
    // this node's own parent expander is collapsed.
    if (indiPartner && !tracker.seenPersons.has(indiPartner)) {
      tracker.seenPersons.set(indiPartner, node.id);
    }
    if (spousePartner && !tracker.seenPersons.has(spousePartner)) {
      tracker.seenPersons.set(spousePartner, node.id);
    }

    // In BFS mode, climb left-to-right (indiParents then spouseParents) so
    // equal-depth duplicates deterministically keep the left branch canonical.
    const indiChildNode = indiPartner
      ? climb(node, indiPartner, 'indiParents', depth, path, stablePath)
      : undefined;
    const spouseChildNode =
      spousePartner && !omitSpouseAncestors
        ? climb(node, spousePartner, 'spouseParents', depth, path, stablePath)
        : undefined;

    if (indiChildNode) node.children.push(indiChildNode);
    if (spouseChildNode) node.children.push(spouseChildNode);
  }

  return { root, nodes, links };
}

export function getSpouseOfPerson(
  graph: FamilyGraph,
  personId: string,
  familyId: string,
  problems: Problem[],
): string | undefined {
  const [father, mother] = getValidPartners(graph, familyId, problems);
  if (father === personId) return mother ?? undefined;
  if (mother === personId) return father ?? undefined;
  return undefined;
}

/**
 * Returns the spouse families of a person that exist and have the person as
 * a partner, each of them once. The others are reported as problems.
 */
export function* getValidSpouseFamilies(
  graph: FamilyGraph,
  personId: string,
  problems: Problem[],
): Generator<string> {
  const seen = new Set<string>();
  for (const famId of graph.getPersonSpouseFamilies(personId)) {
    if (seen.has(famId)) continue;
    seen.add(famId);
    if (!graph.hasFamily(famId)) {
      problems.push({
        code: 'MISSING_FAMILY',
        message: `Person "${personId}" references missing spouse family "${famId}".`,
        entityId: famId,
      });
      continue;
    }
    const [father, mother] = graph.getFamilyPartners(famId);
    if (father !== personId && mother !== personId) {
      problems.push({
        code: 'ASYMMETRIC_SPOUSE_LINK',
        message: `Person "${personId}" references spouse family "${famId}", which does not have the person as a partner.`,
        entityId: famId,
      });
      continue;
    }
    yield famId;
  }
}

function* createPersonMarriageNodes(
  graph: FamilyGraph,
  personId: string,
  rowId: string,
  generation: number,
  isRoot: boolean,
  problems: Problem[],
): Generator<BuiltTreeNode> {
  let married = false;
  for (const familyId of getValidSpouseFamilies(graph, personId, problems)) {
    married = true;
    const spouseId = getSpouseOfPerson(graph, personId, familyId, problems);
    yield {
      id: familyId,
      rowId,
      generation,
      isRoot,
      indiId: personId,
      ...(spouseId !== undefined ? { spouseId } : {}),
      familyId,
      expanders: {},
      children: [],
    };
  }
  if (!married)
    yield {
      id: personId,
      rowId,
      generation,
      isRoot,
      indiId: personId,
      expanders: {},
      children: [],
    };
}

/**
 * Builds a descendant hierarchy (Stage 1), wrapping multi-marriage roots in an
 * internal dummy root and emitting explicit `additionalMarriage` links.
 */
export function buildDescendantTree(options: DescendantBuildOptions): {
  hierarchyRoot: BuiltTreeNode | null;
  primaryRootNode: BuiltTreeNode | null;
  nodes: BuiltTreeNode[];
  links: LayoutLink[];
} {
  const {
    graph,
    rootSpec,
    collapsed,
    expanded,
    implexTracker,
    rootStablePath,
    idGenerator,
    rowPrefix,
    markIsRoot,
    problems,
  } = options;
  const baseGeneration = normalizeBaseGeneration(options.baseGeneration);
  const maxGenerations = normalizeMaxGenerations(options.maxGenerations);
  const budget = options.nodeBudget ?? createNodeBudget(options.maxNodes);

  const nodes: BuiltTreeNode[] = [];
  const links: LayoutLink[] = [];
  let rootNodes: BuiltTreeNode[];
  let primaryRootNode: BuiltTreeNode | null = null;

  if (rootSpec.kind === 'person') {
    const { personId } = rootSpec;
    if (!graph.hasPerson(personId)) {
      problems.push({
        code: 'MISSING_START_PERSON',
        message: `Start person "${personId}" was not found in graph.`,
        entityId: personId,
      });
      return {
        hierarchyRoot: null,
        primaryRootNode: null,
        nodes: [],
        links: [],
      };
    }

    const candidateRoots = createPersonMarriageNodes(
      graph,
      personId,
      `${rowPrefix}:0`,
      baseGeneration,
      markIsRoot,
      problems,
    );
    rootNodes = [];
    for (const rn of candidateRoots) {
      if (!tryConsumeNodeBudget(budget, problems)) break;
      rn.id = idGenerator.getId(rn.id);
      if (implexTracker) {
        rn.stablePath = `desc:${rn.familyId ?? rn.indiId ?? rn.id}`;
        if (rn.familyId && !implexTracker.seenFamilies.has(rn.familyId)) {
          implexTracker.seenFamilies.set(rn.familyId, rn.id);
        }
        if (rn.indiId && !implexTracker.seenPersons.has(rn.indiId)) {
          implexTracker.seenPersons.set(rn.indiId, rn.id);
        }
        if (rn.spouseId && !implexTracker.seenPersons.has(rn.spouseId)) {
          implexTracker.seenPersons.set(rn.spouseId, rn.id);
        }
      }
      rootNodes.push(rn);
    }
    if (rootNodes.length === 0) {
      return {
        hierarchyRoot: null,
        primaryRootNode: null,
        nodes: [],
        links: [],
      };
    }
    primaryRootNode = rootNodes[0] ?? null;

    for (let i = 1; i < rootNodes.length; i++) {
      const curr = rootNodes[i]!;
      const prev = rootNodes[i - 1]!;
      links.push({
        id: additionalMarriageLinkId(curr.id, prev.id),
        kind: 'additionalMarriage',
        fromNodeId: curr.id,
        fromSlot: 'indiParents',
        toNodeId: prev.id,
        toSlot: 'indiParents',
      });
    }
  } else {
    if (rootSpec.roots.length === 0) {
      return {
        hierarchyRoot: null,
        primaryRootNode: null,
        nodes: [],
        links: [],
      };
    }
    rootNodes = [];
    for (const seed of rootSpec.roots) {
      const alreadyCounted = Boolean(
        options.primaryAlreadyCounted && seed.isPrimary,
      );
      if (!alreadyCounted && !tryConsumeNodeBudget(budget, problems)) {
        continue;
      }
      const assignedId = seed.nodeId ?? idGenerator.getId(seed.familyId);
      const n: BuiltTreeNode = {
        id: assignedId,
        rowId: `${rowPrefix}:0`,
        generation: baseGeneration,
        isRoot: markIsRoot && !!seed.isPrimary,
        ...(seed.indiId !== undefined ? { indiId: seed.indiId } : {}),
        ...(seed.spouseId !== undefined ? { spouseId: seed.spouseId } : {}),
        familyId: seed.familyId,
        expanders: {},
        children: [],
        ...(implexTracker
          ? {
              stablePath:
                seed.isPrimary && rootStablePath !== undefined
                  ? rootStablePath
                  : `${rootStablePath ?? 'desc'}#m:${seed.familyId}`,
            }
          : {}),
      };
      if (seed.isPrimary || primaryRootNode === null) {
        primaryRootNode = n;
      }
      rootNodes.push(n);
    }
    if (rootNodes.length === 0) {
      return {
        hierarchyRoot: null,
        primaryRootNode: null,
        nodes: [],
        links: [],
      };
    }
  }

  let hierarchyRoot: BuiltTreeNode;
  if (rootNodes.length > 1) {
    hierarchyRoot = {
      id: '__DUMMY_ROOT__',
      rowId: `${rowPrefix}:dummy`,
      generation: baseGeneration - 1,
      isRoot: false,
      expanders: {},
      children: [...rootNodes],
      isDummyRoot: true,
    };
  } else {
    hierarchyRoot = rootNodes[0]!;
  }

  for (const rn of rootNodes) {
    nodes.push(rn);
  }

  const stack: Array<DescendantStackItem | ExitItem> = [];
  // The people and families from a root to the item that is worked on.
  const activePath = new Set<string>();
  for (const rn of rootNodes) {
    if (rn.familyId) {
      const initialActive = [`f:${rn.familyId}`];
      if (rn.indiId) initialActive.push(`p:${rn.indiId}`);
      if (rn.spouseId) initialActive.push(`p:${rn.spouseId}`);
      stack.push({
        node: rn,
        familyId: rn.familyId,
        depth: 0,
        pathKeys: initialActive,
      });
    }
  }

  for (;;) {
    const item = nextStackItem(stack, activePath);
    if (!item) break;
    const { node, familyId, depth } = item;
    // Do not request edges beyond the visible boundary. Within it, keep
    // checking cycles even for collapsed rows (a cycle alone is not foldable).
    if (maxGenerations !== undefined && depth >= maxGenerations) continue;
    const folded = collapsed?.has(`${node.id}:children`);
    if (budget?.reached && !folded) continue;
    if (implexTracker) {
      const famOwner = implexTracker.seenFamilies.get(familyId);
      if (famOwner !== undefined && famOwner !== node.id) {
        if (node.duplicateOf === undefined) {
          node.duplicateOf = famOwner;
        }
        const slotStableKey = `${node.stablePath ?? node.id}:children`;
        if (!expanded?.has(slotStableKey)) {
          if (
            hasValidNonCyclicChild(
              graph,
              familyId,
              options.hiddenChildId,
              activePath,
              problems,
            )
          ) {
            setPrunedSlot(node, 'children', {
              targetNodeId: famOwner,
              entityId: familyId,
              stableKey: slotStableKey,
            });
            node.expanders.children = 'plus';
          }
          continue;
        }
        setPrunedSlot(node, 'children', {
          targetNodeId: famOwner,
          entityId: familyId,
          stableKey: slotStableKey,
          expanded: true,
        });
      } else {
        if (famOwner === undefined) {
          implexTracker.seenFamilies.set(familyId, node.id);
        }
        if (node.indiId && !implexTracker.seenPersons.has(node.indiId)) {
          implexTracker.seenPersons.set(node.indiId, node.id);
        }
        if (node.spouseId && !implexTracker.seenPersons.has(node.spouseId)) {
          implexTracker.seenPersons.set(node.spouseId, node.id);
        }
      }
    }
    const childRowId = `${rowPrefix}:${depth + 1}`;
    const childGen = baseGeneration + depth + 1;
    for (const childId of getValidChildren(
      graph,
      familyId,
      problems,
      options.hiddenChildId,
    )) {
      if (activePath.has(`p:${childId}`)) {
        problems.push({
          code: 'CYCLE_DETECTED',
          message: `Cycle detected while expanding descendant "${childId}" of family "${familyId}".`,
          entityId: childId,
        });
        continue;
      }
      if (folded) {
        node.expanders.children = 'plus';
        continue;
      }
      const childNodes = createPersonMarriageNodes(
        graph,
        childId,
        childRowId,
        childGen,
        false,
        problems,
      );

      // The nodes of the child that are drawn: all but the marriages that
      // would close a cycle (or exceed maxNodes).
      const kept: BuiltTreeNode[] = [];
      let allCyclic = true;
      if (implexTracker) {
        const candidateList = Array.from(childNodes);
        const nonCyclicMarriages: BuiltTreeNode[] = [];
        let hasUnmarried = false;
        for (const cn of candidateList) {
          if (cn.familyId) {
            if (activePath.has(`f:${cn.familyId}`)) {
              problems.push({
                code: 'CYCLE_DETECTED',
                message: `Cycle detected on spouse family "${cn.familyId}" of "${childId}".`,
                entityId: cn.familyId,
              });
              continue;
            }
            allCyclic = false;
            nonCyclicMarriages.push(cn);
          } else {
            allCyclic = false;
            hasUnmarried = true;
          }
        }
        const allMarriagesAlreadySeen =
          !hasUnmarried &&
          nonCyclicMarriages.length > 1 &&
          nonCyclicMarriages.every((cn) => {
            const fid = cn.familyId!;
            const stablePath = `${node.stablePath ?? node.id}>c:${childId}:${fid}`;
            return (
              implexTracker.seenFamilies.has(fid) &&
              !expanded?.has(`${stablePath}:children`)
            );
          });
        if (allMarriagesAlreadySeen) {
          // Every marriage of this remarried child is already expanded
          // elsewhere: emit a single compact stub for the person instead of
          // repeating their entire marriage chain.
          if (tryConsumeNodeBudget(budget, problems)) {
            const firstFamId = nonCyclicMarriages[0]!.familyId!;
            const ownerId =
              implexTracker.seenPersons.get(childId) ??
              implexTracker.seenFamilies.get(firstFamId);
            kept.push({
              id: idGenerator.getId(childId),
              rowId: childRowId,
              generation: childGen,
              isRoot: false,
              indiId: childId,
              expanders: {},
              children: [],
              ...(ownerId !== undefined ? { duplicateOf: ownerId } : {}),
              stablePath: `${node.stablePath ?? node.id}>c:${childId}`,
            });
          }
        } else if (hasUnmarried) {
          for (const cn of candidateList) {
            if (cn.familyId) continue;
            if (!tryConsumeNodeBudget(budget, problems)) break;
            cn.id = idGenerator.getId(childId);
            cn.stablePath = `${node.stablePath ?? node.id}>c:${childId}`;
            const seenP = implexTracker.seenPersons.get(childId);
            if (seenP !== undefined) {
              cn.duplicateOf = seenP;
            } else {
              implexTracker.seenPersons.set(childId, cn.id);
            }
            kept.push(cn);
          }
        } else {
          for (const cn of nonCyclicMarriages) {
            if (!tryConsumeNodeBudget(budget, problems)) break;
            cn.id = idGenerator.getId(cn.familyId!);
            cn.stablePath = `${node.stablePath ?? node.id}>c:${childId}:${cn.familyId}`;
            const existingOwner = implexTracker.seenFamilies.get(cn.familyId!);
            if (existingOwner !== undefined) {
              cn.duplicateOf = existingOwner;
            }
            stack.push({
              node: cn,
              familyId: cn.familyId!,
              depth: depth + 1,
              pathKeys: [`p:${childId}`, `f:${cn.familyId}`],
            });
            kept.push(cn);
          }
        }
      } else {
        for (const cn of childNodes) {
          if (cn.familyId) {
            if (activePath.has(`f:${cn.familyId}`)) {
              problems.push({
                code: 'CYCLE_DETECTED',
                message: `Cycle detected on spouse family "${cn.familyId}" of "${childId}".`,
                entityId: cn.familyId,
              });
              continue;
            }
            allCyclic = false;
            if (!tryConsumeNodeBudget(budget, problems)) break;
            cn.id = idGenerator.getId(cn.familyId);
            stack.push({
              node: cn,
              familyId: cn.familyId,
              depth: depth + 1,
              pathKeys: [`p:${childId}`, `f:${cn.familyId}`],
            });
          } else {
            allCyclic = false;
            if (!tryConsumeNodeBudget(budget, problems)) break;
            cn.id = idGenerator.getId(childId);
          }
          kept.push(cn);
        }
      }
      if (kept.length === 0 && allCyclic) {
        // Every marriage of the child would close a cycle: the child is
        // drawn alone.
        if (tryConsumeNodeBudget(budget, problems)) {
          kept.push({
            id: idGenerator.getId(childId),
            rowId: childRowId,
            generation: childGen,
            isRoot: false,
            indiId: childId,
            expanders: {},
            children: [],
          });
        }
      }
      if (kept.length === 0) {
        break;
      }
      for (const cn of kept) {
        node.children.push(cn);
        nodes.push(cn);
      }

      const firstChildNode = kept[0]!;
      links.push({
        id: parentChildLinkId(node.id, firstChildNode.id),
        kind: 'parentChild',
        fromNodeId: node.id,
        fromSlot: 'children',
        toNodeId: firstChildNode.id,
        toSlot: 'indiParents',
        childIndiId: childId,
      });

      for (let i = 1; i < kept.length; i++) {
        const curr = kept[i]!;
        const prev = kept[i - 1]!;
        links.push({
          id: additionalMarriageLinkId(curr.id, prev.id),
          kind: 'additionalMarriage',
          fromNodeId: curr.id,
          fromSlot: 'indiParents',
          toNodeId: prev.id,
          toSlot: 'indiParents',
        });
      }
      if (budget?.reached) break;
    }

    // A family whose children all close a cycle has nothing to collapse.
    if (node.children.length > 0) {
      node.expanders.children = 'minus';
    }
  }

  return {
    hierarchyRoot,
    primaryRootNode,
    nodes,
    links,
  };
}
