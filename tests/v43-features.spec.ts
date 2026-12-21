// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DARK_CORE_THEME,
  DEFAULT_CORE_THEME,
  computeLayout,
  createChart,
  createFixedTextMeasurer,
  serializeStandaloneSvg,
  toStandaloneSvg,
  truncateTextWithEllipsis,
  type ChartConfig,
  type ClickInfo,
  type Layer,
  type StyleScheme,
} from '../src/core/index.js';
import {
  createModelGraph,
  formatDateOrRange,
  type ModelData,
} from '../src/model/index.js';
import {
  DARK_CIRCLE_THEME,
  DARK_DETAILED_FAMILY_BOX_THEME,
  DARK_DETAILED_PERSON_BOX_THEME,
  DARK_FANCY_THEME,
  DARK_SEX_PALETTE,
  DARK_SIMPLE_BOX_THEME,
  createCircleNodePlugin,
  createDetailedNodePlugin,
  createFancyConfig,
  createSimpleNodePlugin,
  defaultCircleLabel,
  detailedPersonContent,
  sexScheme,
  simpleContent,
  type FancyTheme,
} from '../src/presets/index.js';
import type { TextBoxTheme } from '../src/toolkit/index.js';

const SAMPLE_DATA: ModelData = {
  indis: [
    {
      id: 'I1',
      firstName: 'Alice',
      lastName: 'Smith',
      sex: 'F',
      famc: 'F_PARENTS',
      fams: ['F_ROOT'],
    },
    { id: 'I2', firstName: 'Bob', lastName: 'Jones', sex: 'M', fams: ['F_ROOT'] },
    { id: 'I3', firstName: 'Charlie', lastName: 'Jones', sex: 'M', famc: 'F_ROOT' },
    { id: 'I4', firstName: 'David', lastName: 'Smith', sex: 'M', fams: ['F_PARENTS'] },
    { id: 'I5', firstName: 'Eva', lastName: 'Smith', sex: 'F', fams: ['F_PARENTS'] },
  ],
  fams: [
    {
      id: 'F_PARENTS',
      husb: 'I4',
      wife: 'I5',
      children: ['I1'],
      marriage: { date: { year: 1970 }, place: 'London' },
    },
    {
      id: 'F_ROOT',
      husb: 'I2',
      wife: 'I1',
      children: ['I3'],
      marriage: { date: { year: 2000 }, place: 'Paris' },
    },
  ],
};

describe('Topola 4.3.0 features and UX fixes', () => {
  const charts: Array<{ dispose(): void }> = [];

  beforeEach(() => {
    document.body.innerHTML = '<svg id="svg"></svg>';
  });

  afterEach(() => {
    for (const c of charts.splice(0)) {
      c.dispose();
    }
    vi.restoreAllMocks();
  });

  describe('1. TextBox maxWidth + ellipsis, name slots, and unnamedLabel', () => {
    it('truncates long lines with ellipsis when maxWidth is set', () => {
      const measurer = createFixedTextMeasurer(0.6);
      const truncated = truncateTextWithEllipsis(
        'Very Long Place Name In Lower Silesia, Poland',
        90,
        { fontFamily: 'sans-serif', fontSize: 10 },
        measurer,
      );
      expect(truncated.endsWith('\u2026')).toBe(true);
      expect(
        measurer.measureWidth(truncated, {
          fontFamily: 'sans-serif',
          fontSize: 10,
        }),
      ).toBeLessThanOrEqual(90);

      const longData: ModelData = {
        indis: [
          {
            id: 'I1',
            firstName: 'Aleksander',
            lastName: 'Konstantynopolitańczykowianeczka',
            birth: {
              date: { year: 1900 },
              place:
                'Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch, Anglesey, Wales',
            },
          },
        ],
        fams: [],
      };
      const graph = createModelGraph(longData);
      const unbounded = computeLayout(
        { startIndi: 'I1' },
        {
          graph,
          chart: 'hourglass',
          nodePlugin: createDetailedNodePlugin({ model: graph }),
          textMeasurer: measurer,
        },
      );
      const bounded = computeLayout(
        { startIndi: 'I1' },
        {
          graph,
          chart: 'hourglass',
          nodePlugin: createDetailedNodePlugin({ model: graph }),
          theme: { maxWidth: 180 } as Partial<TextBoxTheme>,
          textMeasurer: measurer,
        },
      );
      expect(unbounded.nodes[0]!.bounds.width).toBeGreaterThan(250);
      expect(bounded.nodes[0]!.bounds.width).toBeLessThanOrEqual(180);

      const chart = createChart<TextBoxTheme>({
        svg: '#svg',
        config: {
          graph,
          chart: 'hourglass',
          nodePlugin: createDetailedNodePlugin({ model: graph }),
          theme: { maxWidth: 180 },
          textMeasurer: measurer,
        },
      });
      charts.push(chart);
      chart.update({ startIndi: 'I1' });
      const texts = Array.from(document.querySelectorAll('#svg text')).map(
        (t) => t.textContent ?? '',
      );
      expect(texts.some((t) => t.endsWith('\u2026'))).toBe(true);
    });

    it('preserves two-line name slots in detailedPersonContent and supports unnamedLabel across presets', () => {
      const noName = detailedPersonContent({
        personId: 'I1',
        nodeId: 'I1',
        generation: 0,
        isRoot: true,
        person: { id: 'I1', birth: { date: { year: 1900 } } },
      });
      expect(noName.lines).toEqual([
        { role: 'name', text: '' },
        { role: 'name', text: '' },
      ]);

      const firstOnly = detailedPersonContent({
        personId: 'I1',
        nodeId: 'I1',
        generation: 0,
        isRoot: true,
        person: { id: 'I1', firstName: 'Jan' },
      });
      expect(firstOnly.lines).toEqual([
        { role: 'name', text: 'Jan' },
        { role: 'name', text: '' },
      ]);

      const surnameOnly = detailedPersonContent(
        {
          personId: 'I1',
          nodeId: 'I1',
          generation: 0,
          isRoot: true,
          person: { id: 'I1', lastName: 'Kowalski' },
        },
        { unnamedLabel: 'N.N.' },
      );
      expect(surnameOnly.lines).toEqual([
        { role: 'name', text: '' },
        { role: 'name', text: 'Kowalski' },
      ]);

      const withFallback = detailedPersonContent(
        {
          personId: 'I1',
          nodeId: 'I1',
          generation: 0,
          isRoot: true,
          person: { id: 'I1' },
        },
        { unnamedLabel: 'N.N.' },
      );
      expect(withFallback.lines).toEqual([
        { role: 'name', text: 'N.N.' },
        { role: 'name', text: '' },
      ]);

      const simpleUnnamed = simpleContent(
        {
          personId: 'I1',
          nodeId: 'I1',
          generation: 0,
          isRoot: true,
          person: { id: 'I1' },
        },
        { unnamedLabel: 'Unknown' },
      );
      expect(simpleUnnamed.lines).toEqual([{ role: 'name', text: 'Unknown' }]);

      expect(defaultCircleLabel({ id: 'I1' }, 'N.N.')).toBe('N.N.');
      expect(defaultCircleLabel({ id: 'I1', lastName: 'Kowalski' }, 'N.N.')).toBe(
        'Kowalski',
      );
      expect(
        defaultCircleLabel(
          { id: 'I1', firstName: 'Jan Maria', lastName: 'Kowalski' },
          'N.N.',
        ),
      ).toBe('Jan');
    });
  });

  describe('2. patchConfig({ schemes }) fast-path for Fancy Tree & custom link layers', () => {
    it('updates schemes in place on Fancy Tree without recomputing layout or redrawing branches', () => {
      const graph = createModelGraph(SAMPLE_DATA);
      const baseConfig = createFancyConfig({
        model: graph,
        textMeasurer: createFixedTextMeasurer(),
      }) as ChartConfig<FancyTheme>;
      const sizeNodesSpy = vi.fn(
        baseConfig.nodePlugin.sizeNodes.bind(baseConfig.nodePlugin),
      );
      const branchRenderSpy = vi.fn();
      const wrappedLayers = (baseConfig.layers ?? []).map((layer) =>
        layer.id === 'fancy-branches'
          ? {
              ...layer,
              render(ctx: Parameters<Layer<FancyTheme>['render']>[0]) {
                branchRenderSpy();
                return layer.render(ctx);
              },
            }
          : layer,
      );

      const chart = createChart<FancyTheme>({
        svg: '#svg',
        config: {
          ...baseConfig,
          nodePlugin: { ...baseConfig.nodePlugin, sizeNodes: sizeNodesSpy },
          layers: wrappedLayers,
          schemes: [sexScheme(graph)],
        },
      });
      charts.push(chart);
      chart.update({ startIndi: 'I4' });
      expect(sizeNodesSpy).toHaveBeenCalledTimes(1);
      expect(branchRenderSpy).toHaveBeenCalledTimes(1);

      const selectionScheme: StyleScheme = {
        id: 'selection',
        classifyPerson: ({ personId }) =>
          personId === 'I4' ? 'oaks-selected' : undefined,
        getCss: (scope) =>
          `${scope} .person-region.oaks-selected .selection-ring { stroke: #3b82f6; stroke-width: 3px; }`,
      };

      const res = chart.patchConfig({
        schemes: [sexScheme(graph), selectionScheme],
      });
      expect(res).toBeDefined();
      expect(sizeNodesSpy).toHaveBeenCalledTimes(1);
      expect(branchRenderSpy).toHaveBeenCalledTimes(1);
      expect(document.querySelectorAll('.person-region.oaks-selected')).toHaveLength(1);
      expect(document.querySelector('style')!.textContent).toContain(
        '.selection-ring { stroke: #3b82f6; stroke-width: 3px; }',
      );
    });
  });

  describe('3. Complete Dark Theme Presets & Fancy maxNodes', () => {
    it('exports dark theme presets with dark underlayFill and applies them to charts', () => {
      expect(DARK_CORE_THEME.linkColor).not.toBe(DEFAULT_CORE_THEME.linkColor);
      expect(DARK_DETAILED_PERSON_BOX_THEME.underlayFill).toBe('#1e293b');
      expect(DARK_DETAILED_FAMILY_BOX_THEME.underlayFill).toBe('#1e293b');
      expect(DARK_SIMPLE_BOX_THEME.underlayFill).toBe('#1e293b');
      expect(DARK_CIRCLE_THEME.underlayFill).toBe('#1e293b');
      expect(DARK_FANCY_THEME.skyColor).toBe('#0f172a');
      expect(DARK_FANCY_THEME.underlayFill).toBe('#1e293b');

      const graph = createModelGraph(SAMPLE_DATA);
      const chart = createChart<FancyTheme>({
        svg: '#svg',
        config: createFancyConfig({
          model: graph,
          theme: DARK_FANCY_THEME,
          schemes: [sexScheme(graph, DARK_SEX_PALETTE)],
          maxNodes: 2,
          textMeasurer: createFixedTextMeasurer(),
        }) as ChartConfig<FancyTheme>,
      });
      charts.push(chart);
      const { layout } = chart.update({ startIndi: 'I4' });
      expect(layout.nodes.length).toBeLessThanOrEqual(2);
      const css = document.querySelector('style')!.textContent ?? '';
      expect(css).toContain('.fancy-sky { fill: #0f172a; }');
      expect(css).toContain('.circle .underlay { fill: #1e293b; stroke: none; }');
    });
  });

  describe('4. CircleNodePlugin selection-ring and ellipsis label fitting', () => {
    it('renders per-person .selection-ring inside .person-region and truncates long names without spacingAndGlyphs', () => {
      const longCircleData: ModelData = {
        indis: [
          {
            id: 'I1',
            firstName: 'Bartholomew-Christopher',
            fams: ['F1'],
          },
          { id: 'I2', firstName: 'Alexandria', fams: ['F1'] },
        ],
        fams: [{ id: 'F1', husb: 'I1', wife: 'I2' }],
      };
      const graph = createModelGraph(longCircleData);
      const chart = createChart({
        svg: '#svg',
        config: {
          graph,
          chart: 'hourglass',
          nodePlugin: createCircleNodePlugin({ model: graph }),
          textMeasurer: createFixedTextMeasurer(0.6),
        },
      });
      charts.push(chart);
      chart.update({ startIndi: 'I1' });

      const rings = document.querySelectorAll('.person-region .selection-ring');
      expect(rings).toHaveLength(2);
      // Couple arcs must be open paths (no 'Z' closing chord across the diameter)
      for (const ring of Array.from(rings)) {
        expect(ring.tagName.toLowerCase()).toBe('path');
        expect(ring.getAttribute('d')).not.toContain('Z');
      }

      const labels = Array.from(document.querySelectorAll('text.name'));
      for (const label of labels) {
        expect(label.hasAttribute('lengthAdjust')).toBe(false);
      }
      expect(
        labels.some((l) => (l.textContent ?? '').endsWith('\u2026')),
      ).toBe(true);
    });
  });

  describe('5. Expanders: 24x24px hit target & layout bounds', () => {
    it('renders 24x24px transparent hit rect and expands layout bounds when expanders are enabled', () => {
      const graph = createModelGraph(SAMPLE_DATA);
      const measurer = createFixedTextMeasurer();
      const withoutExpanders = computeLayout(
        { startIndi: 'I1' },
        {
          graph,
          chart: 'hourglass',
          expanders: false,
          theme: { margin: 0 },
          nodePlugin: createSimpleNodePlugin({ model: graph }),
          textMeasurer: measurer,
        },
      );
      const withExpanders = computeLayout(
        { startIndi: 'I1' },
        {
          graph,
          chart: 'hourglass',
          expanders: true,
          theme: { margin: 0 },
          nodePlugin: createSimpleNodePlugin({ model: graph }),
          textMeasurer: measurer,
        },
      );
      expect(withExpanders.size[1]).toBeGreaterThanOrEqual(
        withoutExpanders.size[1],
      );

      const chart = createChart({
        svg: '#svg',
        config: {
          graph,
          chart: 'hourglass',
          expanders: true,
          nodePlugin: createSimpleNodePlugin({ model: graph }),
          textMeasurer: measurer,
        },
      });
      charts.push(chart);
      chart.update({ startIndi: 'I1' });

      const hitRects = document.querySelectorAll('g.expander rect.expander-hit');
      expect(hitRects.length).toBeGreaterThan(0);
      expect(hitRects[0]!.getAttribute('width')).toBe('24');
      expect(hitRects[0]!.getAttribute('height')).toBe('24');
      expect(hitRects[0]!.getAttribute('x')).toBe('-6');
      expect(hitRects[0]!.getAttribute('y')).toBe('-6');
    });
  });

  describe('6. Accessibility, reduced motion, .is-root, and ClickInfo.trigger', () => {
    it('emits :focus-visible CSS, sets .is-root on root node & person, reports trigger, and respects prefers-reduced-motion', () => {
      const graph = createModelGraph(SAMPLE_DATA);
      const clicks: ClickInfo[] = [];
      const animatedFlags: boolean[] = [];

      const chart = createChart({
        svg: '#svg',
        config: {
          graph,
          chart: 'hourglass',
          keyboard: true,
          animate: true,
          nodePlugin: createSimpleNodePlugin({ model: graph }),
          textMeasurer: createFixedTextMeasurer(),
          onPersonClick: (info) => clicks.push(info),
          onLayout: (_layout, info) => animatedFlags.push(info.animated),
        },
      });
      charts.push(chart);
      chart.update({ startIndi: 'I1' });

      const css = document.querySelector('style')!.textContent ?? '';
      expect(css).toContain(':focus-visible');

      expect(document.querySelectorAll('g.node.is-root')).toHaveLength(1);
      const rootRegions = document.querySelectorAll('.person-region.is-root');
      expect(rootRegions).toHaveLength(1);
      expect(rootRegions[0]!.getAttribute('data-topola-region')).toBe(
        'person:I1',
      );

      // Single click -> 'click'
      rootRegions[0]!.dispatchEvent(
        new MouseEvent('click', { bubbles: true, detail: 1 }),
      );
      // Double click -> 'dblclick'
      rootRegions[0]!.dispatchEvent(
        new MouseEvent('click', { bubbles: true, detail: 2 }),
      );
      // Keyboard Enter -> 'keyboard'
      rootRegions[0]!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
      );
      expect(clicks.map((c) => c.trigger)).toEqual([
        'click',
        'dblclick',
        'keyboard',
      ]);

      // prefers-reduced-motion: reduce suppresses animation
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: vi.fn().mockReturnValue({ matches: true }),
      });
      chart.update({ startIndi: 'I3' });
      expect(animatedFlags[animatedFlags.length - 1]).toBe(false);
      // .is-root moved to I3
      const nextRootRegions = document.querySelectorAll('.person-region.is-root');
      expect(nextRootRegions).toHaveLength(1);
      expect(nextRootRegions[0]!.getAttribute('data-topola-region')).toBe(
        'person:I3',
      );
    });
  });

  describe('7. Standalone SVG export helper', () => {
    it('clones SVG, strips expanders and selection, cleans styles, and inserts background', () => {
      const graph = createModelGraph(SAMPLE_DATA);
      const svg = document.querySelector<SVGSVGElement>('#svg')!;
      svg.style.transform = 'translate(10px, 20px) scale(1.5)';
      svg.style.transition = 'transform 200ms ease';

      const selScheme: StyleScheme = {
        id: 'sel',
        classifyPerson: ({ personId }) =>
          personId === 'I1' ? 'oaks-selected' : undefined,
      };
      const chart = createChart({
        svg,
        config: {
          graph,
          chart: 'hourglass',
          expanders: true,
          schemes: [selScheme],
          nodePlugin: createSimpleNodePlugin({ model: graph }),
          textMeasurer: createFixedTextMeasurer(),
        },
      });
      charts.push(chart);
      chart.update({ startIndi: 'I1' });

      expect(svg.querySelectorAll('g.expander').length).toBeGreaterThan(0);
      expect(svg.querySelectorAll('.oaks-selected')).toHaveLength(1);

      const standalone = toStandaloneSvg(svg, {
        stripExpanders: true,
        stripSelection: true,
        backgroundColor: '#ffffff',
      });

      // Live SVG untouched
      expect(svg.querySelectorAll('g.expander').length).toBeGreaterThan(0);
      expect(svg.querySelectorAll('.oaks-selected')).toHaveLength(1);

      // Clone cleaned
      expect(standalone.getAttribute('xmlns')).toBe('http://www.w3.org/2000/svg');
      expect(standalone.getAttribute('viewBox')).toMatch(/^0 0 \d+(\.\d+)? \d+(\.\d+)?$/);
      expect(standalone.style.transform).toBe('');
      expect(standalone.style.transition).toBe('');
      expect(standalone.querySelectorAll('g.expander')).toHaveLength(0);
      expect(standalone.querySelectorAll('g.expanders')).toHaveLength(0);
      expect(standalone.querySelectorAll('.oaks-selected')).toHaveLength(0);
      const bg = standalone.querySelector('rect.topola-export-bg');
      expect(bg).not.toBeNull();
      expect(bg!.getAttribute('fill')).toBe('#ffffff');

      const xml = serializeStandaloneSvg(svg, { backgroundColor: '#ffffff' });
      expect(xml).toContain('xmlns="http://www.w3.org/2000/svg"');
      expect(xml).toContain('topola-export-bg');
    });
  });

  describe('8. Date formatting polish', () => {
    it('uses en-dash in formatDateOrRange and formats one-sided year ranges cleanly in simpleContent', () => {
      expect(
        formatDateOrRange({
          dateRange: {
            from: { year: 1850 },
            to: { year: 1860 },
          },
        }),
      ).toBe('1850 \u2013 1860');

      const birthOnly = simpleContent({
        personId: 'I1',
        nodeId: 'I1',
        generation: 0,
        isRoot: true,
        person: { id: 'I1', firstName: 'Ada', birth: { date: { year: 1980 } } },
      });
      expect(birthOnly.lines).toEqual([
        { role: 'name', text: 'Ada' },
        { role: 'details', text: '1980\u2013' },
      ]);

      const deathOnly = simpleContent({
        personId: 'I2',
        nodeId: 'I2',
        generation: 0,
        isRoot: true,
        person: { id: 'I2', firstName: 'Bob', death: { date: { year: 1980 } } },
      });
      expect(deathOnly.lines).toEqual([
        { role: 'name', text: 'Bob' },
        { role: 'details', text: '\u20131980' },
      ]);

      const bothYears = simpleContent({
        personId: 'I3',
        nodeId: 'I3',
        generation: 0,
        isRoot: true,
        person: {
          id: 'I3',
          firstName: 'Cal',
          birth: { date: { year: 1900 } },
          death: { date: { year: 1980 } },
        },
      });
      expect(bothYears.lines).toEqual([
        { role: 'name', text: 'Cal' },
        { role: 'details', text: '1900 \u2013 1980' },
      ]);
    });
  });
});
