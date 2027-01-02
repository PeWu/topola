// @vitest-environment jsdom
import * as fs from 'node:fs';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  computeLayout,
  createChart,
  createFixedTextMeasurer,
  toStandaloneSvg,
  type ExpanderClickInfo,
} from '../../src/core/index.js';
import { gedcomToModel } from '../../src/gedcom/index.js';
import { createModelGraph, type ModelData } from '../../src/model/index.js';
import {
  DARK_IMPLEX_THEME,
  createDetailedNodePlugin,
  createImplexLayer,
  createSimpleNodePlugin,
  findDuplicateGroups,
  type ImplexBadgeClickInfo,
} from '../../src/presets/index.js';

const IMPLEX_FIXTURE_DIR = path.resolve(__dirname, '../../demo/data/implex');
const measurer = createFixedTextMeasurer();

function loadGedcomGraph(filename: string) {
  const ged = fs.readFileSync(path.join(IMPLEX_FIXTURE_DIR, filename), 'utf8');
  return createModelGraph(gedcomToModel(ged));
}

describe('Implex overlay layer (createImplexLayer & findDuplicateGroups)', () => {
  let svg: SVGSVGElement;

  beforeEach(() => {
    document.body.innerHTML = '';
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    document.body.appendChild(svg);
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('findDuplicateGroups returns [] for multi-marriage without implex', () => {
    const data: ModelData = {
      indis: [
        { id: 'I1', famc: 'F_P', fams: ['F1', 'F2', 'F3'] },
        { id: 'S1', fams: ['F1'] },
        { id: 'S2', fams: ['F2'] },
        { id: 'S3', fams: ['F3'] },
        { id: 'DAD', fams: ['F_P', 'F_P2'] },
        { id: 'MOM', fams: ['F_P'] },
        { id: 'MOM2', fams: ['F_P2'] },
        { id: 'HSIB', famc: 'F_P2' },
      ],
      fams: [
        { id: 'F1', husb: 'I1', wife: 'S1' },
        { id: 'F2', husb: 'I1', wife: 'S2' },
        { id: 'F3', husb: 'I1', wife: 'S3' },
        { id: 'F_P', husb: 'DAD', wife: 'MOM', children: ['I1'] },
        { id: 'F_P2', husb: 'DAD', wife: 'MOM2', children: ['HSIB'] },
      ],
    };
    const graph = createModelGraph(data);
    const layout = computeLayout(
      { startIndi: 'I1' },
      {
        graph,
        chart: 'relatives',
        nodePlugin: createSimpleNodePlugin({ model: graph }),
        textMeasurer: measurer,
      },
    );
    expect(findDuplicateGroups(layout)).toEqual([]);
  });

  it('coalesces exact same-couple duplicates into one group and detects remarried shared ancestors', () => {
    const g03 = loadGedcomGraph('03-grandmother-is-great-grandmother.ged');
    const l03 = computeLayout(
      { startIndi: 'I2' },
      {
        graph: g03,
        chart: 'hourglass',
        implex: 'prune',
        nodePlugin: createSimpleNodePlugin({ model: g03 }),
        textMeasurer: measurer,
      },
    );
    const groups03 = findDuplicateGroups(l03);
    // Franciszek + Katarzyna duplicated on the exact same two F3 nodes -> 1 coalesced group!
    expect(groups03).toHaveLength(1);
    expect(groups03[0]!.coPartnerId).toBeDefined();
    expect(groups03[0]!.occurrences).toHaveLength(2);

    const g02 = loadGedcomGraph('02-shared-grandfather-half-cousins.ged');
    const l02 = computeLayout(
      { startIndi: 'I5' },
      {
        graph: g02,
        chart: 'hourglass',
        implex: 'prune',
        nodePlugin: createSimpleNodePlugin({ model: g02 }),
        textMeasurer: measurer,
      },
    );
    const groups02 = findDuplicateGroups(l02);
    expect(groups02).toHaveLength(1);
    expect(groups02[0]!.personId).toBe('I13');
    expect(groups02[0]!.coPartnerId).toBeUndefined();
  });

  it('renders badges, jump pills, hover arcs, is-stub class, and fires callbacks without duplicating listeners', () => {
    const graph = loadGedcomGraph('03-grandmother-is-great-grandmother.ged');
    const badgeClicks: ImplexBadgeClickInfo[] = [];
    const expanderClicks: ExpanderClickInfo[] = [];

    const chart = createChart({
      svg,
      config: {
        graph,
        chart: 'hourglass',
        implex: 'prune',
        expanders: true,
        nodePlugin: createDetailedNodePlugin({ model: graph }),
        layers: [
          createImplexLayer({
            onBadgeClick: (info) => badgeClicks.push(info),
          }),
        ],
        onExpanderClick: (info) => expanderClicks.push(info),
        textMeasurer: measurer,
      },
    });
    chart.update({ startIndi: 'I2' });

    // Stub node gets `is-stub` class
    const stubs = svg.querySelectorAll('g.node.is-stub');
    expect(stubs.length).toBe(1);

    // Primary badge + pruned-slot Fold & Jump pill rendered
    const primaryBadges = svg.querySelectorAll('.implex-badge.is-primary');
    const jumpPills = svg.querySelectorAll('.implex-pill.is-stub');
    expect(primaryBadges.length).toBe(1);
    expect(jumpPills.length).toBe(1);
    expect(jumpPills[0]!.textContent).toBe('↪ 1');

    // Hovering a pill shows the hidden connector arc
    const arc = svg.querySelector('.implex-arc') as SVGPathElement;
    expect(arc).not.toBeNull();
    expect(arc.style.display).toBe('none');
    jumpPills[0]!.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    expect(arc.style.display).toBe('');
    jumpPills[0]!.dispatchEvent(
      new MouseEvent('mouseout', { bubbles: true, relatedTarget: svg }),
    );
    expect(arc.style.display).toBe('none');

    // Clicking the jump pill reports targetNodeId
    jumpPills[0]!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(badgeClicks).toHaveLength(1);
    expect(badgeClicks[0]!.slot).toBe('spouseParents');
    expect(badgeClicks[0]!.targetNodeId).toBe(
      primaryBadges[0]!.getAttribute('data-node-id'),
    );

    // Clicking the [+] expander on the pruned stub delivers `pruned` info
    const plusExpander = svg.querySelector(
      'g.expander[data-state="plus"]',
    ) as SVGGElement;
    expect(plusExpander).not.toBeNull();
    plusExpander.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(expanderClicks).toHaveLength(1);
    expect(expanderClicks[0]!.pruned?.stableKey).toBeTruthy();
    expect(expanderClicks[0]!.pruned?.targetNodeId).toBe(
      badgeClicks[0]!.targetNodeId,
    );

    // Replacing createImplexLayer via patchConfig must NOT duplicate click listeners
    const secondClicks = vi.fn();
    chart.patchConfig({
      layers: [
        createImplexLayer({
          theme: DARK_IMPLEX_THEME,
          jumpLabel: ({ index }) => `see ${index}`,
          onBadgeClick: secondClicks,
        }),
      ],
    });
    const newPill = svg.querySelector('.implex-pill.is-stub')!;
    expect(newPill.textContent).toBe('see 1');
    newPill.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(secondClicks).toHaveBeenCalledTimes(1);
    expect(badgeClicks).toHaveLength(1);

    // toStandaloneSvg retains implex badges/pills while stripping expanders
    const standalone = toStandaloneSvg(svg);
    expect(standalone.querySelectorAll('g.expanders, g.expander').length).toBe(
      0,
    );
    expect(
      standalone.querySelectorAll('.implex-badge, .implex-pill').length,
    ).toBeGreaterThanOrEqual(2);

    chart.dispose();
  });

  it('expands layout bounds via getBounds when badges/pills sit at the outer edge', () => {
    const graph = loadGedcomGraph('03-grandmother-is-great-grandmother.ged');
    const withoutLayer = computeLayout(
      { startIndi: 'I2' },
      {
        graph,
        chart: 'hourglass',
        implex: 'prune',
        nodePlugin: createSimpleNodePlugin({ model: graph }),
        textMeasurer: measurer,
      },
    );
    const withLayer = computeLayout(
      { startIndi: 'I2' },
      {
        graph,
        chart: 'hourglass',
        implex: 'prune',
        nodePlugin: createSimpleNodePlugin({ model: graph }),
        layers: [createImplexLayer()],
        textMeasurer: measurer,
      },
    );
    expect(withLayer.size[0]).toBeGreaterThanOrEqual(withoutLayer.size[0]);
    expect(withLayer.size[1]).toBeGreaterThanOrEqual(withoutLayer.size[1]);
  });
});
