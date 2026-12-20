// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  computeLayout,
  createChart,
  createFixedTextMeasurer,
  type ChartConfig,
  type Layer,
  type StyleScheme,
} from '../src/core/index.js';
import {
  gedcomEntriesToModel,
  gedcomToModel,
  type GedcomEntry,
} from '../src/gedcom/index.js';
import { createModelGraph, type ModelData } from '../src/model/index.js';
import {
  DARK_GENERATION_PALETTE,
  DARK_SEX_PALETTE,
  DEFAULT_CIRCLE_THEME,
  DEFAULT_GENERATION_PALETTE,
  DEFAULT_SEX_PALETTE,
  DETAILED_FAMILY_BOX_THEME,
  DETAILED_PERSON_BOX_THEME,
  SIMPLE_BOX_THEME,
  createCircleNodePlugin,
  createDetailedNodePlugin,
  createFancyBranchLayer,
  createFancyConfig,
  createFancyLeavesLayer,
  createFancySkyGrassLayer,
  createFancyTrunkLayer,
  createSimpleNodePlugin,
  defaultCircleLabel,
  detailedFamilyContent,
  detailedPersonContent,
  generationScheme,
  sexScheme,
  simpleContent,
  type CircleTheme,
  type FancyTheme,
} from '../src/presets/index.js';
import { createTextBox, type TextBoxTheme } from '../src/toolkit/index.js';
import { isSafeImageUrl } from '../src/toolkit/text-box.js';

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

describe('Topola 4.2.0 features and fixes', () => {
  const charts: Array<{ dispose(): void }> = [];

  beforeEach(() => {
    document.body.innerHTML = '<svg id="svg"></svg>';
  });

  afterEach(() => {
    for (const c of charts.splice(0)) {
      c.dispose();
    }
  });

  describe('H1 — Dark-mode tokens & preset re-exports', () => {
    it('wires expanderFill, expanderStroke, expanderStrokeWidth and Circle underlayFill into CSS', () => {
      const graph = createModelGraph(SAMPLE_DATA);
      const chart = createChart<CircleTheme>({
        svg: '#svg',
        config: {
          graph,
          chart: 'hourglass',
          nodePlugin: createCircleNodePlugin({ model: graph }),
          textMeasurer: createFixedTextMeasurer(),
          theme: {
            expanderFill: '#1e1e24',
            expanderStroke: '#e2e2e8',
            expanderStrokeWidth: 1.5,
            underlayFill: '#121216',
          },
        },
      });
      charts.push(chart);
      chart.update({ startIndi: 'I1' });
      const css = document.querySelector('style')!.textContent ?? '';
      expect(css).toContain(
        '.expander { fill: #1e1e24; stroke: #e2e2e8; stroke-width: 1.5px; cursor: pointer; }',
      );
      expect(css).toContain('.circle .underlay { fill: #121216; stroke: none; }');
    });

    it('exports DARK palettes and preset defaults/helpers from topola/presets', () => {
      expect(Object.keys(DARK_SEX_PALETTE)).toEqual(
        Object.keys(DEFAULT_SEX_PALETTE),
      );
      expect(Object.keys(DARK_GENERATION_PALETTE)).toEqual(
        Object.keys(DEFAULT_GENERATION_PALETTE),
      );
      expect(DETAILED_PERSON_BOX_THEME.boxFill).toBe('#ffffff');
      expect(DETAILED_FAMILY_BOX_THEME.minWidth).toBe(0);
      expect(SIMPLE_BOX_THEME.minWidth).toBe(50);
      expect(DEFAULT_CIRCLE_THEME.underlayFill).toBe('#ffffff');
      expect(typeof detailedPersonContent).toBe('function');
      expect(typeof detailedFamilyContent).toBe('function');
      expect(typeof simpleContent).toBe('function');
      expect(typeof defaultCircleLabel).toBe('function');
      expect(typeof createFancySkyGrassLayer).toBe('function');
      expect(typeof createFancyLeavesLayer).toBe('function');
      expect(typeof createFancyTrunkLayer).toBe('function');
      expect(typeof createFancyBranchLayer).toBe('function');
    });
  });

  describe('H2 — Accessibility aria-label on person/family regions', () => {
    it('sets default and custom aria-labels when keyboard is enabled and removes them when disabled', () => {
      const graph = createModelGraph(SAMPLE_DATA);
      const chart = createChart<TextBoxTheme>({
        svg: '#svg',
        config: {
          graph,
          chart: 'hourglass',
          nodePlugin: createDetailedNodePlugin({ model: graph }),
          textMeasurer: createFixedTextMeasurer(),
          keyboard: true,
          onPersonClick: () => {},
          onFamilyClick: () => {},
        },
      });
      charts.push(chart);
      chart.update({ startIndi: 'I1' });

      const personRegions = Array.from(
        document.querySelectorAll('.person-region'),
      );
      const familyRegions = Array.from(
        document.querySelectorAll('.family-region'),
      );
      expect(personRegions.length).toBeGreaterThan(0);
      expect(familyRegions.length).toBeGreaterThan(0);
      for (const el of personRegions) {
        expect(el.getAttribute('aria-label')).toBeTruthy();
      }
      for (const el of familyRegions) {
        expect(el.getAttribute('aria-label')).toBeTruthy();
      }

      // Custom personLabel / familyLabel callbacks via patchConfig (no layout recompute)
      const res = chart.patchConfig({
        personLabel: ({ personId, node }) => `P:${personId}@${node.id}`,
        familyLabel: ({ familyId, node }) => `F:${familyId}@${node.id}`,
      });
      expect(res).toBeUndefined();
      expect(
        personRegions.some((el) =>
          (el.getAttribute('aria-label') ?? '').startsWith('P:I1@'),
        ),
      ).toBe(true);
      expect(
        familyRegions.some((el) =>
          (el.getAttribute('aria-label') ?? '').startsWith('F:F_ROOT@'),
        ),
      ).toBe(true);

      // Disabling keyboard removes aria-label
      chart.patchConfig({ keyboard: false });
      for (const el of [...personRegions, ...familyRegions]) {
        expect(el.hasAttribute('aria-label')).toBe(false);
      }
    });
  });

  describe('H3 — Pedigree-collapse circuit-breaker (maxNodes)', () => {
    function buildPedigreeCollapseModel(depth: number): ModelData {
      // Every generation has 2 parents who are both children of the SAME
      // single ancestor couple one level up -> 2^depth paths!
      const indis: ModelData['indis'] = [];
      const fams: ModelData['fams'] = [];
      for (let g = 0; g <= depth; g++) {
        const famId = `F${g}`;
        const fatherId = `M${g}`;
        const motherId = `W${g}`;
        const parentFamId = g < depth ? `F${g + 1}` : undefined;
        indis.push({
          id: fatherId,
          firstName: `M${g}`,
          sex: 'M',
          fams: [famId],
          ...(parentFamId ? { famc: parentFamId } : {}),
        });
        indis.push({
          id: motherId,
          firstName: `W${g}`,
          sex: 'F',
          fams: [famId],
          ...(parentFamId ? { famc: parentFamId } : {}),
        });
        fams.push({
          id: famId,
          husb: fatherId,
          wife: motherId,
          children: g > 0 ? [`M${g - 1}`, `W${g - 1}`] : ['ROOT'],
        });
      }
      indis.push({ id: 'ROOT', firstName: 'Root', famc: 'F0', fams: [] });
      return { indis, fams };
    }

    it('stops expanding pedigree-collapse ancestors at maxNodes and emits NODE_LIMIT_REACHED', () => {
      const model = buildPedigreeCollapseModel(12); // 2^13 - 1 = 8191 nodes without cap
      const graph = createModelGraph(model);
      const layout = computeLayout(
        { startIndi: 'ROOT' },
        {
          graph,
          chart: 'hourglass',
          maxNodes: 25,
          nodePlugin: createSimpleNodePlugin({ model: graph }),
          textMeasurer: createFixedTextMeasurer(),
        },
      );
      expect(layout.nodes.length).toBeLessThanOrEqual(25);
      expect(
        layout.problems.some((p) => p.code === 'NODE_LIMIT_REACHED'),
      ).toBe(true);
    });

    it('enforces maxNodes in relatives charts with pedigree collapse', () => {
      const model = buildPedigreeCollapseModel(8);
      const graph = createModelGraph(model);
      const layout = computeLayout(
        { startIndi: 'ROOT' },
        {
          graph,
          chart: 'relatives',
          maxNodes: 30,
          nodePlugin: createSimpleNodePlugin({ model: graph }),
          textMeasurer: createFixedTextMeasurer(),
        },
      );
      expect(layout.nodes.length).toBeLessThanOrEqual(30);
      expect(
        layout.problems.some((p) => p.code === 'NODE_LIMIT_REACHED'),
      ).toBe(true);
    });
  });

  describe('H4 — FAM NOTE and EVEN parsing parity', () => {
    it('parses FAM inline NOTE, shared @N@ NOTE, and EVEN in both gedcomToModel and gedcomEntriesToModel', () => {
      const gedcom = [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 5.5.1',
        '0 @I1@ INDI',
        '1 NAME John /Doe/',
        '1 FAMS @F1@',
        '0 @I2@ INDI',
        '1 NAME Jane /Roe/',
        '1 FAMS @F1@',
        '0 @F1@ FAM',
        '1 HUSB @I1@',
        '1 WIFE @I2@',
        '1 NOTE Inline family note',
        '2 CONT Second line',
        '2 CONC -continued',
        '1 NOTE @N1@',
        '1 EVEN',
        '2 TYPE EmptyEvent',
        '1 EVEN',
        '2 TYPE Engagement',
        '2 DATE 14 FEB 1999',
        '2 PLAC Rome',
        '2 NOTE Met in Italy',
        '2 SOUR @S1@',
        '3 QUAY 2',
        '0 @N1@ NOTE Shared family note',
        '1 CONT Shared line 2',
        '0 TRLR',
      ].join('\n');

      const direct = gedcomToModel(gedcom);
      const fam = direct.fams[0]!;
      expect(fam.notes).toEqual([
        'Inline family note',
        'Second line-continued',
        'Shared family note',
        'Shared line 2',
      ]);
      expect(fam.events).toEqual([
        {
          type: 'Engagement',
          date: { day: 14, month: 2, year: 1999 },
          place: 'Rome',
          confirmed: true,
          notes: ['Met in Italy'],
          confidence: 2,
        },
      ]);

      // Verify identical output from AST path (gedcomEntriesToModel)
      const ast: GedcomEntry[] = [
        {
          level: 0,
          pointer: '',
          tag: 'HEAD',
          data: '',
          tree: [
            {
              level: 1,
              pointer: '',
              tag: 'GEDC',
              data: '',
              tree: [{ level: 2, pointer: '', tag: 'VERS', data: '5.5.1', tree: [] }],
            },
          ],
        },
        {
          level: 0,
          pointer: '@I1@',
          tag: 'INDI',
          data: '',
          tree: [
            { level: 1, pointer: '', tag: 'NAME', data: 'John /Doe/', tree: [] },
            { level: 1, pointer: '', tag: 'FAMS', data: '@F1@', tree: [] },
          ],
        },
        {
          level: 0,
          pointer: '@I2@',
          tag: 'INDI',
          data: '',
          tree: [
            { level: 1, pointer: '', tag: 'NAME', data: 'Jane /Roe/', tree: [] },
            { level: 1, pointer: '', tag: 'FAMS', data: '@F1@', tree: [] },
          ],
        },
        {
          level: 0,
          pointer: '@F1@',
          tag: 'FAM',
          data: '',
          tree: [
            { level: 1, pointer: '', tag: 'HUSB', data: '@I1@', tree: [] },
            { level: 1, pointer: '', tag: 'WIFE', data: '@I2@', tree: [] },
            {
              level: 1,
              pointer: '',
              tag: 'NOTE',
              data: 'Inline family note',
              tree: [
                { level: 2, pointer: '', tag: 'CONT', data: 'Second line', tree: [] },
                { level: 2, pointer: '', tag: 'CONC', data: '-continued', tree: [] },
              ],
            },
            { level: 1, pointer: '', tag: 'NOTE', data: '@N1@', tree: [] },
            {
              level: 1,
              pointer: '',
              tag: 'EVEN',
              data: '',
              tree: [{ level: 2, pointer: '', tag: 'TYPE', data: 'EmptyEvent', tree: [] }],
            },
            {
              level: 1,
              pointer: '',
              tag: 'EVEN',
              data: '',
              tree: [
                { level: 2, pointer: '', tag: 'TYPE', data: 'Engagement', tree: [] },
                { level: 2, pointer: '', tag: 'DATE', data: '14 FEB 1999', tree: [] },
                { level: 2, pointer: '', tag: 'PLAC', data: 'Rome', tree: [] },
                { level: 2, pointer: '', tag: 'NOTE', data: 'Met in Italy', tree: [] },
                {
                  level: 2,
                  pointer: '',
                  tag: 'SOUR',
                  data: '@S1@',
                  tree: [{ level: 3, pointer: '', tag: 'QUAY', data: '2', tree: [] }],
                },
              ],
            },
          ],
        },
        {
          level: 0,
          pointer: '@N1@',
          tag: 'NOTE',
          data: 'Shared family note',
          tree: [{ level: 1, pointer: '', tag: 'CONT', data: 'Shared line 2', tree: [] }],
        },
      ];
      expect(gedcomEntriesToModel(ast)).toEqual(direct);
    });
  });

  describe('M1 — Hardened isSafeImageUrl and imageUrlPolicy', () => {
    it('rejects data:image/svg+xml and allows raster base64 data URIs', () => {
      expect(
        isSafeImageUrl('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='),
      ).toBeUndefined();
      expect(
        isSafeImageUrl('data:image/svg+xml,<svg onload=alert(1)>'),
      ).toBeUndefined();
      expect(
        isSafeImageUrl('data:image/png;base64,iVBORw0KGgo='),
      ).toBe('data:image/png;base64,iVBORw0KGgo=');
      expect(
        isSafeImageUrl('data:image/jpeg;base64,/9j/4AAQ'),
      ).toBe('data:image/jpeg;base64,/9j/4AAQ');
      expect(
        isSafeImageUrl('data:image/webp;base64,UklGRg=='),
      ).toBe('data:image/webp;base64,UklGRg==');
      expect(
        isSafeImageUrl('data:image/avif;base64,AAAA'),
      ).toBe('data:image/avif;base64,AAAA');
    });

    it('applies imageUrlPolicy in createTextBox and createDetailedNodePlugin', () => {
      const box = createTextBox<{ url: string }>({
        namespace: 'custom',
        defaultTheme: DETAILED_PERSON_BOX_THEME,
        imageUrlPolicy: (url) =>
          url.startsWith('https://allowed.example/') ? url : undefined,
        content: ({ url }) => ({
          lines: [{ role: 'name', text: 'Alice' }],
          imageUrl: url,
        }),
      });
      const measurer = createFixedTextMeasurer();
      const baseTheme = {
        ...DETAILED_PERSON_BOX_THEME,
        fontFamily: 'sans-serif',
        siblingSpacing: 10,
        generationSpacing: 20,
        margin: 10,
        linkColor: '#000',
        linkStrokeWidth: 1,
        additionalMarriageDash: '2',
      };
      const allowedSize = box.measureBox(
        { url: 'https://allowed.example/a.png' },
        { theme: baseTheme, measurer, problems: [] },
      );
      const blockedSize = box.measureBox(
        { url: 'https://blocked.example/a.png' },
        { theme: baseTheme, measurer, problems: [] },
      );
      expect(allowedSize.width).toBeGreaterThan(blockedSize.width);
    });
  });

  describe('M2 — patchConfig fast paths for overrideCss and schemes', () => {
    it('does not recompute layout on overrideCss-only or schemes-only patches', () => {
      const graph = createModelGraph(SAMPLE_DATA);
      const basePlugin = createSimpleNodePlugin({ model: graph });
      const sizeNodesSpy = vi.fn(basePlugin.sizeNodes.bind(basePlugin));
      const plugin = { ...basePlugin, sizeNodes: sizeNodesSpy };

      const linkScheme: StyleScheme = {
        id: 'custom-link',
        classifyLink: () => 'highlighted-link',
      };

      const chart = createChart<TextBoxTheme>({
        svg: '#svg',
        config: {
          graph,
          chart: 'hourglass',
          nodePlugin: plugin,
          textMeasurer: createFixedTextMeasurer(),
          schemes: [sexScheme(graph)],
        },
      });
      charts.push(chart);
      chart.update({ startIndi: 'I1' });
      expect(sizeNodesSpy).toHaveBeenCalledTimes(1);

      // overrideCss-only patch: stylesheet updated, no computeLayout
      const cssRes = chart.patchConfig({
        overrideCss: '{scope} .link { stroke: magenta; }',
      });
      expect(cssRes).toBeUndefined();
      expect(sizeNodesSpy).toHaveBeenCalledTimes(1);
      expect(document.querySelector('style')!.textContent).toContain(
        '.link { stroke: magenta; }',
      );

      // schemes-only patch: stylesheet + retained node & link classes updated, no computeLayout
      const schemeRes = chart.patchConfig({
        schemes: [generationScheme(DARK_GENERATION_PALETTE), linkScheme],
      });
      expect(schemeRes).toBeDefined();
      expect(sizeNodesSpy).toHaveBeenCalledTimes(1);
      expect(document.querySelector('style')!.textContent).toContain('#3d3616');
      expect(
        document.querySelectorAll('.person-region.gen-0').length,
      ).toBeGreaterThan(0);
      expect(
        document.querySelectorAll('path.link.highlighted-link').length,
      ).toBeGreaterThan(0);
    });
  });

  describe('M3 — Surfaces async Layer.render() rejections', () => {
    it('rejects finished when an async layer render rejects', async () => {
      const graph = createModelGraph(SAMPLE_DATA);
      const failingLayer: Layer<TextBoxTheme> = {
        id: 'failing',
        slot: 'front',
        async render() {
          await Promise.resolve();
          throw new Error('async layer boom');
        },
      };
      const chart = createChart<TextBoxTheme>({
        svg: '#svg',
        config: {
          graph,
          chart: 'hourglass',
          nodePlugin: createSimpleNodePlugin({ model: graph }),
          textMeasurer: createFixedTextMeasurer(),
          layers: [failingLayer],
        },
      });
      charts.push(chart);
      const { finished } = chart.update({ startIndi: 'I1' });
      await expect(finished).rejects.toThrow('async layer boom');
    });
  });

  describe('M4 — Iterative tidy-tree handles 2,500+ generation chains without stack overflow', () => {
    it('lays out a 2,500-generation descendant chain without RangeError', () => {
      const depth = 2500;
      const indis: ModelData['indis'] = [];
      const fams: ModelData['fams'] = [];
      for (let i = 0; i <= depth; i++) {
        indis.push({
          id: `I${i}`,
          firstName: `P${i}`,
          ...(i > 0 ? { famc: `F${i - 1}` } : {}),
          ...(i < depth ? { fams: [`F${i}`] } : { fams: [] }),
        });
        if (i < depth) {
          fams.push({
            id: `F${i}`,
            husb: `I${i}`,
            children: [`I${i + 1}`],
          });
        }
      }
      const graph = createModelGraph({ indis, fams });
      const layout = computeLayout(
        { startIndi: 'I0' },
        {
          graph,
          chart: 'hourglass',
          maxAncestorGenerations: 0,
          nodePlugin: createSimpleNodePlugin({ model: graph }),
          textMeasurer: createFixedTextMeasurer(),
        },
      );
      expect(layout.nodes).toHaveLength(depth + 1);
      expect(layout.size[1]).toBeGreaterThan(depth * 20);
    });
  });

  describe('M5 — Fancy CSS & generationSpacing', () => {
    it('scales branch paths with theme.generationSpacing and emits sky/grass/leaf fills in CSS', () => {
      const graph = createModelGraph(SAMPLE_DATA);
      const chart = createChart<FancyTheme>({
        svg: '#svg',
        config: createFancyConfig({
          model: graph,
          textMeasurer: createFixedTextMeasurer(),
          theme: { generationSpacing: 160 },
        }) as ChartConfig<FancyTheme>,
      });
      charts.push(chart);
      chart.update({ startIndi: 'I4' });
      const css = document.querySelector('style')!.textContent ?? '';
      expect(css).toContain('.fancy-sky { fill:');
      expect(css).toContain('.fancy-grass { fill:');
      expect(css).toContain('.fancy-leaf-solid { fill:');

      const branchDefault = createChart<FancyTheme>({
        svg: document.body.appendChild(
          document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
        ),
        config: createFancyConfig({
          model: graph,
          textMeasurer: createFixedTextMeasurer(),
          theme: { generationSpacing: 100 },
        }) as ChartConfig<FancyTheme>,
      });
      charts.push(branchDefault);
      branchDefault.update({ startIndi: 'I4' });
      const paths = document.querySelectorAll('path.branch');
      expect(paths.length).toBeGreaterThanOrEqual(2);
      expect(paths[0]!.getAttribute('d')).not.toBe(
        paths[paths.length - 1]!.getAttribute('d'),
      );
    });
  });
});
