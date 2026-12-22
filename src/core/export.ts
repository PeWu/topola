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

function pixels(value: string | null): number | undefined {
  const match = value
    ?.trim()
    .match(/^([+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(?:px)?$/i);
  const n = Number(match?.[1]);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

function resolveSvgDimensions(
  svg: SVGSVGElement,
  options?: StandaloneSvgOptions,
) {
  const values = svg
    .getAttribute('viewBox')
    ?.trim()
    .split(/[\s,]+/)
    .map(Number);
  const box =
    values?.length === 4 &&
    values.every(Number.isFinite) &&
    values[2]! > 0 &&
    values[3]! > 0
      ? values
      : undefined;
  const sourceWidth = pixels(svg.getAttribute('width')) ?? box?.[2];
  const sourceHeight = pixels(svg.getAttribute('height')) ?? box?.[3];
  const width = pixels(String(options?.width)) ?? sourceWidth;
  const height = pixels(String(options?.height)) ?? sourceHeight;
  // Overrides scale the output viewport, never the source coordinate system.
  return {
    width,
    height,
    x: box?.[0] ?? 0,
    y: box?.[1] ?? 0,
    userWidth: box?.[2] ?? sourceWidth ?? width,
    userHeight: box?.[3] ?? sourceHeight ?? height,
  };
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

  // Plain setAttribute declarations have no namespace and can be duplicated
  // by XMLSerializer when it supplies its own binding.
  const xmlns = 'http://www.w3.org/2000/xmlns/';
  clone.removeAttribute('xmlns');
  clone.removeAttribute('xmlns:xlink');
  clone.setAttributeNS(xmlns, 'xmlns', SVG_NS);
  clone.setAttributeNS(xmlns, 'xmlns:xlink', XLINK_NS);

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

  const { width, height, x, y, userWidth, userHeight } = resolveSvgDimensions(
    clone,
    options,
  );
  if (width !== undefined && height !== undefined) {
    clone.setAttribute('width', String(width));
    clone.setAttribute('height', String(height));
    clone.setAttribute('viewBox', `${x} ${y} ${userWidth} ${userHeight}`);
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
    bgRect.setAttribute('x', String(x));
    bgRect.setAttribute('y', String(y));
    bgRect.setAttribute('width', String(userWidth));
    bgRect.setAttribute('height', String(userHeight));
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
