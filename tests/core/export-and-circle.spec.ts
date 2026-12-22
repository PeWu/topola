// @vitest-environment jsdom
import { expect, it } from 'vitest';
import {
  createChart,
  createFixedTextMeasurer,
  serializeStandaloneSvg,
  toStandaloneSvg,
} from '../../src/core/index.js';
import { createModelGraph } from '../../src/model/index.js';
import { createCircleNodePlugin } from '../../src/presets/index.js';
const NS = 'http://www.w3.org/2000/svg';
const XLINK = 'http://www.w3.org/1999/xlink';
it.each(['100%', '10cm', '4in', '80pt'])(
  'uses viewBox coordinates instead of %s',
  (length) => {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', length);
    svg.setAttribute('height', length);
    svg.setAttribute('viewBox', '-10, 20 800 600');
    const clone = toStandaloneSvg(svg, {
      backgroundColor: 'white',
      width: 1600,
    });
    expect(clone.getAttribute('width')).toBe('1600');
    expect(clone.getAttribute('height')).toBe('600');
    expect(clone.getAttribute('viewBox')).toBe('-10 20 800 600');
    expect(
      ['x', 'y', 'width', 'height'].map((k) =>
        clone.querySelector('rect')!.getAttribute(k),
      ),
    ).toEqual(['-10', '20', '800', '600']);
  },
);
it('scales unitless and px dimensions without changing user space', () => {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', '400px');
  svg.setAttribute('height', '200');
  expect(
    toStandaloneSvg(svg, { width: 800, height: 400 }).getAttribute('viewBox'),
  ).toBe('0 0 400 200');
});
it.each(['fresh', 'parsed', 'plain'])(
  'round-trips %s declarations and both image links',
  (mode) => {
    document.body.innerHTML = `<svg xmlns="${NS}" xmlns:xlink="${XLINK}"></svg>`;
    const svg =
      mode === 'parsed'
        ? document.querySelector('svg')!
        : document.createElementNS(NS, 'svg');
    if (mode === 'plain') {
      svg.setAttribute('xmlns', NS);
      svg.setAttribute('xmlns:xlink', XLINK);
    }
    const image = document.createElementNS(NS, 'image');
    image.setAttribute('href', '#a');
    image.setAttributeNS(XLINK, 'xlink:href', '#b');
    svg.append(image);
    for (const xml of [
      serializeStandaloneSvg(svg),
      toStandaloneSvg(svg).outerHTML,
    ]) {
      const parsed = new DOMParser().parseFromString(xml, 'image/svg+xml');
      expect(parsed.querySelector('parsererror')).toBeNull();
      expect(parsed.documentElement.namespaceURI).toBe(NS);
      expect(parsed.querySelector('image')?.getAttribute('href')).toBe('#a');
      expect(parsed.querySelector('image')?.getAttributeNS(XLINK, 'href')).toBe(
        '#b',
      );
    }
  },
);
it('starts a Circle swap at the previous keyed geometry and keeps one focused button per person', () => {
  const graph = createModelGraph({
    indis: [
      { id: 'A', firstName: 'Alice' },
      { id: 'B', firstName: 'Bob' },
    ],
    fams: [{ id: 'F', husb: 'A', wife: 'B' }],
  });
  const svg = document.createElementNS(NS, 'svg');
  document.body.replaceChildren(svg);
  const chart = createChart({
    svg,
    config: {
      graph,
      chart: 'hourglass',
      keyboard: true,
      onPersonClick: () => {},
      personLabel: ({ personId }) => personId,
      nodePlugin: createCircleNodePlugin({ model: graph }),
      textMeasurer: createFixedTextMeasurer(),
    },
  });
  const button = () => svg.querySelector<SVGGElement>('[aria-label="B"]')!;
  const geometry = () => [
    button().querySelector('path')!.getAttribute('d'),
    button().querySelector('text')!.getAttribute('transform'),
  ];
  try {
    chart.update({ startIndi: 'A' });
    button().focus();
    const before = geometry();
    chart.update({ startIndi: 'B' }, { animate: true });
    expect(geometry()).toEqual(before);
    expect(document.activeElement).toBe(button());
    expect(svg.querySelectorAll('[role="button"]')).toHaveLength(2);
    chart.update({ startIndi: 'B' }, { animate: false });
    expect(geometry()).not.toEqual(before);
    expect(button().querySelector('text')!.getAttribute('transform')).toBe(
      'translate(0, -4)',
    );
  } finally {
    chart.dispose();
  }
});
