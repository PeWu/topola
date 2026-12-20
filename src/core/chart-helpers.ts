import {
  SLOTS,
  type BoundingBox,
  type LayoutNode,
  type Point,
  type Region,
  type Slot,
} from './types.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** The size and inner layout of a node: what changes when it is resized. */
export type NodeGeometry = Pick<
  LayoutNode,
  'bounds' | 'extents' | 'anchors' | 'expanderAnchors' | 'regions'
>;

/** Identifies everything but the size that a plug-in may draw a node from. */
export function nodeContentSignature(
  node: LayoutNode,
  dataVersion: number,
  configVersion: number,
): string {
  // Hosts that keep generations stable across updates
  // (ViewState.baseGeneration) keep redraws rare.
  return [
    node.indiId ?? '',
    node.spouseId ?? '',
    node.familyId ?? '',
    node.generation,
    node.isRoot,
    dataVersion,
    configVersion,
  ].join('|');
}

const regionKey = (region: Region): string => `${region.kind}:${region.id}`;

export function geometryOf(node: LayoutNode): NodeGeometry {
  const { bounds, extents, anchors, expanderAnchors, regions } = node;
  return { bounds, extents, anchors, expanderAnchors, regions };
}

/**
 * Compares two geometries number by number. The order of the keys does not
 * matter: `extents` is the object the plug-in returned.
 */
export function sameGeometry(a: NodeGeometry, b: NodeGeometry): boolean {
  const same = (p: number, q: number) => p === q || (p !== p && q !== q);
  const sameBox = (p: BoundingBox, q: BoundingBox) =>
    same(p.x, q.x) &&
    same(p.y, q.y) &&
    same(p.width, q.width) &&
    same(p.height, q.height);
  const sameSlots = (p: Record<Slot, Point>, q: Record<Slot, Point>) =>
    SLOTS.every(
      (slot) => same(p[slot].x, q[slot].x) && same(p[slot].y, q[slot].y),
    );
  return (
    sameBox(a.bounds, b.bounds) &&
    same(a.extents.alongBefore, b.extents.alongBefore) &&
    same(a.extents.alongAfter, b.extents.alongAfter) &&
    same(a.extents.acrossBefore, b.extents.acrossBefore) &&
    same(a.extents.acrossAfter, b.extents.acrossAfter) &&
    sameSlots(a.anchors, b.anchors) &&
    sameSlots(a.expanderAnchors, b.expanderAnchors) &&
    a.regions.length === b.regions.length &&
    a.regions.every((region, i) => {
      const other = b.regions[i]!;
      return (
        region.kind === other.kind &&
        region.id === other.id &&
        sameBox(region, other)
      );
    })
  );
}

/**
 * Returns the geometry a node has on its way from one geometry to another,
 * with the boxes of the target. A box the start does not have is where the
 * target has it.
 */
export function mixGeometry(
  from: NodeGeometry,
  to: NodeGeometry,
  progress: number,
): NodeGeometry {
  const mix = (a: number, b: number) => a + (b - a) * progress;
  const mixPoint = (a: Point, b: Point): Point => ({
    x: mix(a.x, b.x),
    y: mix(a.y, b.y),
  });
  const mixBox = <T extends BoundingBox>(a: BoundingBox, b: T): T => ({
    ...b,
    x: mix(a.x, b.x),
    y: mix(a.y, b.y),
    width: mix(a.width, b.width),
    height: mix(a.height, b.height),
  });
  const mixSlots = (a: Record<Slot, Point>, b: Record<Slot, Point>) =>
    Object.fromEntries(
      SLOTS.map((slot) => [slot, mixPoint(a[slot], b[slot])]),
    ) as Record<Slot, Point>;
  const fromRegions = new Map(from.regions.map((r) => [regionKey(r), r]));
  return {
    bounds: mixBox(from.bounds, to.bounds),
    extents: {
      alongBefore: mix(from.extents.alongBefore, to.extents.alongBefore),
      alongAfter: mix(from.extents.alongAfter, to.extents.alongAfter),
      acrossBefore: mix(from.extents.acrossBefore, to.extents.acrossBefore),
      acrossAfter: mix(from.extents.acrossAfter, to.extents.acrossAfter),
    },
    anchors: mixSlots(from.anchors, to.anchors),
    expanderAnchors: mixSlots(from.expanderAnchors, to.expanderAnchors),
    regions: to.regions.map((region) => {
      const start = fromRegions.get(regionKey(region));
      return start ? mixBox(start, region) : region;
    }),
  };
}

/** Returns the names in a CSS font-family list, unquoted and lower-cased. */
export function fontFamilyNames(fontFamily: string): string[] {
  return fontFamily
    .split(',')
    .map((name) =>
      name
        .trim()
        .replace(/^['"]|['"]$/g, '')
        .toLowerCase(),
    )
    .filter((name) => name.length > 0);
}

/** Resolves an `<svg>` or `<g>` container element or CSS selector. */
export function resolveTargetContainer(
  svg: SVGSVGElement | SVGGElement | string,
): SVGSVGElement | SVGGElement {
  let el: Element | null;
  let what: string;
  if (typeof svg !== 'string') {
    if (!svg) {
      throw new Error(
        'The chart container is missing: pass an <svg> or <g> element, or a selector for one.',
      );
    }
    el = svg;
    what = 'The chart container';
  } else {
    if (typeof document === 'undefined') {
      throw new Error(
        `Cannot resolve selector "${svg}" without a DOM document.`,
      );
    }
    el = document.querySelector(svg);
    if (!el) {
      throw new Error(`No SVG container matched selector "${svg}".`);
    }
    what = `Selector "${svg}"`;
  }
  const tag = el.localName;
  if (el.namespaceURI !== SVG_NS || (tag !== 'svg' && tag !== 'g')) {
    throw new Error(
      `${what} is <${el.tagName.toLowerCase()}>, expected an SVG <svg> or <g> element.`,
    );
  }
  return el as SVGSVGElement | SVGGElement;
}

/**
 * Builds a default accessible label for a person or family region from its
 * rendered `<text>` elements, falling back to `"Person <id>"` / `"Family <id>"`.
 */
export function defaultRegionAriaLabel(
  element: SVGElement,
  kind: 'person' | 'family',
  entityId: string,
): string {
  const parts: string[] = [];
  const textEls = element.querySelectorAll('text');
  for (let i = 0; i < textEls.length; i++) {
    const t = textEls[i]!.textContent?.trim();
    if (t) parts.push(t);
  }
  if (parts.length > 0) {
    return parts.join(' ');
  }
  return kind === 'person' ? `Person ${entityId}` : `Family ${entityId}`;
}
