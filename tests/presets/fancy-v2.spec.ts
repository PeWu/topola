// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  computeLayout,
  createChart,
  createFixedTextMeasurer,
  serializeStandaloneSvg,
} from '../../src/core/index.js';
import { createModelGraph, type ModelData } from '../../src/model/index.js';
import {
  DARK_FANCY_V2_THEME,
  DEFAULT_FANCY_V2_THEME,
  createFancyV2Config,
  createFancyV2NodePlugin,
  formatFancyV2Years,
  sexScheme,
} from '../../src/presets/index.js';

const SAMPLE_DATA: ModelData = {
  indis: [
    {
      id: 'I1',
      firstName: 'Piotr',
      lastName: 'Sasin',
      sex: 'M',
      birth: { date: { year: 1812 } },
      death: { date: { year: 1855 } },
      fams: ['F1'],
      images: [{ url: 'https://example.com/piotr.jpg' }],
    },
    {
      id: 'I2',
      firstName: 'Franciszka',
      lastName: 'Kowalska',
      sex: 'F',
      birth: { date: { year: 1818 } },
      death: { confirmed: true },
      fams: ['F1'],
      images: [{ url: 'https://example.com/franciszka.jpg' }],
    },
    {
      id: 'I3',
      firstName: 'Tomasz',
      lastName: 'Sasin',
      sex: 'M',
      birth: { date: { year: 1840 } },
      famc: 'F1',
      fams: ['F2', 'F3'],
    },
    {
      id: 'I4',
      firstName: 'Barbara',
      lastName: 'Nowak',
      sex: 'F',
      fams: ['F2'],
    },
    {
      id: 'I5',
      firstName: 'Ewa',
      lastName: 'Wiśniewska',
      sex: 'F',
      fams: ['F3'],
    },
    {
      id: 'I6',
      firstName: 'Jan',
      lastName: 'Sasin',
      sex: 'M',
      birth: { date: { year: 1845 } },
      death: { date: { year: 1910 } },
      famc: 'F1',
      images: [{ url: 'javascript:alert(1)' }],
    },
    {
      id: 'I7',
      firstName: 'Maria',
      lastName: 'Sasin',
      sex: 'F',
      birth: { date: { year: 1872 } },
      famc: 'F3',
      images: [{ url: 'data:image/svg+xml;base64,PHN2Zy8+' }],
    },
  ],
  fams: [
    { id: 'F1', husb: 'I1', wife: 'I2', children: ['I3', 'I6'] },
    { id: 'F2', husb: 'I3', wife: 'I4', children: [] },
    { id: 'F3', husb: 'I3', wife: 'I5', children: ['I7'] },
  ],
};

describe('Fancy tree v2 preset', () => {
  it('formats compact bracketed lifespan years', () => {
    expect(formatFancyV2Years(undefined)).toBe('');
    expect(formatFancyV2Years({ id: 'a' })).toBe('');
    expect(
      formatFancyV2Years({
        id: 'a',
        birth: { date: { year: 1854 } },
        death: { date: { year: 1934 } },
      }),
    ).toBe('[1854–1934]');
    expect(
      formatFancyV2Years({ id: 'a', birth: { date: { year: 1983 } } }),
    ).toBe('[1983]');
    expect(
      formatFancyV2Years({
        id: 'a',
        birth: { date: { year: 1854 } },
        death: { confirmed: true },
      }),
    ).toBe('[1854–†]');
    expect(
      formatFancyV2Years({
        id: 'a',
        death: { dateRange: { from: { year: 1901 } } },
      }),
    ).toBe('[–1901]');
  });

  it('builds upward descendant config with optional title layer', () => {
    const graph = createModelGraph(SAMPLE_DATA);
    const base = createFancyV2Config({ model: graph });
    expect(base.chart).toBe('hourglass');
    expect(base.direction).toBe('up');
    expect(base.maxAncestorGenerations).toBe(0);
    expect(base.animate).toBe(false);
    expect(base.layers?.map((l) => l.id)).toEqual([
      'fancy-v2-background',
      'fancy-v2-leaves',
      'fancy-v2-trunk',
      'fancy-v2-branches',
    ]);

    const titled = createFancyV2Config({
      model: graph,
      title: 'Family Tree\n1812–1910',
    });
    expect(titled.layers?.map((l) => l.id)).toContain('fancy-v2-title');

    const blankTitle = createFancyV2Config({ model: graph, title: '   \n  ' });
    expect(blankTitle.layers?.map((l) => l.id)).not.toContain('fancy-v2-title');
  });

  it('computes layout bounds including trunk, leaves, and title', () => {
    const measurer = createFixedTextMeasurer();
    const untitled = computeLayout(
      { startIndi: 'I1' },
      createFancyV2Config({ model: SAMPLE_DATA, textMeasurer: measurer }),
    );
    const titled = computeLayout(
      { startIndi: 'I1' },
      createFancyV2Config({
        model: SAMPLE_DATA,
        title: 'Descendants of Piotr Sasin',
        textMeasurer: measurer,
      }),
    );
    expect(untitled.nodes.length).toBe(5);
    expect(titled.size[1]).toBeGreaterThan(untitled.size[1]);
    expect(titled.origin[1]).toBeGreaterThan(untitled.origin[1]);

    const rootOnly = computeLayout(
      { startIndi: 'I1' },
      createFancyV2Config({
        model: SAMPLE_DATA,
        maxDescendantGenerations: 0,
        textMeasurer: measurer,
      }),
    );
    expect(rootOnly.nodes.length).toBe(1);
    expect(rootOnly.size[1]).toBeGreaterThan(
      DEFAULT_FANCY_V2_THEME.coupleDiameter ?? 0,
    );
  });

  it('renders double-ring medallions, trunk, tapered branches, leaf sprigs, and safe portraits deterministically', () => {
    document.body.innerHTML = '<svg id="c1"></svg><svg id="c2"></svg>';
    const measurer = createFixedTextMeasurer();
    const makeCfg = () =>
      createFancyV2Config({
        model: SAMPLE_DATA,
        title: 'Descendants',
        schemes: [sexScheme(SAMPLE_DATA)],
        textMeasurer: measurer,
      });

    createChart({ svg: '#c1', config: makeCfg() }).update({ startIndi: 'I1' });
    createChart({ svg: '#c2', config: makeCfg() }).update({ startIndi: 'I1' });

    const svg1 = document.querySelector('#c1') as SVGSVGElement;
    const svg2 = document.querySelector('#c2') as SVGSVGElement;

    expect(svg1.querySelectorAll('.fancy-v2-bg').length).toBe(1);
    expect(svg1.querySelectorAll('.fancy-v2-trunk').length).toBe(1);
    expect(svg1.querySelectorAll('.fancy-v2-ground').length).toBeGreaterThan(0);
    expect(svg1.querySelectorAll('.fancy-v2-branch').length).toBeGreaterThan(0);
    expect(
      svg1.querySelectorAll('.fancy-v2-branch.additional-marriage').length,
    ).toBe(1);
    expect(svg1.querySelectorAll('.fancy-v2-sprig').length).toBeGreaterThan(0);
    expect(svg1.querySelectorAll('.fancy-v2-title').length).toBe(1);
    expect(svg1.querySelectorAll('.frame').length).toBeGreaterThan(0);
    expect(svg1.querySelectorAll('.frame-inner').length).toBeGreaterThan(0);

    // Only safe https URLs are rendered; javascript: and data:image/svg+xml are rejected.
    const images = Array.from(svg1.querySelectorAll('image'));
    expect(images.map((i) => i.getAttribute('href'))).toEqual([
      'https://example.com/piotr.jpg',
      'https://example.com/franciszka.jpg',
    ]);
    // Unique clipPath ids across separate chart instances.
    const clipIds1 = Array.from(svg1.querySelectorAll('clipPath')).map((c) =>
      c.getAttribute('id'),
    );
    const clipIds2 = Array.from(svg2.querySelectorAll('clipPath')).map((c) =>
      c.getAttribute('id'),
    );
    expect(new Set([...clipIds1, ...clipIds2]).size).toBe(
      clipIds1.length + clipIds2.length,
    );

    // Deterministic branch & sprig geometry across renders.
    const branchDs1 = Array.from(svg1.querySelectorAll('.fancy-v2-branch')).map(
      (p) => p.getAttribute('d'),
    );
    const branchDs2 = Array.from(svg2.querySelectorAll('.fancy-v2-branch')).map(
      (p) => p.getAttribute('d'),
    );
    expect(branchDs1).toEqual(branchDs2);

    const sprigs1 = Array.from(svg1.querySelectorAll('.fancy-v2-sprig')).map(
      (g) => g.getAttribute('transform'),
    );
    const sprigs2 = Array.from(svg2.querySelectorAll('.fancy-v2-sprig')).map(
      (g) => g.getAttribute('transform'),
    );
    expect(sprigs1).toEqual(sprigs2);

    // Frame coloring CSS for schemes and standalone SVG serialization work cleanly.
    const css = svg1.querySelector('style')?.textContent ?? '';
    expect(css).toContain('.frame { stroke:');
    expect(css).toContain('.frame-inner { stroke:');
    const serialized = serializeStandaloneSvg(svg1);
    expect(serialized).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(serialized).toContain('fancy-v2-branch');
  });

  it('respects showLeaves: false, imageUrlPolicy, and DARK_FANCY_V2_THEME', () => {
    document.body.innerHTML = '<svg id="dark"></svg>';
    const measurer = createFixedTextMeasurer();
    createChart({
      svg: '#dark',
      config: createFancyV2Config({
        model: SAMPLE_DATA,
        nodePlugin: createFancyV2NodePlugin({
          model: SAMPLE_DATA,
          imageUrlPolicy: () => undefined,
          showYears: false,
        }),
        theme: { ...DARK_FANCY_V2_THEME, showLeaves: false },
        textMeasurer: measurer,
      }),
    }).update({ startIndi: 'I1' });

    const svg = document.querySelector('#dark') as SVGSVGElement;
    expect(svg.querySelectorAll('.fancy-v2-sprig').length).toBe(0);
    expect(svg.querySelectorAll('image').length).toBe(0);
    expect(svg.querySelectorAll('text.dates').length).toBe(0);
    const css = svg.querySelector('style')?.textContent ?? '';
    expect(css).toContain(
      `.fancy-v2-bg { fill: ${DARK_FANCY_V2_THEME.backgroundColor}; }`,
    );
    expect(css).toContain(
      `.fancy-v2-branch { fill: ${DARK_FANCY_V2_THEME.inkColor};`,
    );
  });
});
