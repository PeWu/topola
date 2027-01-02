import {
  DARK_CORE_THEME,
  createFixedTextMeasurer,
  isHorizontalDirection,
  truncateTextWithEllipsis,
  type BoundingBox,
  type ChartConfig,
  type ClickInfo,
  type CoreTheme,
  type Direction,
  type DrawHelpers,
  type ExpanderClickInfo,
  type FontSpec,
  type Layer,
  type LayerRenderContext,
  type LayoutLink,
  type LayoutNode,
  type MeasuredNode,
  type NodePlugin,
  type Point,
  type Problem,
  type Region,
  type SizeNodeInput,
  type StyleScheme,
  type TextMeasurer,
} from '../core/index.js';
import { DEFAULT_CORE_THEME, screenSizeToAbstract } from '../core/internal.js';
import type {
  DateOrRange,
  ModelDataInput,
  ModelGraph,
  PersonRecord,
} from '../model/index.js';
import { toModelGraph } from '../model/internal.js';
import {
  isSafeImageUrl,
  paletteCss,
  type ColorTarget,
} from '../toolkit/index.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const FALLBACK_MEASURER = createFixedTextMeasurer();
let clipCounter = 0;

function nextClipId(instanceId: string | undefined): string {
  clipCounter += 1;
  const scope = instanceId
    ? instanceId.replace(/[^a-zA-Z0-9_-]/g, '')
    : 'botanical';
  return `topola-botanical-clip-${scope}-${clipCounter}`;
}

export interface BotanicalNodeSpecificTheme {
  colorTarget?: ColorTarget | undefined;
  singleDiameter: number;
  coupleDiameter: number;
  medallionFill: string;
  medallionStroke: string;
  medallionOuterStrokeWidth: number;
  medallionInnerStrokeWidth: number;
  medallionRingGap: number;
  medallionTextColor: string;
  medallionFontSize: number;
  medallionDateFontSize: number;
  medallionDateColor: string;
  medallionPhotoBorderColor: string;
  medallionDividerColor: string;
  underlayFill?: string | undefined;
}

export type BotanicalNodeTheme = CoreTheme & BotanicalNodeSpecificTheme;

export interface BotanicalSpecificTheme {
  backgroundColor: string;
  inkColor: string;
  barkHighlightColor: string;
  leafColor: string;
  titleColor: string;
  titleFontSize: number;
  showLeaves: boolean;
  trunkWidth: number;
  minBranchWidth: number;
  maxBranchWidth: number;
}

export type BotanicalTheme = BotanicalNodeTheme & BotanicalSpecificTheme;

export const DEFAULT_BOTANICAL_NODE_THEME: BotanicalNodeSpecificTheme = {
  colorTarget: 'frame',
  singleDiameter: 88,
  coupleDiameter: 114,
  medallionFill: '#ffffff',
  medallionStroke: '#222222',
  medallionOuterStrokeWidth: 2.6,
  medallionInnerStrokeWidth: 1.0,
  medallionRingGap: 2.2,
  medallionTextColor: '#1a1a1a',
  medallionFontSize: 10,
  medallionDateFontSize: 8.5,
  medallionDateColor: '#3f3f46',
  medallionPhotoBorderColor: '#404040',
  medallionDividerColor: '#8c8c8c',
  underlayFill: '#ffffff',
};

const BOTANICAL_SCENE_COLORS: BotanicalSpecificTheme = {
  backgroundColor: '#ffffff',
  inkColor: '#1a1a1a',
  barkHighlightColor: '#7a7a7a',
  leafColor: '#1f1f1f',
  titleColor: '#1a1a1a',
  titleFontSize: 17,
  showLeaves: true,
  trunkWidth: 20,
  minBranchWidth: 2.2,
  maxBranchWidth: 13.5,
};

const BOTANICAL_LAYOUT_THEME: Partial<BotanicalTheme> = {
  fontFamily: "Georgia, 'Times New Roman', serif",
  generationSpacing: 124,
  siblingSpacing: 16,
  margin: 32,
};

/** Default light botanical-engraving theme for Botanical tree. */
export const DEFAULT_BOTANICAL_THEME: Partial<BotanicalTheme> = {
  ...DEFAULT_BOTANICAL_NODE_THEME,
  ...BOTANICAL_LAYOUT_THEME,
  ...BOTANICAL_SCENE_COLORS,
};

/** Dark-mode theme preset for Botanical tree (chalk-ink engraving on charcoal). */
export const DARK_BOTANICAL_THEME: Partial<BotanicalTheme> = {
  ...DARK_CORE_THEME,
  ...DEFAULT_BOTANICAL_NODE_THEME,
  ...BOTANICAL_LAYOUT_THEME,
  ...BOTANICAL_SCENE_COLORS,
  backgroundColor: '#141413',
  inkColor: '#d6d3d1',
  barkHighlightColor: '#57534e',
  leafColor: '#b8b2aa',
  medallionFill: '#1c1917',
  medallionStroke: '#d6d3d1',
  medallionTextColor: '#f5f5f4',
  medallionDateColor: '#a8a29e',
  medallionPhotoBorderColor: '#a8a29e',
  medallionDividerColor: '#78716c',
  underlayFill: '#141413',
  titleColor: '#f5f5f4',
};

function mergeTheme<T extends object>(
  defaults: T,
  raw: Partial<T> | undefined,
): T {
  const merged = { ...defaults };
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [key, value] of Object.entries(raw)) {
      if (value !== undefined && key !== '__proto__') {
        (merged as Record<string, unknown>)[key] = value;
      }
    }
  }
  return merged;
}

function mergeNodeTheme(
  raw: Partial<BotanicalNodeTheme> | undefined,
): BotanicalNodeTheme {
  const merged = mergeTheme(
    {
      ...DEFAULT_CORE_THEME,
      ...BOTANICAL_LAYOUT_THEME,
      ...DEFAULT_BOTANICAL_NODE_THEME,
    } as BotanicalNodeTheme,
    raw,
  );
  for (const key of [
    'singleDiameter',
    'coupleDiameter',
    'medallionFontSize',
    'medallionDateFontSize',
  ] as const) {
    if (!Number.isFinite(merged[key]) || merged[key] <= 0) {
      merged[key] = DEFAULT_BOTANICAL_NODE_THEME[key];
    }
  }
  for (const key of [
    'medallionOuterStrokeWidth',
    'medallionInnerStrokeWidth',
    'medallionRingGap',
  ] as const) {
    if (!Number.isFinite(merged[key]) || merged[key] < 0) {
      merged[key] = DEFAULT_BOTANICAL_NODE_THEME[key];
    }
  }
  return merged;
}

function mergeFullTheme(
  raw: Partial<BotanicalTheme> | undefined,
): BotanicalTheme {
  const node = mergeNodeTheme(raw);
  const scene = mergeTheme(BOTANICAL_SCENE_COLORS, raw);
  const minW =
    Number.isFinite(scene.minBranchWidth) && scene.minBranchWidth > 0
      ? scene.minBranchWidth
      : BOTANICAL_SCENE_COLORS.minBranchWidth;
  const maxW =
    Number.isFinite(scene.maxBranchWidth) && scene.maxBranchWidth >= minW
      ? scene.maxBranchWidth
      : Math.max(minW, BOTANICAL_SCENE_COLORS.maxBranchWidth);
  const trunkW =
    Number.isFinite(scene.trunkWidth) && scene.trunkWidth > 0
      ? scene.trunkWidth
      : BOTANICAL_SCENE_COLORS.trunkWidth;
  return {
    ...node,
    ...scene,
    minBranchWidth: minW,
    maxBranchWidth: maxW,
    trunkWidth: trunkW,
    showLeaves: scene.showLeaves !== false,
    titleFontSize:
      Number.isFinite(scene.titleFontSize) && scene.titleFontSize > 0
        ? scene.titleFontSize
        : BOTANICAL_SCENE_COLORS.titleFontSize,
  };
}

/** Deterministic FNV-1a 32-bit hash for reproducible botanical geometry. */
function hashString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Deterministic pseudo-random generator (mulberry32) in [0, 1). */
function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fmt(n: number): string {
  return Number.isFinite(n) ? n.toFixed(1) : '0';
}

function extractYear(event: DateOrRange | undefined): number | undefined {
  if (!event) return undefined;
  const direct = event.date?.year;
  if (typeof direct === 'number' && Number.isFinite(direct)) return direct;
  const from = event.dateRange?.from?.year;
  if (typeof from === 'number' && Number.isFinite(from)) return from;
  const to = event.dateRange?.to?.year;
  if (typeof to === 'number' && Number.isFinite(to)) return to;
  return undefined;
}

/** Compact bracketed lifespan matching the classic engraved tree style, e.g. `[1854–1934]`. */
export function formatBotanicalYears(person: PersonRecord | undefined): string {
  if (!person) return '';
  const b = extractYear(person.birth);
  const d = extractYear(person.death);
  if (b !== undefined && d !== undefined) return `[${b}\u2013${d}]`;
  if (b !== undefined) {
    return person.death?.confirmed ? `[${b}\u2013\u2020]` : `[${b}]`;
  }
  if (d !== undefined) return `[\u2013${d}]`;
  return '';
}

function resolvePortraitUrl(
  person: PersonRecord | undefined,
  imageUrlPolicy: ((url: string) => string | undefined) | undefined,
): string | undefined {
  const raw = person?.images?.[0]?.url;
  const safe = isSafeImageUrl(raw);
  if (!safe) return undefined;
  if (!imageUrlPolicy) return safe;
  const rewritten = imageUrlPolicy(safe);
  return rewritten ? isSafeImageUrl(rewritten) : undefined;
}

function chordWidthAtY(radius: number, y: number): number {
  const sq = radius * radius - y * y;
  return sq > 0 ? 2 * Math.sqrt(sq) : 0;
}

function buildPersonNameParts(
  person: PersonRecord | undefined,
  unnamedLabel: string | undefined,
): { first: string; last: string } {
  const first = person?.firstName?.trim() ?? '';
  const last = person?.lastName?.trim() ?? '';
  if (!first && !last) {
    return { first: unnamedLabel ?? '', last: '' };
  }
  return { first, last };
}

interface TextSlot {
  text: string;
  y: number;
  isDate: boolean;
}

function layoutPersonTextLines(
  person: PersonRecord | undefined,
  unnamedLabel: string | undefined,
  usableRadius: number,
  yTop: number,
  yBottom: number,
  nameFont: FontSpec,
  dateFont: FontSpec,
  measurer: TextMeasurer,
  maxLines: number,
  includeYears: boolean,
): TextSlot[] {
  const { first, last } = buildPersonNameParts(person, unnamedLabel);
  const years = includeYears ? formatBotanicalYears(person) : '';
  const fullName = first && last ? `${first} ${last}` : first || last;
  if (!fullName && !years) return [];

  const yMid = (yTop + yBottom) / 2;
  const nameLineH = nameFont.fontSize * 1.12;
  const dateLineH = dateFont.fontSize * 1.15;
  // Estimate the actual vertical position of a single-line name when paired with years,
  // so wrapping decisions match the narrower chord near the top/bottom of the circle.
  const estTop = yMid - (nameLineH + (years ? dateLineH : 0)) / 2;
  const estBaseline = estTop + nameLineH * 0.78;
  const estCapY = estBaseline - nameFont.fontSize * 0.72;
  const midChord = Math.max(
    18,
    Math.min(
      chordWidthAtY(usableRadius, estCapY),
      chordWidthAtY(usableRadius, estBaseline),
    ) - 5,
  );

  const candidates: Array<{ text: string; isDate: boolean }> = [];
  if (fullName) {
    const fullWidth = measurer.measureWidth(fullName, nameFont);
    if (first && last && fullWidth > midChord && maxLines >= (years ? 3 : 2)) {
      candidates.push({ text: first, isDate: false });
      candidates.push({ text: last, isDate: false });
    } else if (
      first &&
      last &&
      fullWidth > midChord &&
      maxLines === 2 &&
      !years
    ) {
      candidates.push({ text: first, isDate: false });
      candidates.push({ text: last, isDate: false });
    } else if (first && last && fullWidth > midChord * 1.25 && maxLines === 1) {
      candidates.push({ text: first.split(/\s+/)[0] ?? first, isDate: false });
    } else {
      candidates.push({ text: fullName, isDate: false });
    }
  }
  if (years && candidates.length < maxLines) {
    candidates.push({ text: years, isDate: true });
  }

  const totalH = candidates.reduce(
    (sum, c) => sum + (c.isDate ? dateLineH : nameLineH),
    0,
  );
  const availableH = Math.max(1, yBottom - yTop);
  const scale = totalH > availableH ? availableH / totalH : 1;
  let cursor = yMid - (totalH * scale) / 2;

  const out: TextSlot[] = [];
  for (const c of candidates) {
    const lh = (c.isDate ? dateLineH : nameLineH) * scale;
    const baseline = cursor + lh * 0.78;
    const font = c.isDate ? dateFont : nameFont;
    // Measure available width at both cap-height and baseline so letters never clip the inner ring.
    const capY = baseline - font.fontSize * 0.72;
    const maxW = Math.max(
      14,
      Math.min(
        chordWidthAtY(usableRadius, capY),
        chordWidthAtY(usableRadius, baseline),
      ) - 4,
    );
    const fitted = truncateTextWithEllipsis(c.text, maxW, font, measurer);
    if (fitted) {
      out.push({ text: fitted, y: baseline, isDate: c.isDate });
    }
    cursor += lh;
  }
  return out;
}

export interface BotanicalNodePluginOptions {
  model: ModelDataInput | ModelGraph;
  /** Fallback label when a person has neither a first name nor a surname. */
  unnamedLabel?: string | undefined;
  /** Show compact bracketed lifespan years like `[1854–1934]`. Default `true`. */
  showYears?: boolean | undefined;
  /**
   * Optional policy applied after `isSafeImageUrl()` to filter or rewrite
   * portrait image URLs. Returning `undefined` suppresses the image.
   */
  imageUrlPolicy?: ((url: string) => string | undefined) | undefined;
  namespace?: string | undefined;
}

/**
 * Node plug-in for Botanical tree: double-ringed circular medallions with italic
 * serif names, optional lifespan years, and optional framed portrait photos.
 */
export function createBotanicalNodePlugin<
  TTheme extends CoreTheme = BotanicalTheme,
>(options: BotanicalNodePluginOptions): NodePlugin<TTheme> {
  const graph = toModelGraph(options.model);
  const namespace = options.namespace ?? 'botanical-node';
  const showYears = options.showYears !== false;

  return {
    defaultTheme:
      DEFAULT_BOTANICAL_NODE_THEME as Partial<CoreTheme> as Partial<TTheme>,

    getCss(
      scopeSelector: string,
      rawTheme: TTheme,
      schemes: readonly StyleScheme[],
    ): string {
      const t = mergeNodeTheme(rawTheme);
      const ns = `.${namespace}`;
      const underlayFill = t.underlayFill ?? t.medallionFill;
      const rules: string[] = [
        `${scopeSelector} ${ns} text { font-family: ${t.fontFamily}; font-style: italic; fill: ${t.medallionTextColor}; }`,
        `${scopeSelector} ${ns} text.name { font-size: ${t.medallionFontSize}px; }`,
        `${scopeSelector} ${ns} text.dates { font-size: ${t.medallionDateFontSize}px; fill: ${t.medallionDateColor}; }`,
        `${scopeSelector} ${ns} .underlay { fill: ${underlayFill}; stroke: none; }`,
        `${scopeSelector} ${ns} .background { fill: ${t.medallionFill}; stroke: none; }`,
        `${scopeSelector} ${ns} .frame { fill: none; stroke: ${t.medallionStroke}; stroke-width: ${t.medallionOuterStrokeWidth}px; pointer-events: none; }`,
        `${scopeSelector} ${ns} .frame-inner { fill: none; stroke: ${t.medallionStroke}; stroke-width: ${t.medallionInnerStrokeWidth}px; pointer-events: none; }`,
        `${scopeSelector} ${ns} .divider { fill: none; stroke: ${t.medallionDividerColor}; stroke-width: 0.65px; pointer-events: none; }`,
        `${scopeSelector} ${ns} .photo-frame { fill: none; stroke: ${t.medallionPhotoBorderColor}; stroke-width: 0.7px; pointer-events: none; }`,
        `${scopeSelector} ${ns} .selection-ring { fill: none; stroke: none; pointer-events: none; }`,
      ];

      rules.push(
        ...paletteCss({
          prefix: `${scopeSelector} ${ns}`,
          schemes,
          colorTarget: t.colorTarget,
          parts: { frame: '.frame' },
        }),
      );
      if (t.colorTarget === 'frame') {
        rules.push(
          ...paletteCss({
            prefix: `${scopeSelector} ${ns}`,
            schemes,
            colorTarget: 'frame',
            parts: { frame: '.frame-inner' },
          }),
        );
      }
      return rules.join('\n');
    },

    sizeNodes(
      nodes: readonly SizeNodeInput[],
      ctx: {
        direction: Direction;
        theme: TTheme;
        measurer: TextMeasurer;
        problems: Problem[];
      },
    ): Map<string, MeasuredNode> {
      const t = mergeNodeTheme(ctx.theme);
      const map = new Map<string, MeasuredNode>();
      const isHoriz = isHorizontalDirection(ctx.direction);

      for (const input of nodes) {
        const hasIndi = input.indiId !== undefined;
        const hasSpouse = input.spouseId !== undefined;
        const personCount = (hasIndi ? 1 : 0) + (hasSpouse ? 1 : 0);
        const diameter = personCount >= 2 ? t.coupleDiameter : t.singleDiameter;
        const radius = diameter / 2;
        const outerHalf = radius + t.medallionOuterStrokeWidth / 2;
        const absSpan = screenSizeToAbstract(
          outerHalf * 2,
          outerHalf * 2,
          ctx.direction,
        );
        const halfAlong = absSpan.along / 2;
        const halfAcross = absSpan.across / 2;

        const regions: Region[] = [];
        if (personCount >= 2 && input.indiId && input.spouseId) {
          if (isHoriz) {
            regions.push({
              kind: 'person',
              id: input.indiId,
              x: -radius,
              y: -radius,
              width: radius,
              height: diameter,
            });
            regions.push({
              kind: 'person',
              id: input.spouseId,
              x: 0,
              y: -radius,
              width: radius,
              height: diameter,
            });
          } else {
            const sign = ctx.direction === 'up' ? -1 : 1;
            regions.push({
              kind: 'person',
              id: input.indiId,
              x: -radius,
              y: sign === 1 ? -radius : 0,
              width: diameter,
              height: radius,
            });
            regions.push({
              kind: 'person',
              id: input.spouseId,
              x: -radius,
              y: sign === 1 ? 0 : -radius,
              width: diameter,
              height: radius,
            });
          }
        } else {
          const singleId = input.indiId ?? input.spouseId;
          if (singleId) {
            regions.push({
              kind: 'person',
              id: singleId,
              x: -radius,
              y: -radius,
              width: diameter,
              height: diameter,
            });
          }
        }

        map.set(input.nodeId, {
          extents: {
            alongBefore: halfAlong,
            alongAfter: halfAlong,
            acrossBefore: halfAcross,
            acrossAfter: halfAcross,
          },
          anchors: {
            indiParents: { along: 0, across: 0 },
            spouseParents: { along: 0, across: 0 },
            children: { along: 0, across: 0 },
          },
          expanderAnchors: {
            indiParents: {
              along: -halfAlong,
              across: personCount >= 2 ? -radius / 3 : 0,
            },
            spouseParents: {
              along: -halfAlong,
              across: personCount >= 2 ? radius / 3 : 0,
            },
            children: { along: halfAlong, across: 0 },
          },
          regions,
        });
      }

      return map;
    },

    drawNode(
      group: SVGGElement,
      node: LayoutNode,
      ctx: {
        direction: Direction;
        theme: TTheme;
        helpers: DrawHelpers;
        instanceId?: string | undefined;
        measurer?: TextMeasurer | undefined;
      },
    ): void {
      const doc = group.ownerDocument;
      const t = mergeNodeTheme(ctx.theme);
      const hasIndi = node.indiId !== undefined;
      const hasSpouse = node.spouseId !== undefined;
      const isCouple = hasIndi && hasSpouse;
      const diameter = isCouple ? t.coupleDiameter : t.singleDiameter;
      const radius = diameter / 2;
      const innerR = Math.max(
        4,
        radius -
          t.medallionOuterStrokeWidth / 2 -
          t.medallionRingGap -
          t.medallionInnerStrokeWidth / 2,
      );
      const usableR = Math.max(4, innerR - t.medallionInnerStrokeWidth / 2 - 2);
      const selR = Math.max(2, usableR - 1);
      const measurer = ctx.measurer ?? FALLBACK_MEASURER;
      const nameFont: FontSpec = {
        fontFamily: t.fontFamily,
        fontSize: t.medallionFontSize,
        fontStyle: 'italic',
      };
      const dateFont: FontSpec = {
        fontFamily: t.fontFamily,
        fontSize: t.medallionDateFontSize,
        fontStyle: 'italic',
      };

      const wrapper = doc.createElementNS(SVG_NS, 'g');
      wrapper.setAttribute('class', namespace);
      group.appendChild(wrapper);

      const underlay = doc.createElementNS(SVG_NS, 'circle');
      underlay.setAttribute('class', 'underlay');
      underlay.setAttribute('cx', '0');
      underlay.setAttribute('cy', '0');
      underlay.setAttribute('r', fmt(radius));
      wrapper.appendChild(underlay);

      const appendLines = (parent: SVGGElement, slots: readonly TextSlot[]) => {
        for (const slot of slots) {
          const el = doc.createElementNS(SVG_NS, 'text');
          el.setAttribute('class', slot.isDate ? 'dates' : 'name');
          el.setAttribute('text-anchor', 'middle');
          el.setAttribute('x', '0');
          el.setAttribute('y', fmt(slot.y));
          el.textContent = slot.text;
          parent.appendChild(el);
        }
      };

      const appendPhoto = (
        parent: SVGGElement,
        url: string,
        x: number,
        y: number,
        width: number,
        height: number,
      ) => {
        const clipId = nextClipId(ctx.instanceId);
        const clip = doc.createElementNS(SVG_NS, 'clipPath');
        clip.setAttribute('id', clipId);
        const clipRect = doc.createElementNS(SVG_NS, 'rect');
        clipRect.setAttribute('x', fmt(x));
        clipRect.setAttribute('y', fmt(y));
        clipRect.setAttribute('width', fmt(width));
        clipRect.setAttribute('height', fmt(height));
        clipRect.setAttribute('rx', '1.2');
        clip.appendChild(clipRect);
        parent.appendChild(clip);

        const img = doc.createElementNS(SVG_NS, 'image');
        img.setAttribute('class', 'image');
        img.setAttribute('href', url);
        img.setAttribute('x', fmt(x));
        img.setAttribute('y', fmt(y));
        img.setAttribute('width', fmt(width));
        img.setAttribute('height', fmt(height));
        img.setAttribute('preserveAspectRatio', 'xMidYMin slice');
        img.setAttribute('clip-path', `url(#${clipId})`);
        parent.appendChild(img);

        const border = doc.createElementNS(SVG_NS, 'rect');
        border.setAttribute('class', 'photo-frame');
        border.setAttribute('x', fmt(x));
        border.setAttribute('y', fmt(y));
        border.setAttribute('width', fmt(width));
        border.setAttribute('height', fmt(height));
        border.setAttribute('rx', '1.2');
        parent.appendChild(border);
      };

      const makeCircle = (cls: string, r: number): SVGCircleElement => {
        const c = doc.createElementNS(SVG_NS, 'circle');
        c.setAttribute('class', cls);
        c.setAttribute('cx', '0');
        c.setAttribute('cy', '0');
        c.setAttribute('r', fmt(r));
        return c;
      };

      const makeArc = (
        cls: string,
        r: number,
        sweep: 0 | 1,
      ): SVGPathElement => {
        const p = doc.createElementNS(SVG_NS, 'path');
        p.setAttribute('class', cls);
        p.setAttribute(
          'd',
          `M ${fmt(-r)} 0 A ${fmt(r)} ${fmt(r)} 0 0 ${sweep} ${fmt(r)} 0`,
        );
        return p;
      };

      if (isCouple && node.indiId && node.spouseId) {
        const indi = graph.getPerson(node.indiId);
        const spouse = graph.getPerson(node.spouseId);
        const indiImg = resolvePortraitUrl(indi, options.imageUrlPolicy);
        const spouseImg = resolvePortraitUrl(spouse, options.imageUrlPolicy);
        const hasAnyPhoto = Boolean(indiImg || spouseImg);

        const topG = doc.createElementNS(SVG_NS, 'g');
        const topBg = doc.createElementNS(SVG_NS, 'path');
        topBg.setAttribute('class', 'background');
        topBg.setAttribute(
          'd',
          `M ${fmt(-radius)} 0 A ${fmt(radius)} ${fmt(radius)} 0 0 1 ${fmt(radius)} 0 Z`,
        );
        topG.appendChild(topBg);
        topG.appendChild(makeArc('selection-ring', selR, 1));
        wrapper.appendChild(topG);
        ctx.helpers.markPerson(topG, node.indiId);

        const botG = doc.createElementNS(SVG_NS, 'g');
        const botBg = doc.createElementNS(SVG_NS, 'path');
        botBg.setAttribute('class', 'background');
        botBg.setAttribute(
          'd',
          `M ${fmt(-radius)} 0 A ${fmt(radius)} ${fmt(radius)} 0 0 0 ${fmt(radius)} 0 Z`,
        );
        botG.appendChild(botBg);
        botG.appendChild(makeArc('selection-ring', selR, 0));
        wrapper.appendChild(botG);
        ctx.helpers.markPerson(botG, node.spouseId);

        if (hasAnyPhoto) {
          // Framed portrait(s) in the upper half, compact couple names below (matches original).
          const photoGroup = doc.createElementNS(SVG_NS, 'g');
          photoGroup.setAttribute('pointer-events', 'none');
          if (indiImg && spouseImg) {
            const gap = 2.5;
            const pw = usableR * 0.62;
            const ph = usableR * 0.8;
            const py = -usableR * 0.68;
            appendPhoto(photoGroup, indiImg, -pw - gap / 2, py, pw, ph);
            appendPhoto(photoGroup, spouseImg, gap / 2, py, pw, ph);
          } else {
            const url = indiImg ?? spouseImg!;
            const pw = usableR * 0.78;
            const ph = usableR * 0.84;
            appendPhoto(photoGroup, url, -pw / 2, -usableR * 0.72, pw, ph);
          }
          wrapper.appendChild(photoGroup);

          const textGroup = doc.createElementNS(SVG_NS, 'g');
          textGroup.setAttribute('pointer-events', 'none');
          const indiLabel = compactInlineLabel(
            indi,
            options.unnamedLabel,
            showYears,
          );
          const spouseLabel = compactInlineLabel(
            spouse,
            options.unnamedLabel,
            showYears,
          );
          const compactFont: FontSpec = {
            ...nameFont,
            fontSize: Math.max(7.2, t.medallionFontSize - 1.5),
          };
          const row1Y = usableR * 0.34;
          const row2Y = usableR * 0.6;
          for (const [label, ry] of [
            [indiLabel, row1Y],
            [spouseLabel, row2Y],
          ] as const) {
            if (!label) continue;
            const maxW = Math.max(16, chordWidthAtY(usableR, ry) - 4);
            const fitted = truncateTextWithEllipsis(
              label,
              maxW,
              compactFont,
              measurer,
            );
            if (!fitted) continue;
            const el = doc.createElementNS(SVG_NS, 'text');
            el.setAttribute('class', 'dates');
            el.setAttribute('text-anchor', 'middle');
            el.setAttribute('x', '0');
            el.setAttribute('y', fmt(ry));
            el.textContent = fitted;
            textGroup.appendChild(el);
          }
          wrapper.appendChild(textGroup);
        } else {
          // Clean dual-stacked italic serif typography separated by a hairline rule.
          const topSlots = layoutPersonTextLines(
            indi,
            options.unnamedLabel,
            usableR,
            -usableR * 0.84,
            -4,
            nameFont,
            dateFont,
            measurer,
            3,
            showYears,
          );
          appendLines(topG, topSlots);

          const divHalf = Math.min(20, usableR * 0.42);
          const divider = doc.createElementNS(SVG_NS, 'line');
          divider.setAttribute('class', 'divider');
          divider.setAttribute('x1', fmt(-divHalf));
          divider.setAttribute('y1', '0');
          divider.setAttribute('x2', fmt(divHalf));
          divider.setAttribute('y2', '0');
          wrapper.appendChild(divider);

          const botSlots = layoutPersonTextLines(
            spouse,
            options.unnamedLabel,
            usableR,
            4,
            usableR * 0.84,
            nameFont,
            dateFont,
            measurer,
            3,
            showYears,
          );
          appendLines(botG, botSlots);
        }

        if (t.colorTarget === 'frame') {
          topG.appendChild(makeArc('frame', radius, 1));
          topG.appendChild(makeArc('frame-inner', innerR, 1));
          botG.appendChild(makeArc('frame', radius, 0));
          botG.appendChild(makeArc('frame-inner', innerR, 0));
        } else {
          wrapper.appendChild(makeCircle('frame', radius));
          wrapper.appendChild(makeCircle('frame-inner', innerR));
        }
      } else {
        const singleId = node.indiId ?? node.spouseId;
        const person = singleId ? graph.getPerson(singleId) : undefined;
        const imgUrl = resolvePortraitUrl(person, options.imageUrlPolicy);

        const pGroup = doc.createElementNS(SVG_NS, 'g');
        pGroup.appendChild(makeCircle('background', radius));

        if (imgUrl) {
          const pw = usableR * 0.86;
          const ph = usableR * 0.96;
          appendPhoto(pGroup, imgUrl, -pw / 2, -usableR * 0.72, pw, ph);
          const slots = layoutPersonTextLines(
            person,
            options.unnamedLabel,
            usableR,
            usableR * 0.28,
            usableR * 0.84,
            { ...nameFont, fontSize: Math.max(7.2, t.medallionFontSize - 1.2) },
            {
              ...dateFont,
              fontSize: Math.max(6.8, t.medallionDateFontSize - 0.8),
            },
            measurer,
            2,
            showYears,
          );
          appendLines(pGroup, slots);
        } else {
          const slots = layoutPersonTextLines(
            person,
            options.unnamedLabel,
            usableR,
            -usableR * 0.76,
            usableR * 0.76,
            nameFont,
            dateFont,
            measurer,
            3,
            showYears,
          );
          appendLines(pGroup, slots);
        }

        if (singleId) {
          ctx.helpers.markPerson(pGroup, singleId);
        }
        pGroup.appendChild(makeCircle('selection-ring', selR));
        pGroup.appendChild(makeCircle('frame', radius));
        pGroup.appendChild(makeCircle('frame-inner', innerR));
        wrapper.appendChild(pGroup);
      }
    },
  };
}

function compactInlineLabel(
  person: PersonRecord | undefined,
  unnamedLabel: string | undefined,
  showYears: boolean,
): string {
  const { first, last } = buildPersonNameParts(person, unnamedLabel);
  const name =
    first && last ? `${first.split(/\s+/)[0]} ${last}` : first || last;
  if (!showYears) return name;
  const years = formatBotanicalYears(person);
  if (name && years) return `${name} ${years}`;
  return name || years;
}

function nodeRadius(node: LayoutNode): number {
  return Math.max(node.bounds.width, node.bounds.height) / 2;
}

interface BranchSample {
  x: number;
  y: number;
  tx: number;
  ty: number;
  hw: number;
  t: number;
  dist: number;
}

interface ComputedBranch {
  id: string;
  samples: BranchSample[];
  totalDist: number;
  startWidth: number;
  endWidth: number;
  isAdditionalMarriage: boolean;
}

function evalCubic(
  p0: Point,
  p1: Point,
  p2: Point,
  p3: Point,
  t: number,
): Point {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return {
    x:
      mt2 * mt * p0.x + 3 * mt2 * t * p1.x + 3 * mt * t2 * p2.x + t2 * t * p3.x,
    y:
      mt2 * mt * p0.y + 3 * mt2 * t * p1.y + 3 * mt * t2 * p2.y + t2 * t * p3.y,
  };
}

function computeSubtreeWeights(
  nodes: readonly LayoutNode[],
  links: readonly LayoutLink[],
): Map<string, number> {
  const children = new Map<string, string[]>();
  for (const link of links) {
    if (link.kind !== 'parentChild') continue;
    let list = children.get(link.fromNodeId);
    if (!list) {
      list = [];
      children.set(link.fromNodeId, list);
    }
    list.push(link.toNodeId);
  }
  const weights = new Map<string, number>();
  const visiting = new Set<string>();
  const visit = (id: string): number => {
    const cached = weights.get(id);
    if (cached !== undefined) return cached;
    if (visiting.has(id)) return 1;
    visiting.add(id);
    let total = 1;
    const kids = children.get(id);
    if (kids) {
      for (const kid of kids) total += visit(kid);
    }
    visiting.delete(id);
    weights.set(id, total);
    return total;
  };
  for (const n of nodes) visit(n.id);
  return weights;
}

function computeBranches(
  nodes: readonly LayoutNode[],
  links: readonly LayoutLink[],
  theme: BotanicalTheme,
): ComputedBranch[] {
  const nodeMap = new Map<string, LayoutNode>();
  for (const n of nodes) nodeMap.set(n.id, n);

  const weights = computeSubtreeWeights(nodes, links);
  let maxWeight = 1;
  for (const w of weights.values()) {
    if (w > maxWeight) maxWeight = w;
  }

  const widthForWeight = (w: number): number => {
    if (maxWeight <= 1) return theme.minBranchWidth * 1.3;
    const norm = (Math.pow(w, 0.44) - 1) / (Math.pow(maxWeight, 0.44) - 1);
    return (
      theme.minBranchWidth +
      (theme.maxBranchWidth - theme.minBranchWidth) *
        Math.max(0, Math.min(1, norm))
    );
  };

  // Group parent-child links by parent sorted left-to-right so siblings fan naturally from a shared fork.
  const byParent = new Map<string, LayoutLink[]>();
  const extraLinks: LayoutLink[] = [];
  for (const link of links) {
    if (link.kind === 'additionalMarriage') {
      extraLinks.push(link);
      continue;
    }
    let list = byParent.get(link.fromNodeId);
    if (!list) {
      list = [];
      byParent.set(link.fromNodeId, list);
    }
    list.push(link);
  }

  const branches: ComputedBranch[] = [];

  for (const [parentId, siblingLinks] of byParent) {
    const parent = nodeMap.get(parentId);
    if (!parent) continue;
    const parentR = nodeRadius(parent);
    const parentWeight = weights.get(parentId) ?? 1;

    const sorted = siblingLinks
      .map((link) => ({ link, child: nodeMap.get(link.toNodeId) }))
      .filter((e): e is { link: LayoutLink; child: LayoutNode } =>
        Boolean(e.child),
      )
      .sort((a, b) => a.child.x - b.child.x);

    let maxAbsDx = 1;
    for (const { child } of sorted) {
      const adx = Math.abs(child.x - parent.x);
      if (adx > maxAbsDx) maxAbsDx = adx;
    }

    const parentTopY = parent.y - parentR;
    const count = sorted.length;

    for (let i = 0; i < count; i++) {
      const { link, child } = sorted[i]!;
      const childR = nodeRadius(child);
      const childBottomY = child.y + childR;
      const gapY = Math.max(24, parentTopY - childBottomY);
      const dx = child.x - parent.x;
      const absDx = Math.abs(dx);
      const normDist = count > 1 ? absDx / maxAbsDx : 0;

      const childWeight = weights.get(child.id) ?? 1;
      const endWidth = widthForWeight(childWeight);
      const startWidth =
        count === 1
          ? Math.max(endWidth, widthForWeight(parentWeight) * 0.96)
          : Math.min(
              theme.maxBranchWidth,
              endWidth * 1.48 +
                Math.max(0, widthForWeight(parentWeight) - endWidth) * 0.22,
            );

      const fanFrac = count > 1 ? (i / (count - 1)) * 2 - 1 : 0;
      const spreadX = fanFrac * Math.min(4.5, startWidth * 0.28);

      const p0: Point = {
        x: parent.x + spreadX * 0.35,
        y: parent.y - parentR * 0.45,
      };
      const p3: Point = {
        x: child.x,
        y: child.y + childR * 0.62,
      };

      let p1: Point;
      let p2: Point;
      if (absDx < 16) {
        // Nearly vertical rising trunk/stem
        p1 = { x: p0.x, y: parentTopY - gapY * 0.4 };
        p2 = { x: p3.x, y: childBottomY + gapY * 0.38 };
      } else {
        // Siblings rise tightly bundled out of a central fork crotch, then arch
        // gracefully outward and sweep upward into the bottom of each child medallion.
        const dir = dx >= 0 ? 1 : -1;
        const forkRise = gapY * (0.28 + 0.16 * (1 - normDist));
        p1 = {
          x: parent.x + spreadX + dir * Math.min(absDx * 0.1, 22),
          y: parentTopY - forkRise,
        };
        const underPull = Math.min(absDx * 0.32, 95);
        p2 = {
          x: child.x - dir * underPull,
          y: childBottomY + gapY * (0.44 + 0.12 * normDist),
        };
      }

      const rng = createRng(hashString(link.id));
      const approxLen = Math.hypot(dx, gapY) + Math.abs(p1.y - p0.y) * 0.3;
      const steps = Math.max(12, Math.min(34, Math.round(approxLen / 18)));
      const phase1 = rng() * Math.PI * 2;
      const phase2 = rng() * Math.PI * 2;
      const freq1 = 2 + rng() * 1.5;
      const freq2 = 4.5 + rng() * 2.5;
      const gnarlAmp = Math.min(5.5, 1.4 + approxLen * 0.011);
      const knotT = 0.28 + rng() * 0.44;
      const knotStrength = 0.1 + rng() * 0.12;

      const rawPts: Point[] = [];
      for (let s = 0; s <= steps; s++) {
        rawPts.push(evalCubic(p0, p1, p2, p3, s / steps));
      }

      // Apply smooth perpendicular organic undulation pinned at endpoints.
      const pts: Point[] = new Array(rawPts.length);
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const prev = rawPts[Math.max(0, s - 1)]!;
        const next = rawPts[Math.min(steps, s + 1)]!;
        const vx = next.x - prev.x;
        const vy = next.y - prev.y;
        const len = Math.hypot(vx, vy) || 1;
        const nx = -vy / len;
        const ny = vx / len;
        const env = Math.sin(Math.PI * t);
        // Stronger taper of undulation very close to endpoints
        const env2 =
          env * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t))), 0.35);
        const wobble =
          (Math.sin(t * Math.PI * freq1 + phase1) * 0.72 +
            Math.sin(t * Math.PI * freq2 + phase2) * 0.28) *
          gnarlAmp *
          env2;
        const base = rawPts[s]!;
        pts[s] = { x: base.x + nx * wobble, y: base.y + ny * wobble };
      }

      const samples: BranchSample[] = new Array(pts.length);
      let accDist = 0;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const cur = pts[s]!;
        if (s > 0) {
          accDist += Math.hypot(cur.x - pts[s - 1]!.x, cur.y - pts[s - 1]!.y);
        }
        const prev = pts[Math.max(0, s - 1)]!;
        const next = pts[Math.min(steps, s + 1)]!;
        const vx = next.x - prev.x;
        const vy = next.y - prev.y;
        const len = Math.hypot(vx, vy) || 1;

        // Smooth taper with gentle flare at the fork collar (t near 0) and a subtle organic knot.
        const flare = Math.pow(1 - t, 3.2) * 0.32;
        const taper = startWidth + (endWidth - startWidth) * Math.pow(t, 0.72);
        const knot = Math.exp(-Math.pow((t - knotT) / 0.11, 2)) * knotStrength;
        const hw = Math.max(0.75, (taper * (1 + flare + knot)) / 2);

        samples[s] = {
          x: cur.x,
          y: cur.y,
          tx: vx / len,
          ty: vy / len,
          hw,
          t,
          dist: accDist,
        };
      }

      branches.push({
        id: link.id,
        samples,
        totalDist: accDist,
        startWidth,
        endWidth,
        isAdditionalMarriage: false,
      });
    }
  }

  for (const link of extraLinks) {
    const fromNode = nodeMap.get(link.fromNodeId);
    const toNode = nodeMap.get(link.toNodeId);
    if (!fromNode || !toNode) continue;
    const p0: Point = { x: fromNode.x, y: fromNode.y };
    const p3: Point = { x: toNode.x, y: toNode.y };
    const midX = (p0.x + p3.x) / 2;
    const midY = (p0.y + p3.y) / 2;
    const p1: Point = { x: (p0.x + midX) / 2, y: midY + 4 };
    const p2: Point = { x: (midX + p3.x) / 2, y: midY - 4 };
    const steps = 10;
    const samples: BranchSample[] = [];
    let accDist = 0;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const cur = evalCubic(p0, p1, p2, p3, t);
      if (s > 0) {
        accDist += Math.hypot(
          cur.x - samples[s - 1]!.x,
          cur.y - samples[s - 1]!.y,
        );
      }
      const next = evalCubic(p0, p1, p2, p3, Math.min(1, t + 0.05));
      const prev = evalCubic(p0, p1, p2, p3, Math.max(0, t - 0.05));
      const vx = next.x - prev.x;
      const vy = next.y - prev.y;
      const len = Math.hypot(vx, vy) || 1;
      const pinch = 0.72 + 0.28 * Math.abs(t * 2 - 1);
      samples.push({
        x: cur.x,
        y: cur.y,
        tx: vx / len,
        ty: vy / len,
        hw: 2.1 * pinch,
        t,
        dist: accDist,
      });
    }
    branches.push({
      id: link.id,
      samples,
      totalDist: accDist,
      startWidth: 4.2,
      endWidth: 4.2,
      isAdditionalMarriage: true,
    });
  }

  return branches;
}

function buildRibbonPath(samples: readonly BranchSample[]): string {
  const n = samples.length;
  if (n < 2) return '';
  const left: Point[] = new Array(n);
  const right: Point[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const s = samples[i]!;
    const nx = -s.ty;
    const ny = s.tx;
    left[i] = { x: s.x + nx * s.hw, y: s.y + ny * s.hw };
    right[i] = { x: s.x - nx * s.hw, y: s.y - ny * s.hw };
  }

  const parts: string[] = [`M ${fmt(left[0]!.x)} ${fmt(left[0]!.y)}`];
  for (let i = 1; i < n - 1; i++) {
    const mx = (left[i]!.x + left[i + 1]!.x) / 2;
    const my = (left[i]!.y + left[i + 1]!.y) / 2;
    parts.push(`Q ${fmt(left[i]!.x)} ${fmt(left[i]!.y)} ${fmt(mx)} ${fmt(my)}`);
  }
  parts.push(`L ${fmt(left[n - 1]!.x)} ${fmt(left[n - 1]!.y)}`);
  parts.push(`L ${fmt(right[n - 1]!.x)} ${fmt(right[n - 1]!.y)}`);
  for (let i = n - 2; i >= 1; i--) {
    const mx = (right[i]!.x + right[i - 1]!.x) / 2;
    const my = (right[i]!.y + right[i - 1]!.y) / 2;
    parts.push(
      `Q ${fmt(right[i]!.x)} ${fmt(right[i]!.y)} ${fmt(mx)} ${fmt(my)}`,
    );
  }
  parts.push(`L ${fmt(right[0]!.x)} ${fmt(right[0]!.y)} Z`);
  return parts.join(' ');
}

function buildOffsetSpinePath(
  samples: readonly BranchSample[],
  offsetFrac: number,
  tStart: number,
  tEnd: number,
): string {
  const pts: Point[] = [];
  for (const s of samples) {
    if (s.t < tStart || s.t > tEnd) continue;
    const nx = -s.ty;
    const ny = s.tx;
    pts.push({
      x: s.x + nx * s.hw * offsetFrac,
      y: s.y + ny * s.hw * offsetFrac,
    });
  }
  if (pts.length < 2) return '';
  const parts: string[] = [`M ${fmt(pts[0]!.x)} ${fmt(pts[0]!.y)}`];
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i]!.x + pts[i + 1]!.x) / 2;
    const my = (pts[i]!.y + pts[i + 1]!.y) / 2;
    parts.push(`Q ${fmt(pts[i]!.x)} ${fmt(pts[i]!.y)} ${fmt(mx)} ${fmt(my)}`);
  }
  parts.push(`L ${fmt(pts[pts.length - 1]!.x)} ${fmt(pts[pts.length - 1]!.y)}`);
  return parts.join(' ');
}

/**
 * Creates the clean archival paper / canvas background layer (`backgroundColor`).
 */
export function createBotanicalBackgroundLayer<
  TTheme extends CoreTheme = BotanicalTheme,
>(): Layer<TTheme> {
  return {
    id: 'botanical-background',
    slot: 'back',
    defaultTheme: {
      backgroundColor: BOTANICAL_SCENE_COLORS.backgroundColor,
    } as Partial<BotanicalTheme> as Partial<TTheme>,
    getCss(scopeSelector: string, theme: TTheme): string {
      const bg =
        (theme as Partial<BotanicalTheme>).backgroundColor ??
        BOTANICAL_SCENE_COLORS.backgroundColor;
      return `${scopeSelector} .botanical-bg { fill: ${bg}; }`;
    },
    render(ctx: LayerRenderContext<TTheme>): void {
      const { group, layout } = ctx;
      const doc = group.ownerDocument;
      while (group.firstChild) group.removeChild(group.firstChild);
      const [width, height] = layout.size;
      const [originX, originY] = layout.origin;
      if (width <= 0 || height <= 0) return;
      const rect = doc.createElementNS(SVG_NS, 'rect');
      rect.setAttribute('class', 'botanical-bg');
      rect.setAttribute('x', fmt(-originX));
      rect.setAttribute('y', fmt(-originY));
      rect.setAttribute('width', fmt(width));
      rect.setAttribute('height', fmt(height));
      group.appendChild(rect);
    },
  };
}

/**
 * Creates the engraved trunk with flared roots and horizontal ground-line
 * hatching beneath the root medallion (`inkColor`, `barkHighlightColor`,
 * `trunkWidth`).
 */
export function createBotanicalTrunkLayer<
  TTheme extends CoreTheme = BotanicalTheme,
>(): Layer<TTheme> {
  return {
    id: 'botanical-trunk',
    slot: 'back',
    defaultTheme: {
      inkColor: BOTANICAL_SCENE_COLORS.inkColor,
      barkHighlightColor: BOTANICAL_SCENE_COLORS.barkHighlightColor,
      trunkWidth: BOTANICAL_SCENE_COLORS.trunkWidth,
    } as Partial<BotanicalTheme> as Partial<TTheme>,
    getCss(scopeSelector: string, theme: TTheme): string {
      const t = mergeFullTheme(theme as Partial<BotanicalTheme>);
      return [
        `${scopeSelector} .botanical-trunk { fill: ${t.inkColor}; stroke: ${t.inkColor}; stroke-width: 0.5px; }`,
        `${scopeSelector} .botanical-trunk-bark { fill: none; stroke: ${t.barkHighlightColor}; stroke-linecap: round; opacity: 0.65; }`,
        `${scopeSelector} .botanical-ground { fill: none; stroke: ${t.inkColor}; stroke-linecap: round; }`,
      ].join('\n');
    },
    getBounds({ nodes }, { theme }): BoundingBox | null {
      const roots = nodes.filter((n) => n.isRoot);
      if (roots.length === 0) return null;
      const t = mergeFullTheme(theme as Partial<BotanicalTheme>);
      const halfSpan = Math.max(76, t.trunkWidth * 4.2);
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const r of roots) {
        const rr = nodeRadius(r);
        if (r.x - halfSpan < minX) minX = r.x - halfSpan;
        if (r.y < minY) minY = r.y;
        if (r.x + halfSpan > maxX) maxX = r.x + halfSpan;
        if (r.y + rr + 92 > maxY) maxY = r.y + rr + 92;
      }
      return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
    },
    render(ctx: LayerRenderContext<TTheme>): void {
      const { group, layout, theme } = ctx;
      const doc = group.ownerDocument;
      while (group.firstChild) group.removeChild(group.firstChild);
      const t = mergeFullTheme(theme as Partial<BotanicalTheme>);

      for (const r of layout.nodes) {
        if (!r.isRoot) continue;
        const rr = nodeRadius(r);
        const topY = rr * 0.5;
        const baseY = rr + 70;
        const midY = (topY + baseY) / 2;
        const hw = t.trunkWidth / 2;
        const rootFlare = Math.max(40, hw * 4.6);
        const rng = createRng(hashString(`trunk:${r.id}`));

        const tg = doc.createElementNS(SVG_NS, 'g');
        tg.setAttribute('transform', `translate(${fmt(r.x)}, ${fmt(r.y)})`);

        // Main flared trunk silhouette with subtle organic contour and buttress roots.
        const trunkPath = doc.createElementNS(SVG_NS, 'path');
        trunkPath.setAttribute('class', 'botanical-trunk');
        trunkPath.setAttribute(
          'd',
          [
            `M ${fmt(hw)} ${fmt(topY)}`,
            `C ${fmt(hw * 0.92)} ${fmt(midY - 8)} ${fmt(hw * 0.88)} ${fmt(midY + 12)} ${fmt(hw * 1.18)} ${fmt(baseY - 22)}`,
            `C ${fmt(hw * 1.75)} ${fmt(baseY - 8)} ${fmt(rootFlare * 0.62)} ${fmt(baseY - 1)} ${fmt(rootFlare)} ${fmt(baseY + 2)}`,
            `Q ${fmt(rootFlare * 0.56)} ${fmt(baseY + 4.5)} ${fmt(rootFlare * 0.28)} ${fmt(baseY + 3.5)}`,
            `Q ${fmt(hw * 0.6)} ${fmt(baseY + 6)} 0 ${fmt(baseY + 4)}`,
            `Q ${fmt(-hw * 0.6)} ${fmt(baseY + 6.5)} ${fmt(-rootFlare * 0.26)} ${fmt(baseY + 3.5)}`,
            `Q ${fmt(-rootFlare * 0.58)} ${fmt(baseY + 4.5)} ${fmt(-rootFlare)} ${fmt(baseY + 2)}`,
            `C ${fmt(-rootFlare * 0.6)} ${fmt(baseY - 1)} ${fmt(-hw * 1.75)} ${fmt(baseY - 8)} ${fmt(-hw * 1.18)} ${fmt(baseY - 22)}`,
            `C ${fmt(-hw * 0.86)} ${fmt(midY + 12)} ${fmt(-hw * 0.94)} ${fmt(midY - 8)} ${fmt(-hw)} ${fmt(topY)} Z`,
          ].join(' '),
        );
        tg.appendChild(trunkPath);

        // Engraved bark highlight/grain strokes.
        const barkOffsets = [-0.52, -0.18, 0.14, 0.48];
        for (const off of barkOffsets) {
          const y0 = topY + 6 + rng() * 8;
          const y1 = baseY - 10 + rng() * 8;
          const xTop = off * hw;
          const xMid = off * hw * 0.82 + (rng() - 0.5) * 1.6;
          const xBot = off * rootFlare * 0.52;
          const bark = doc.createElementNS(SVG_NS, 'path');
          bark.setAttribute('class', 'botanical-trunk-bark');
          bark.setAttribute('stroke-width', fmt(0.65 + rng() * 0.45));
          bark.setAttribute(
            'stroke-dasharray',
            `${fmt(6 + rng() * 9)} ${fmt(2.5 + rng() * 3.5)}`,
          );
          bark.setAttribute(
            'd',
            `M ${fmt(xTop)} ${fmt(y0)} C ${fmt(xMid)} ${fmt(midY - 6)} ${fmt(xMid * 1.15)} ${fmt(baseY - 22)} ${fmt(xBot)} ${fmt(y1)}`,
          );
          tg.appendChild(bark);
        }

        // Delicate engraved horizontal ground hatching and grass blades.
        const groundSpan = Math.max(68, rootFlare * 1.72);
        const rows = [
          { dy: 2.5, span: groundSpan * 0.95, w: 0.95, segs: 3 },
          { dy: 5.0, span: groundSpan * 1.0, w: 0.8, segs: 4 },
          { dy: 7.4, span: groundSpan * 0.84, w: 0.7, segs: 3 },
          { dy: 9.8, span: groundSpan * 0.66, w: 0.6, segs: 3 },
          { dy: 12.2, span: groundSpan * 0.48, w: 0.55, segs: 2 },
          { dy: 14.5, span: groundSpan * 0.3, w: 0.45, segs: 2 },
        ];
        for (const row of rows) {
          const total = row.span * 2;
          const segW = total / row.segs;
          for (let s = 0; s < row.segs; s++) {
            const x1 = -row.span + s * segW + rng() * 4;
            const x2 = x1 + segW * (0.68 + rng() * 0.28);
            if (x2 <= x1 + 3) continue;
            const line = doc.createElementNS(SVG_NS, 'path');
            line.setAttribute('class', 'botanical-ground');
            line.setAttribute('stroke-width', fmt(row.w));
            line.setAttribute('opacity', fmt(0.65 + rng() * 0.3));
            const y = baseY + row.dy + (rng() - 0.5) * 0.7;
            const cy = y + (rng() - 0.5) * 1.0;
            line.setAttribute(
              'd',
              `M ${fmt(x1)} ${fmt(y)} Q ${fmt((x1 + x2) / 2)} ${fmt(cy)} ${fmt(x2)} ${fmt(y + (rng() - 0.5) * 0.6)}`,
            );
            tg.appendChild(line);
          }
        }

        // Tiny tufts of grass beside the flared roots.
        for (const side of [-1, 1] as const) {
          for (let g = 0; g < 3; g++) {
            const gx = side * (rootFlare * (0.42 + g * 0.26) + rng() * 4);
            const gy = baseY + 2.5;
            const gh = 4 + rng() * 4.5;
            const lean = side * (1.8 + rng() * 3.2);
            const blade = doc.createElementNS(SVG_NS, 'path');
            blade.setAttribute('class', 'botanical-ground');
            blade.setAttribute('stroke-width', '0.65');
            blade.setAttribute(
              'd',
              `M ${fmt(gx)} ${fmt(gy)} Q ${fmt(gx + lean * 0.4)} ${fmt(gy - gh * 0.6)} ${fmt(gx + lean)} ${fmt(gy - gh)}`,
            );
            tg.appendChild(blade);
          }
        }

        group.appendChild(tg);
      }
    },
  };
}

/**
 * Generates SVG path data for a delicate compound ink-drawn leaf sprig pointing
 * along the positive X axis from `(0, 0)`.
 */
function leafSprigPaths(variant: number): { stem: string; leaves: string } {
  const leaf = (
    x: number,
    y: number,
    angleDeg: number,
    len: number,
    wid: number,
  ): string => {
    const rad = (angleDeg * Math.PI) / 180;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    const pt = (lx: number, ly: number) =>
      `${fmt(x + lx * c - ly * s)} ${fmt(y + lx * s + ly * c)}`;
    return (
      `M ${pt(0, 0)} ` +
      `C ${pt(len * 0.28, -wid)} ${pt(len * 0.72, -wid * 0.85)} ${pt(len, 0)} ` +
      `C ${pt(len * 0.72, wid * 0.85)} ${pt(len * 0.28, wid)} ${pt(0, 0)} Z`
    );
  };

  if (variant === 0) {
    // 5-leaflet graceful ash-like sprig with subtle hand-inked asymmetry
    return {
      stem: 'M 0 0 Q 10 -2.6 22 -0.4',
      leaves: [
        leaf(5.5, -1.1, -52, 8.2, 2.7),
        leaf(6.8, -1.0, 42, 7.6, 2.6),
        leaf(13.2, -1.6, -40, 8.8, 2.9),
        leaf(14.6, -1.3, 35, 8.0, 2.7),
        leaf(21.2, -0.5, -4, 9.2, 2.8),
      ].join(' '),
    };
  }
  if (variant === 1) {
    // Forked botanical cluster spray (two tiny diverging shoots like an engraved tree)
    return {
      stem: 'M 0 0 Q 12 2.4 26 0.2 M 9 1.3 Q 15 -4.5 21 -8.5',
      leaves: [
        leaf(5.2, 0.8, 48, 7.2, 2.5),
        leaf(13.0, 1.8, 40, 8.6, 2.8),
        leaf(19.6, 1.3, -30, 7.8, 2.6),
        leaf(20.2, 1.3, 32, 7.6, 2.5),
        leaf(25.6, 0.3, 4, 8.8, 2.7),
        leaf(14.5, -4.0, -76, 7.0, 2.4),
        leaf(16.0, -4.8, -4, 6.8, 2.3),
        leaf(20.4, -8.1, -36, 7.8, 2.5),
      ].join(' '),
    };
  }
  // 3-leaflet delicate shoot
  return {
    stem: 'M 0 0 Q 7.5 -1.8 15 0.2',
    leaves: [
      leaf(6.2, -0.9, -46, 7.6, 2.5),
      leaf(7.6, -0.8, 44, 7.2, 2.4),
      leaf(14.4, 0.1, -3, 8.2, 2.6),
    ].join(' '),
  };
}

interface PlacedSprig {
  x: number;
  y: number;
  angleDeg: number;
  scale: number;
  variant: number;
}

function computeLeafSprigs(
  nodes: readonly LayoutNode[],
  branches: readonly ComputedBranch[],
): PlacedSprig[] {
  const circles = nodes.map((n) => ({ x: n.x, y: n.y, r: nodeRadius(n) }));
  const hitsNode = (px: number, py: number, pad: number): boolean => {
    for (const c of circles) {
      const dx = px - c.x;
      const dy = py - c.y;
      const limit = c.r + pad;
      if (dx * dx + dy * dy < limit * limit) return true;
    }
    return false;
  };

  const sprigs: PlacedSprig[] = [];
  for (const branch of branches) {
    if (branch.isAdditionalMarriage || branch.samples.length < 3) continue;
    const rng = createRng(hashString(`leaves:${branch.id}`));
    const spacing = 48 + rng() * 16;
    const desiredCount = Math.max(
      1,
      Math.min(8, Math.floor((branch.totalDist - 36) / spacing) + 1),
    );
    let side: 1 | -1 = rng() < 0.5 ? 1 : -1;

    for (let k = 0; k < desiredCount; k++) {
      const baseT = 0.2 + ((k + 0.5) / desiredCount) * 0.62;
      const jitter = (rng() - 0.5) * (0.28 / desiredCount);
      const targetT = Math.max(0.18, Math.min(0.84, baseT + jitter));
      const idx = Math.min(
        branch.samples.length - 1,
        Math.max(0, Math.round(targetT * (branch.samples.length - 1))),
      );
      const s = branch.samples[idx]!;
      const tangentDeg = (Math.atan2(s.ty, s.tx) * 180) / Math.PI;
      const spreadDeg = 34 + rng() * 30;
      const angleDeg = tangentDeg + side * spreadDeg;
      const angleRad = (angleDeg * Math.PI) / 180;
      const scale = 0.92 + Math.min(0.4, s.hw * 0.055) + rng() * 0.18;
      const variant = rng() < 0.4 ? 0 : rng() < 0.75 ? 1 : 2;
      const reach = (variant === 1 ? 30 : variant === 0 ? 24 : 18) * scale;

      const nx = -s.ty * side;
      const ny = s.tx * side;
      const ax = s.x + nx * (s.hw * 0.78);
      const ay = s.y + ny * (s.hw * 0.78);
      const midX = ax + Math.cos(angleRad) * (reach * 0.55);
      const midY = ay + Math.sin(angleRad) * (reach * 0.55);
      const tipX = ax + Math.cos(angleRad) * reach;
      const tipY = ay + Math.sin(angleRad) * reach;

      if (
        !hitsNode(ax, ay, 3) &&
        !hitsNode(midX, midY, 6) &&
        !hitsNode(tipX, tipY, 5)
      ) {
        sprigs.push({ x: ax, y: ay, angleDeg, scale, variant });
      }
      side = side === 1 ? -1 : 1;
    }
  }
  return sprigs;
}

const SPRIG_TEMPLATES = [
  leafSprigPaths(0),
  leafSprigPaths(1),
  leafSprigPaths(2),
] as const;

/**
 * Creates the botanical leaf-sprig layer: delicate ink-drawn compound twigs
 * sprouting along the organic branches (`leafColor`, `showLeaves`).
 */
export function createBotanicalLeavesLayer<
  TTheme extends CoreTheme = BotanicalTheme,
>(): Layer<TTheme> {
  return {
    id: 'botanical-leaves',
    slot: 'back',
    defaultTheme: {
      leafColor: BOTANICAL_SCENE_COLORS.leafColor,
      showLeaves: BOTANICAL_SCENE_COLORS.showLeaves,
    } as Partial<BotanicalTheme> as Partial<TTheme>,
    getCss(scopeSelector: string, theme: TTheme): string {
      const t = mergeFullTheme(theme as Partial<BotanicalTheme>);
      return [
        `${scopeSelector} .botanical-leaf { fill: ${t.leafColor}; stroke: none; }`,
        `${scopeSelector} .botanical-twig { fill: none; stroke: ${t.leafColor}; stroke-width: 0.9px; stroke-linecap: round; }`,
      ].join('\n');
    },
    getBounds({ nodes, links }, { theme }): BoundingBox | null {
      const t = mergeFullTheme(theme as Partial<BotanicalTheme>);
      if (!t.showLeaves || links.length === 0) return null;
      const branches = computeBranches(nodes, links, t);
      const sprigs = computeLeafSprigs(nodes, branches);
      if (sprigs.length === 0) return null;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const sp of sprigs) {
        const pad = 34 * sp.scale;
        if (sp.x - pad < minX) minX = sp.x - pad;
        if (sp.y - pad < minY) minY = sp.y - pad;
        if (sp.x + pad > maxX) maxX = sp.x + pad;
        if (sp.y + pad > maxY) maxY = sp.y + pad;
      }
      return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
    },
    render(ctx: LayerRenderContext<TTheme>): void {
      const { group, layout, theme } = ctx;
      const doc = group.ownerDocument;
      while (group.firstChild) group.removeChild(group.firstChild);
      const t = mergeFullTheme(theme as Partial<BotanicalTheme>);
      if (!t.showLeaves) return;

      const branches = computeBranches(layout.nodes, layout.links, t);
      const sprigs = computeLeafSprigs(layout.nodes, branches);
      for (const sp of sprigs) {
        const tpl = SPRIG_TEMPLATES[sp.variant] ?? SPRIG_TEMPLATES[0];
        const g = doc.createElementNS(SVG_NS, 'g');
        g.setAttribute('class', 'botanical-sprig');
        g.setAttribute(
          'transform',
          `translate(${fmt(sp.x)}, ${fmt(sp.y)}) rotate(${fmt(sp.angleDeg)}) scale(${fmt(sp.scale)})`,
        );
        const stem = doc.createElementNS(SVG_NS, 'path');
        stem.setAttribute('class', 'botanical-twig');
        stem.setAttribute('d', tpl.stem);
        g.appendChild(stem);

        const leaves = doc.createElementNS(SVG_NS, 'path');
        leaves.setAttribute('class', 'botanical-leaf');
        leaves.setAttribute('d', tpl.leaves);
        g.appendChild(leaves);
        group.appendChild(g);
      }
    },
  };
}

/**
 * Creates the organic, subtree-weight-tapered, bark-textured branch layer
 * (`inkColor`, `barkHighlightColor`, `minBranchWidth`, `maxBranchWidth`).
 * Occupies the `links` slot, replacing the default link layer.
 */
export function createBotanicalBranchLayer<
  TTheme extends CoreTheme = BotanicalTheme,
>(): Layer<TTheme> {
  return {
    id: 'botanical-branches',
    slot: 'links',
    defaultTheme: {
      inkColor: BOTANICAL_SCENE_COLORS.inkColor,
      barkHighlightColor: BOTANICAL_SCENE_COLORS.barkHighlightColor,
      minBranchWidth: BOTANICAL_SCENE_COLORS.minBranchWidth,
      maxBranchWidth: BOTANICAL_SCENE_COLORS.maxBranchWidth,
      ...BOTANICAL_LAYOUT_THEME,
    } as Partial<BotanicalTheme> as Partial<TTheme>,
    getCss(scopeSelector: string, theme: TTheme): string {
      const t = mergeFullTheme(theme as Partial<BotanicalTheme>);
      return [
        `${scopeSelector} .botanical-branch { fill: ${t.inkColor}; stroke: ${t.inkColor}; stroke-width: 0.35px; stroke-linejoin: round; }`,
        `${scopeSelector} .botanical-bark { fill: none; stroke: ${t.barkHighlightColor}; stroke-width: 0.65px; stroke-linecap: round; opacity: 0.55; }`,
      ].join('\n');
    },
    render(ctx: LayerRenderContext<TTheme>): void {
      const { group, layout, theme } = ctx;
      const doc = group.ownerDocument;
      while (group.firstChild) group.removeChild(group.firstChild);
      const t = mergeFullTheme(theme as Partial<BotanicalTheme>);

      const branches = computeBranches(layout.nodes, layout.links, t);
      for (const branch of branches) {
        const d = buildRibbonPath(branch.samples);
        if (!d) continue;
        const path = doc.createElementNS(SVG_NS, 'path');
        path.setAttribute(
          'class',
          branch.isAdditionalMarriage
            ? 'botanical-branch additional-marriage'
            : 'botanical-branch',
        );
        path.setAttribute('d', d);
        group.appendChild(path);

        // Subtle engraved bark highlights on thicker boughs.
        if (!branch.isAdditionalMarriage && branch.startWidth >= 5.2) {
          const rng = createRng(hashString(`bark:${branch.id}`));
          const lines = branch.startWidth >= 9 ? 2 : 1;
          for (let l = 0; l < lines; l++) {
            const offset =
              lines === 2 ? (l === 0 ? -0.3 : 0.28) : (rng() - 0.5) * 0.4;
            const barkD = buildOffsetSpinePath(
              branch.samples,
              offset,
              0.08,
              0.78,
            );
            if (!barkD) continue;
            const bark = doc.createElementNS(SVG_NS, 'path');
            bark.setAttribute('class', 'botanical-bark');
            bark.setAttribute(
              'stroke-dasharray',
              `${fmt(5 + rng() * 10)} ${fmt(3 + rng() * 5)}`,
            );
            bark.setAttribute('d', barkD);
            group.appendChild(bark);
          }
        }
      }
    },
  };
}

function normalizeTitleLines(
  title: string | readonly string[] | undefined,
): string[] {
  if (!title) return [];
  const raw = typeof title === 'string' ? title.split(/\r?\n/) : title;
  return raw.map((line) => line.trim()).filter((line) => line.length > 0);
}

/**
 * Optional centered bold-italic serif title banner above the tree, matching the
 * classic engraved poster header (`titleColor`, `titleFontSize`).
 */
export function createBotanicalTitleLayer<
  TTheme extends CoreTheme = BotanicalTheme,
>(title: string | readonly string[]): Layer<TTheme> {
  const lines = normalizeTitleLines(title);
  const gapBelow = 30;
  return {
    id: 'botanical-title',
    slot: 'back',
    defaultTheme: {
      titleColor: BOTANICAL_SCENE_COLORS.titleColor,
      titleFontSize: BOTANICAL_SCENE_COLORS.titleFontSize,
    } as Partial<BotanicalTheme> as Partial<TTheme>,
    getCss(scopeSelector: string, theme: TTheme): string {
      const t = mergeFullTheme(theme as Partial<BotanicalTheme>);
      return `${scopeSelector} .botanical-title { font-family: ${t.fontFamily}; font-style: italic; font-weight: bold; font-size: ${t.titleFontSize}px; fill: ${t.titleColor}; text-anchor: middle; }`;
    },
    getBounds({ nodes }, { theme, measurer }): BoundingBox | null {
      if (lines.length === 0 || nodes.length === 0) return null;
      const t = mergeFullTheme(theme as Partial<BotanicalTheme>);
      const lineH = t.titleFontSize * 1.32;
      const totalH = lines.length * lineH;
      const font: FontSpec = {
        fontFamily: t.fontFamily,
        fontSize: t.titleFontSize,
        fontWeight: 'bold',
        fontStyle: 'italic',
      };
      let maxW = 0;
      for (const line of lines) {
        const w = measurer.measureWidth(line, font);
        if (w > maxW) maxW = w;
      }
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      for (const n of nodes) {
        if (n.x + n.bounds.x < minX) minX = n.x + n.bounds.x;
        if (n.x + n.bounds.x + n.bounds.width > maxX) {
          maxX = n.x + n.bounds.x + n.bounds.width;
        }
        if (n.y + n.bounds.y < minY) minY = n.y + n.bounds.y;
      }
      const cx = (minX + maxX) / 2;
      const topY = minY - gapBelow - totalH;
      return {
        x: cx - maxW / 2 - 8,
        y: topY,
        width: maxW + 16,
        height: totalH + gapBelow,
      };
    },
    render(ctx: LayerRenderContext<TTheme>): void {
      const { group, layout, theme } = ctx;
      const doc = group.ownerDocument;
      while (group.firstChild) group.removeChild(group.firstChild);
      if (lines.length === 0 || layout.nodes.length === 0) return;
      const t = mergeFullTheme(theme as Partial<BotanicalTheme>);
      const lineH = t.titleFontSize * 1.32;
      const totalH = lines.length * lineH;
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      for (const n of layout.nodes) {
        if (n.x + n.bounds.x < minX) minX = n.x + n.bounds.x;
        if (n.x + n.bounds.x + n.bounds.width > maxX) {
          maxX = n.x + n.bounds.x + n.bounds.width;
        }
        if (n.y + n.bounds.y < minY) minY = n.y + n.bounds.y;
      }
      const cx = (minX + maxX) / 2;
      let y = minY - gapBelow - totalH + t.titleFontSize;
      for (const line of lines) {
        const el = doc.createElementNS(SVG_NS, 'text');
        el.setAttribute('class', 'botanical-title');
        el.setAttribute('x', fmt(cx));
        el.setAttribute('y', fmt(y));
        el.textContent = line;
        group.appendChild(el);
        y += lineH;
      }
    },
  };
}

export interface CreateBotanicalConfigOptions<
  TTheme extends CoreTheme = BotanicalTheme,
> {
  model: ModelDataInput | ModelGraph;
  nodePlugin?: NodePlugin<TTheme> | undefined;
  /** Optional centered italic-serif title above the tree (string or lines). */
  title?: string | readonly string[] | undefined;
  /** Fallback label when a person has neither a first name nor a surname. */
  unnamedLabel?: string | undefined;
  /** Show compact bracketed lifespan years like `[1854–1934]`. Default `true`. */
  showYears?: boolean | undefined;
  /** Optional policy applied after `isSafeImageUrl()` for portrait images. */
  imageUrlPolicy?: ((url: string) => string | undefined) | undefined;
  schemes?: readonly StyleScheme[] | undefined;
  theme?: Partial<BotanicalTheme & TTheme> | undefined;
  /** Off by default, matching `createFancyConfig`. */
  animate?: boolean | undefined;
  expanders?: boolean | undefined;
  updateSvgSize?: boolean | undefined;
  maxDescendantGenerations?: number | undefined;
  implex?: ChartConfig['implex'];
  maxNodes?: number | undefined;
  overrideCss?: string | undefined;
  textMeasurer?: TextMeasurer | undefined;
  keyboard?: boolean | undefined;
  expanderLabel?: ChartConfig<BotanicalTheme & TTheme>['expanderLabel'];
  personLabel?: ChartConfig<BotanicalTheme & TTheme>['personLabel'];
  familyLabel?: ChartConfig<BotanicalTheme & TTheme>['familyLabel'];
  onPersonClick?: ((info: ClickInfo) => void) | undefined;
  onFamilyClick?: ((info: ClickInfo) => void) | undefined;
  onExpanderClick?: ((info: ExpanderClickInfo) => void) | undefined;
  onLayout?: ChartConfig<BotanicalTheme & TTheme>['onLayout'];
}

/**
 * Creates the config of Botanical tree: an upward-growing descendant tree styled
 * like a classic engraved botanical family tree (clean archival background,
 * flared bark-etched trunk with ground hatching, subtree-tapered gnarled
 * branches, delicate ink-drawn leaf sprigs, and double-ringed serif medallions
 * with optional portraits and lifespan years).
 */
export function createBotanicalConfig<
  TTheme extends CoreTheme = BotanicalTheme,
>(
  options: CreateBotanicalConfigOptions<TTheme>,
): ChartConfig<BotanicalTheme & TTheme> {
  const graph = toModelGraph(options.model);
  const nodePlugin: NodePlugin<BotanicalTheme & TTheme> =
    (options.nodePlugin as NodePlugin<BotanicalTheme & TTheme> | undefined) ??
    createBotanicalNodePlugin<BotanicalTheme & TTheme>({
      model: graph,
      unnamedLabel: options.unnamedLabel,
      showYears: options.showYears,
      imageUrlPolicy: options.imageUrlPolicy,
    });

  const layers: Layer<BotanicalTheme & TTheme>[] = [
    createBotanicalBackgroundLayer<BotanicalTheme & TTheme>(),
    createBotanicalLeavesLayer<BotanicalTheme & TTheme>(),
    createBotanicalTrunkLayer<BotanicalTheme & TTheme>(),
  ];
  if (normalizeTitleLines(options.title).length > 0) {
    layers.push(
      createBotanicalTitleLayer<BotanicalTheme & TTheme>(options.title!),
    );
  }
  layers.push(createBotanicalBranchLayer<BotanicalTheme & TTheme>());

  return {
    graph,
    chart: 'hourglass',
    direction: 'up',
    maxAncestorGenerations: 0,
    maxDescendantGenerations: options.maxDescendantGenerations,
    implex: options.implex,
    maxNodes: options.maxNodes,
    animate: options.animate ?? false,
    expanders: options.expanders,
    updateSvgSize: options.updateSvgSize,
    nodePlugin,
    layers,
    schemes: options.schemes,
    theme: { ...(options.theme ?? {}) } as Partial<BotanicalTheme & TTheme>,
    overrideCss: options.overrideCss,
    textMeasurer: options.textMeasurer,
    keyboard: options.keyboard,
    expanderLabel: options.expanderLabel,
    personLabel: options.personLabel,
    familyLabel: options.familyLabel,
    onPersonClick: options.onPersonClick,
    onFamilyClick: options.onFamilyClick,
    onExpanderClick: options.onExpanderClick,
    onLayout: options.onLayout,
  };
}
