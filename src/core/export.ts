const SVG_NS = 'http://www.w3.org/2000/svg';
const XLINK_NS = 'http://www.w3.org/1999/xlink';

const DEFAULT_SELECTION_CLASSES = ['oaks-selected', 'selected'] as const;

export interface StandaloneSvgOptions {
  /** Remove `g.expanders` / `g.expander` elements from the clone. Default: `true`. */
  stripExpanders?: boolean | undefined;
  /**
   * Remove selection classes from elements in the clone.
   * Pass `true` to strip `'oaks-selected'` and `'selected'`, or a custom list
   * of class names. Default: `false`.
   */
  stripSelection?: boolean | readonly string[] | undefined;
  /** Optional solid background `<rect>` inserted behind the chart. */
  backgroundColor?: string | undefined;
  /** Explicit width override in pixels (defaults to SVG width attribute / viewBox). */
  width?: number | undefined;
  /** Explicit height override in pixels (defaults to SVG height attribute / viewBox). */
  height?: number | undefined;
}

function resolveSvgDimensions(
  svgEl: SVGSVGElement,
  options?: StandaloneSvgOptions,
): { width: number | undefined; height: number | undefined } {
  let width =
    typeof options?.width === 'number' &&
    Number.isFinite(options.width) &&
    options.width > 0
      ? options.width
      : undefined;
  let height =
    typeof options?.height === 'number' &&
    Number.isFinite(options.height) &&
    options.height > 0
      ? options.height
      : undefined;

  if (width === undefined) {
    const attrW = parseFloat(svgEl.getAttribute('width') ?? '');
    if (Number.isFinite(attrW) && attrW > 0) width = attrW;
  }
  if (height === undefined) {
    const attrH = parseFloat(svgEl.getAttribute('height') ?? '');
    if (Number.isFinite(attrH) && attrH > 0) height = attrH;
  }

  if (width === undefined || height === undefined) {
    const vb = (svgEl.getAttribute('viewBox') ?? '')
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (vb.length === 4) {
      if (width === undefined && Number.isFinite(vb[2]) && vb[2]! > 0) {
        width = vb[2];
      }
      if (height === undefined && Number.isFinite(vb[3]) && vb[3]! > 0) {
        height = vb[3];
      }
    }
  }

  return { width, height };
}

/**
 * Clones a rendered chart `<svg>` into a self-contained standalone SVG element
 * suitable for export or printing: sets XML namespaces and explicit `viewBox` /
 * `width` / `height`, removes interactive viewport transforms and transitions,
 * strips expanders (by default), optionally strips selection classes, and
 * optionally inserts a solid background rectangle.
 */
export function toStandaloneSvg(
  svgEl: SVGSVGElement,
  options?: StandaloneSvgOptions,
): SVGSVGElement {
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  const doc = clone.ownerDocument;

  clone.setAttribute('xmlns', SVG_NS);
  clone.setAttribute('xmlns:xlink', XLINK_NS);

  // Clean interactive pan/zoom/transition inline styles on the root SVG.
  for (const prop of [
    'transform',
    'transform-origin',
    'transition',
    'will-change',
    'cursor',
  ]) {
    clone.style.removeProperty(prop);
  }
  if (clone.getAttribute('style')?.trim() === '') {
    clone.removeAttribute('style');
  }

  const { width, height } = resolveSvgDimensions(clone, options);
  if (width !== undefined && height !== undefined) {
    clone.setAttribute('width', String(width));
    clone.setAttribute('height', String(height));
    clone.setAttribute('viewBox', `0 0 ${width} ${height}`);
  }

  if (options?.stripExpanders ?? true) {
    for (const el of Array.from(
      clone.querySelectorAll('g.expanders, g.expander'),
    )) {
      el.remove();
    }
  }

  if (options?.stripSelection) {
    const classesToStrip = Array.isArray(options.stripSelection)
      ? options.stripSelection
      : DEFAULT_SELECTION_CLASSES;
    const stripSet = new Set(classesToStrip);
    if (stripSet.size > 0) {
      for (const cls of stripSet) {
        for (const el of Array.from(clone.getElementsByClassName(cls))) {
          const remaining = (el.getAttribute('class') ?? '')
            .split(/\s+/)
            .filter((c) => c.length > 0 && !stripSet.has(c));
          el.setAttribute('class', remaining.join(' '));
        }
      }
    }
  }

  if (options?.backgroundColor && width !== undefined && height !== undefined) {
    const bgRect = doc.createElementNS(SVG_NS, 'rect');
    bgRect.setAttribute('class', 'topola-export-bg');
    bgRect.setAttribute('x', '0');
    bgRect.setAttribute('y', '0');
    bgRect.setAttribute('width', String(width));
    bgRect.setAttribute('height', String(height));
    bgRect.setAttribute('fill', options.backgroundColor);

    // Insert after leading <style>/<defs> elements so CSS stays first and
    // background paints behind the chart content.
    let insertBefore: ChildNode | null = clone.firstChild;
    while (
      insertBefore &&
      insertBefore.nodeType === 1 &&
      ((insertBefore as Element).localName === 'style' ||
        (insertBefore as Element).localName === 'defs')
    ) {
      insertBefore = insertBefore.nextSibling;
    }
    clone.insertBefore(bgRect, insertBefore);
  }

  return clone;
}

/**
 * Serializes a rendered chart `<svg>` to a standalone XML string using
 * `toStandaloneSvg()`.
 */
export function serializeStandaloneSvg(
  svgEl: SVGSVGElement,
  options?: StandaloneSvgOptions,
): string {
  const clone = toStandaloneSvg(svgEl, options);
  const Serializer =
    clone.ownerDocument.defaultView?.XMLSerializer ??
    (typeof XMLSerializer !== 'undefined' ? XMLSerializer : undefined);
  return Serializer
    ? new Serializer().serializeToString(clone)
    : clone.outerHTML;
}
