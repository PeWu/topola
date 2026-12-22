import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import * as topola from 'topola';
import {
  createChart,
  createFixedTextMeasurer,
  serializeStandaloneSvg,
} from 'topola/core';
import { createModelGraph } from 'topola/model';
import { createDetailedNodePlugin } from 'topola/presets';
import { gedcomToModel } from 'topola/gedcom';
import { createTextBox } from 'topola/toolkit';

for (const fn of [
  createChart,
  createModelGraph,
  createDetailedNodePlugin,
  gedcomToModel,
  createTextBox,
])
  assert.equal(topola[fn.name], fn);
const { window } = new JSDOM('<svg></svg>');
const svg = window.document.querySelector('svg');
for (const [firstName, lastName, unnamedLabel] of [
  ['', ''],
  ['Ada', ''],
  ['', 'Smith'],
  ['Ada', 'Smith'],
  ['', '', 'Unknown'],
]) {
  const graph = createModelGraph({
    indis: [{ id: 'I1', firstName, lastName, birth: { date: { year: 1900 } } }],
    fams: [],
  });
  const chart = createChart({
    svg,
    config: {
      graph,
      chart: 'hourglass',
      maxNodes: 10,
      textMeasurer: createFixedTextMeasurer(),
      nodePlugin: createDetailedNodePlugin({ model: graph, unnamedLabel }),
    },
  });
  chart.update({ startIndi: 'I1' });
  const doc = new window.DOMParser().parseFromString(
    serializeStandaloneSvg(svg),
    'image/svg+xml',
  );
  assert.equal(doc.querySelector('parsererror'), null);
  const texts = [...doc.querySelectorAll('text')];
  for (const [text, y] of [
    [firstName || unnamedLabel, 18],
    [lastName, 34],
    ['1900', 49],
  ]) {
    if (!text) continue;
    const label = texts.find((el) => el.textContent === text);
    assert.ok(label, `Expected ${text} in exported SVG`);
    assert.match(
      label.getAttribute('transform'),
      new RegExp(`,\\s*${y}\\)$`),
      text,
    );
  }
  chart.dispose();
}
window.close();
