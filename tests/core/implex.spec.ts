import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  computeLayout,
  createFixedTextMeasurer,
  expanderKey,
  type FamilyGraph,
  type LayoutNode,
  type LayoutResult,
  type ViewState,
} from '../../src/core/index.js';
import { gedcomToModel } from '../../src/gedcom/index.js';
import { createModelGraph, type ModelData } from '../../src/model/index.js';
import {
  createBotanicalConfig,
  createDetailedNodePlugin,
  createFancyConfig,
  createImplexLayer,
  createSimpleNodePlugin,
} from '../../src/presets/index.js';

const IMPLEX_FIXTURE_DIR = path.resolve(__dirname, '../../demo/data/implex');
const measurer = createFixedTextMeasurer();

function loadGedcomGraph(filename: string) {
  const ged = fs.readFileSync(path.join(IMPLEX_FIXTURE_DIR, filename), 'utf8');
  return createModelGraph(gedcomToModel(ged));
}

function runLayout(
  graph: FamilyGraph,
  chart: 'hourglass' | 'relatives',
  viewState: ViewState,
  extra: {
    implex?: 'expand' | 'prune';
    expanders?: boolean;
    maxAncestorGenerations?: number;
    maxDescendantGenerations?: number;
    maxNodes?: number;
  } = {},
): LayoutResult {
  const modelGraph = graph as ReturnType<typeof createModelGraph>;
  return computeLayout(viewState, {
    graph,
    chart,
    implex: extra.implex,
    expanders: extra.expanders,
    maxAncestorGenerations: extra.maxAncestorGenerations,
    maxDescendantGenerations: extra.maxDescendantGenerations,
    maxNodes: extra.maxNodes,
    nodePlugin: createSimpleNodePlugin({ model: modelGraph }),
    textMeasurer: measurer,
  });
}

function personCounts(nodes: readonly LayoutNode[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const n of nodes) {
    if (n.indiId) counts[n.indiId] = (counts[n.indiId] ?? 0) + 1;
    if (n.spouseId) counts[n.spouseId] = (counts[n.spouseId] ?? 0) + 1;
  }
  return counts;
}

function familyCounts(nodes: readonly LayoutNode[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const n of nodes) {
    if (n.familyId) counts[n.familyId] = (counts[n.familyId] ?? 0) + 1;
  }
  return counts;
}

describe('Implex (pedigree collapse) Stage 1 pruning', () => {
  it('preserves byte-for-byte identical layout and IDs on default implex: expand', () => {
    const graph = loadGedcomGraph('01-shared-grandfather-full-cousins.ged');
    for (const chart of ['relatives', 'hourglass'] as const) {
      const startIndi = chart === 'relatives' ? 'I1' : 'I5';
      const omitted = runLayout(graph, chart, { startIndi });
      const explicit = runLayout(
        graph,
        chart,
        { startIndi },
        { implex: 'expand' },
      );
      expect(explicit).toEqual(omitted);
      expect(omitted.nodes.every((n) => n.duplicateOf === undefined)).toBe(
        true,
      );
      expect(omitted.nodes.every((n) => n.prunedSlots === undefined)).toBe(
        true,
      );
    }
  });

  it('keeps normal multi-marriage and remarried ancestors expanded without false stubs', () => {
    const data: ModelData = {
      indis: [
        { id: 'I1', famc: 'F_PAR', fams: ['F1', 'F2', 'F3'] },
        { id: 'S1', fams: ['F1'] },
        { id: 'S2', fams: ['F2'] },
        { id: 'S3', fams: ['F3'] },
        { id: 'C1', famc: 'F1' },
        { id: 'C2', famc: 'F2' },
        { id: 'C3', famc: 'F3' },
        { id: 'DAD', fams: ['F_PAR', 'F_DAD2'] },
        { id: 'MOM', fams: ['F_PAR'] },
        { id: 'STEPMOM', fams: ['F_DAD2'] },
        { id: 'HALF_SIB', famc: 'F_DAD2' },
      ],
      fams: [
        { id: 'F1', husb: 'I1', wife: 'S1', children: ['C1'] },
        { id: 'F2', husb: 'I1', wife: 'S2', children: ['C2'] },
        { id: 'F3', husb: 'I1', wife: 'S3', children: ['C3'] },
        { id: 'F_PAR', husb: 'DAD', wife: 'MOM', children: ['I1'] },
        { id: 'F_DAD2', husb: 'DAD', wife: 'STEPMOM', children: ['HALF_SIB'] },
      ],
    };
    const graph = createModelGraph(data);
    const layout = runLayout(graph, 'relatives', { startIndi: 'I1' }, { implex: 'prune' });
    expect(layout.nodes.filter((n) => n.duplicateOf !== undefined)).toEqual([]);
    expect(layout.nodes.filter((n) => n.prunedSlots !== undefined)).toEqual([]);
    const counts = personCounts(layout.nodes);
    expect(counts['C1']).toBe(1);
    expect(counts['C2']).toBe(1);
    expect(counts['C3']).toBe(1);
    expect(counts['HALF_SIB']).toBe(1);
  });

  describe('Scenario 01: Husband GF = Wife GF (full first cousins, shared couple F3)', () => {
    const graph = loadGedcomGraph('01-shared-grandfather-full-cousins.ged');

    it('prunes repeated descendants and shared ancestors in relatives (start child I1)', () => {
      const expanded = runLayout(graph, 'relatives', { startIndi: 'I1' });
      const pruned = runLayout(
        graph,
        'relatives',
        { startIndi: 'I1' },
        { implex: 'prune' },
      );

      expect(personCounts(expanded.nodes)['I1']).toBe(3);
      expect(familyCounts(expanded.nodes)['F7']).toBe(2);

      const pCounts = personCounts(pruned.nodes);
      const fCounts = familyCounts(pruned.nodes);
      // Start person, collateral uncle/cousin, and great-grandparents drawn once
      expect(pCounts['I1']).toBe(1);
      expect(pCounts['I2']).toBe(1);
      expect(pCounts['I15']).toBe(1);
      expect(pCounts['I17']).toBe(1);
      expect(pCounts['I20']).toBe(1);
      expect(fCounts['F7']).toBe(1);
      // Nobody dropped from the expanded chart
      expect(Object.keys(pCounts).sort()).toEqual(
        Object.keys(personCounts(expanded.nodes)).sort(),
      );

      // Repeated F3 skeleton node is a stub pointing to canonical F3
      const f3Nodes = pruned.nodes.filter((n) => n.familyId === 'F3');
      expect(f3Nodes).toHaveLength(2);
      const canonicalF3 = f3Nodes.find((n) => n.duplicateOf === undefined)!;
      const stubF3 = f3Nodes.find((n) => n.duplicateOf !== undefined)!;
      expect(stubF3.duplicateOf).toBe(canonicalF3.id);
      expect(stubF3.prunedSlots?.indiParents?.targetNodeId).toBe(
        canonicalF3.id,
      );
      expect(stubF3.prunedSlots?.children?.targetNodeId).toBe(canonicalF3.id);
      expect(stubF3.expanders.indiParents).toBe('plus');
      expect(stubF3.expanders.children).toBe('plus');
    });

    it('prunes repeated F3 ancestors in hourglass (start husband I5 & wife I6)', () => {
      for (const startIndi of ['I5', 'I6']) {
        const pruned = runLayout(
          graph,
          'hourglass',
          { startIndi },
          { implex: 'prune' },
        );
        expect(familyCounts(pruned.nodes)['F7']).toBe(1);
        const stub = pruned.nodes.find(
          (n) => n.familyId === 'F3' && n.duplicateOf !== undefined,
        );
        expect(stub).toBeDefined();
        expect(stub?.prunedSlots?.indiParents?.entityId).toBe('I13');
      }
    });

    it('prunes repeated cousin couple below start person (relatives from GF I13)', () => {
      const pruned = runLayout(
        graph,
        'relatives',
        { startIndi: 'I13' },
        { implex: 'prune' },
      );
      const pCounts = personCounts(pruned.nodes);
      expect(pCounts['I1']).toBe(1);
      expect(pCounts['I2']).toBe(1);
      expect(pCounts['I4']).toBe(1);
      const f1Stub = pruned.nodes.find(
        (n) => n.familyId === 'F1' && n.duplicateOf !== undefined,
      );
      expect(f1Stub).toBeDefined();
      expect(f1Stub?.prunedSlots?.children?.targetNodeId).toBe(
        f1Stub?.duplicateOf,
      );
    });
  });

  describe('Scenario 02: Husband GF = Wife GF (half first cousins, remarried GF I13)', () => {
    const graph = loadGedcomGraph('02-shared-grandfather-half-cousins.ged');

    it('avoids PR #168 depth-0 extra-marriage bug and drops Adam from 4x to 2x in relatives', () => {
      const expanded = runLayout(graph, 'relatives', { startIndi: 'I1' });
      const pruned = runLayout(
        graph,
        'relatives',
        { startIndi: 'I1' },
        { implex: 'prune' },
      );

      expect(personCounts(expanded.nodes)['I13']).toBe(4);
      const pCounts = personCounts(pruned.nodes);
      expect(pCounts['I1']).toBe(1);
      // Adam appears once in F3 and once in F4 (not 4x via extra-marriage seeds!)
      expect(pCounts['I13']).toBe(2);
      expect(pCounts['I15']).toBe(1);
      expect(pCounts['I17']).toBe(1);
      expect(familyCounts(pruned.nodes)['F7']).toBe(1);

      // F4 is a distinct marriage (NOT a whole-couple stub); only Adam's indiParents slot is pruned
      const f4 = pruned.nodes.find((n) => n.familyId === 'F4')!;
      expect(f4.duplicateOf).toBeUndefined();
      expect(f4.prunedSlots?.indiParents?.entityId).toBe('I13');
      expect(f4.expanders.indiParents).toBe('plus');
    });

    it('allows non-shared partner (Jadwiga) to climb parents while pruning Adam slot', () => {
      const base = gedcomToModel(
        fs.readFileSync(
          path.join(
            IMPLEX_FIXTURE_DIR,
            '02-shared-grandfather-half-cousins.ged',
          ),
          'utf8',
        ),
      );
      const data: ModelData = {
        indis: [
          ...base.indis.map((p) =>
            p.id === 'I16' ? { ...p, famc: 'F_JADWIGA_PAR' } : p,
          ),
          { id: 'JP1', firstName: 'Henryk', lastName: 'Krol', fams: ['F_JADWIGA_PAR'] },
          { id: 'JP2', firstName: 'Wanda', lastName: 'Krol', fams: ['F_JADWIGA_PAR'] },
        ],
        fams: [
          ...base.fams,
          { id: 'F_JADWIGA_PAR', husb: 'JP1', wife: 'JP2', children: ['I16'] },
        ],
      };
      const g = createModelGraph(data);
      const pruned = runLayout(
        g,
        'hourglass',
        { startIndi: 'I5' },
        { implex: 'prune' },
      );
      expect(familyCounts(pruned.nodes)['F7']).toBe(1);
      expect(familyCounts(pruned.nodes)['F_JADWIGA_PAR']).toBe(1);
      const f4 = pruned.nodes.find((n) => n.familyId === 'F4')!;
      expect(f4.prunedSlots?.indiParents?.entityId).toBe('I13');
      expect(f4.prunedSlots?.spouseParents).toBeUndefined();
    });
  });

  describe('Scenario 03: Husband GM = Wife GGM (cross-generation, same couple F3)', () => {
    const graph = loadGedcomGraph('03-grandmother-is-great-grandmother.ged');

    it('FIFO BFS always picks shallower G-2 primary even when starting on deeper Wife I2', () => {
      for (const startIndi of ['I2', 'I1']) {
        const pruned = runLayout(
          graph,
          'hourglass',
          { startIndi },
          { implex: 'prune' },
        );
        const f3Nodes = pruned.nodes.filter((n) => n.familyId === 'F3');
        expect(f3Nodes).toHaveLength(2);
        const canonical = f3Nodes.find((n) => n.duplicateOf === undefined)!;
        const stub = f3Nodes.find((n) => n.duplicateOf !== undefined)!;
        expect(canonical.generation).toBe(-2);
        expect(stub.generation).toBe(-3);
        expect(stub.duplicateOf).toBe(canonical.id);
        expect(stub.prunedSlots?.spouseParents?.targetNodeId).toBe(
          canonical.id,
        );
        expect(familyCounts(pruned.nodes)['F7']).toBe(1);
      }
    });

    it('keeps shallower G-3 primary and spine intact in relatives (start child I3)', () => {
      const pruned = runLayout(
        graph,
        'relatives',
        { startIndi: 'I3' },
        { implex: 'prune' },
      );
      expect(personCounts(pruned.nodes)['I3']).toBe(1);
      expect(familyCounts(pruned.nodes)['F7']).toBe(1);
      const f3Nodes = pruned.nodes.filter((n) => n.familyId === 'F3');
      const canonical = f3Nodes.find((n) => n.duplicateOf === undefined)!;
      const stub = f3Nodes.find((n) => n.duplicateOf !== undefined)!;
      expect(canonical.generation).toBe(-3);
      expect(stub.generation).toBe(-4);
    });
  });

  describe('Scenario 04: Husband GM = Wife GGM (cross-generation + remarried GM I15)', () => {
    const graph = loadGedcomGraph(
      '04-grandmother-is-great-grandmother-remarried.ged',
    );

    it('keeps shallower F3B (G-2) canonical and prunes only Katarzyna slot on F3A (G-3)', () => {
      for (const startIndi of ['I2', 'I1']) {
        const pruned = runLayout(
          graph,
          'hourglass',
          { startIndi },
          { implex: 'prune' },
        );
        const f3b = pruned.nodes.find((n) => n.familyId === 'F3B')!;
        const f3a = pruned.nodes.find((n) => n.familyId === 'F3A')!;
        expect(f3b.generation).toBe(-2);
        expect(f3a.generation).toBe(-3);
        expect(f3b.prunedSlots).toBeUndefined();
        expect(f3a.prunedSlots?.spouseParents?.targetNodeId).toBe(f3b.id);
        expect(f3a.prunedSlots?.spouseParents?.entityId).toBe('I15');
        expect(familyCounts(pruned.nodes)['F7']).toBe(1);
      }
    });

    it('skips spine-owned extra marriages in relatives (Katarzyna 2x instead of 4x)', () => {
      const expanded = runLayout(graph, 'relatives', { startIndi: 'I3' });
      const pruned = runLayout(
        graph,
        'relatives',
        { startIndi: 'I3' },
        { implex: 'prune' },
      );
      expect(personCounts(expanded.nodes)['I15']).toBe(4);
      expect(personCounts(pruned.nodes)['I15']).toBe(2);
      expect(personCounts(pruned.nodes)['I3']).toBe(1);
      expect(familyCounts(pruned.nodes)['F7']).toBe(1);
    });
  });

  it('supports triple occurrence pointing both stubs to the single primary copy', () => {
    const data: ModelData = {
      indis: [
        { id: 'R', fams: ['F_R'] },
        { id: 'RS', fams: ['F_R'] },
        { id: 'A', famc: 'F_R', fams: ['F_A'] },
        { id: 'B', famc: 'F_R', fams: ['F_B'] },
        { id: 'C', famc: 'F_R', fams: ['F_C'] },
        { id: 'X', famc: 'F_A', fams: ['F_X'] },
        { id: 'Y', famc: 'F_B', fams: ['F_X'] },
        // Also reachable via F_C via marriage of X's child Z with C's child W
        { id: 'Z', famc: 'F_X', fams: ['F_Z'] },
        { id: 'W', famc: 'F_C', fams: ['F_Z'] },
        { id: 'LEAF', famc: 'F_Z' },
      ],
      fams: [
        { id: 'F_R', husb: 'R', wife: 'RS', children: ['A', 'B', 'C'] },
        { id: 'F_A', husb: 'A', children: ['X'] },
        { id: 'F_B', wife: 'B', children: ['Y'] },
        { id: 'F_C', husb: 'C', children: ['W'] },
        { id: 'F_X', husb: 'X', wife: 'Y', children: ['Z'] },
        { id: 'F_Z', husb: 'Z', wife: 'W', children: ['LEAF'] },
      ],
    };
    const graph = createModelGraph(data);
    const pruned = runLayout(
      graph,
      'hourglass',
      { startIndi: 'R' },
      { implex: 'prune', maxAncestorGenerations: 0 },
    );
    expect(personCounts(pruned.nodes)['LEAF']).toBe(1);
    const fxNodes = pruned.nodes.filter((n) => n.familyId === 'F_X');
    expect(fxNodes).toHaveLength(2);
    const primary = fxNodes.find((n) => n.duplicateOf === undefined)!;
    const stub = fxNodes.find((n) => n.duplicateOf !== undefined)!;
    expect(stub.duplicateOf).toBe(primary.id);
  });

  it('handles mixed remarriage (1 seen + 1 unseen) and all-seen compact stub', () => {
    const data: ModelData = {
      indis: [
        { id: 'R', fams: ['F_R'] },
        { id: 'S1', famc: 'F_R', fams: ['F_S1'] },
        { id: 'S2', famc: 'F_R', fams: ['F_S2'] },
        // Child P is reached via F_S1 (expanding F_M1) and F_S2 (also married into F_M1 AND F_M2)
        { id: 'P1', famc: 'F_S1', fams: ['F_M1'] },
        { id: 'P2', famc: 'F_S2', fams: ['F_M1', 'F_M2'] },
        { id: 'SP2', fams: ['F_M2'] },
        { id: 'KID1', famc: 'F_M1' },
        { id: 'KID2', famc: 'F_M2' },
      ],
      fams: [
        { id: 'F_R', husb: 'R', children: ['S1', 'S2'] },
        { id: 'F_S1', husb: 'S1', children: ['P1'] },
        { id: 'F_S2', husb: 'S2', children: ['P2'] },
        { id: 'F_M1', husb: 'P1', wife: 'P2', children: ['KID1'] },
        { id: 'F_M2', husb: 'P2', wife: 'SP2', children: ['KID2'] },
      ],
    };
    const graph = createModelGraph(data);
    const pruned = runLayout(
      graph,
      'hourglass',
      { startIndi: 'R' },
      { implex: 'prune', maxAncestorGenerations: 0 },
    );
    const counts = personCounts(pruned.nodes);
    // KID1 expanded once, KID2 (unseen marriage F_M2) still expanded!
    expect(counts['KID1']).toBe(1);
    expect(counts['KID2']).toBe(1);
  });

  it('keeps collapsed primary stable without teleporting children/ancestors to stub', () => {
    const graph = loadGedcomGraph('03-grandmother-is-great-grandmother.ged');
    const base = runLayout(
      graph,
      'hourglass',
      { startIndi: 'I2' },
      { implex: 'prune' },
    );
    const primaryF3 = base.nodes.find(
      (n) => n.familyId === 'F3' && n.duplicateOf === undefined,
    )!;
    const collapsed = new Set([expanderKey(primaryF3.id, 'spouseParents')]);
    const folded = runLayout(
      graph,
      'hourglass',
      { startIndi: 'I2', collapsed },
      { implex: 'prune' },
    );
    // F7 must stay hidden (NOT teleport to the G-3 stub!)
    expect(familyCounts(folded.nodes)['F7']).toBeUndefined();
    const foldedPrimary = folded.nodes.find((n) => n.id === primaryF3.id)!;
    expect(foldedPrimary.expanders.spouseParents).toBe('plus');
  });

  it('expands pruned slots inline via ViewState.expanded with path-stable keys', () => {
    const graph = loadGedcomGraph('03-grandmother-is-great-grandmother.ged');
    const pruned = runLayout(
      graph,
      'hourglass',
      { startIndi: 'I2' },
      { implex: 'prune' },
    );
    const stub = pruned.nodes.find(
      (n) => n.familyId === 'F3' && n.duplicateOf !== undefined,
    )!;
    const slotInfo = stub.prunedSlots?.spouseParents!;
    expect(slotInfo).toBeDefined();
    expect(slotInfo.expanded).toBeUndefined();
    expect(slotInfo.stableKey).not.toContain(':1');
    expect(familyCounts(pruned.nodes)['F7']).toBe(1);

    // Force-expand that specific stub slot
    const expandedLayout = runLayout(
      graph,
      'hourglass',
      { startIndi: 'I2', expanded: new Set([slotInfo.stableKey]) },
      { implex: 'prune' },
    );
    expect(familyCounts(expandedLayout.nodes)['F7']).toBe(2);
    const expandedStub = expandedLayout.nodes.find(
      (n) => n.familyId === 'F3' && n.duplicateOf !== undefined,
    )!;
    expect(expandedStub.expanders.spouseParents).toBe('minus');
    expect(expandedStub.prunedSlots?.spouseParents?.expanded).toBe(true);
    expect(expandedStub.prunedSlots?.spouseParents?.stableKey).toBe(
      slotInfo.stableKey,
    );

    // Removing the key folds it cleanly back
    const refolded = runLayout(
      graph,
      'hourglass',
      { startIndi: 'I2', expanded: new Set() },
      { implex: 'prune' },
    );
    expect(familyCounts(refolded.nodes)['F7']).toBe(1);
  });

  it('preserves lazy traversal past maxGenerations and validates ViewState.expanded', () => {
    const raw = loadGedcomGraph('01-shared-grandfather-full-cousins.ged');
    const childrenCalls: string[] = [];
    const spyGraph: FamilyGraph = {
      hasPerson: (id) => raw.hasPerson(id),
      hasFamily: (id) => raw.hasFamily(id),
      getPersonParentFamily: (id) => raw.getPersonParentFamily(id),
      getPersonSpouseFamilies: (id) => raw.getPersonSpouseFamilies(id),
      getFamilyPartners: (id) => raw.getFamilyPartners(id),
      getFamilyChildren: (id) => {
        childrenCalls.push(id);
        return raw.getFamilyChildren(id);
      },
    };
    const res = computeLayout(
      { startIndi: 'I13' },
      {
        graph: spyGraph,
        chart: 'hourglass',
        implex: 'prune',
        maxAncestorGenerations: 0,
        maxDescendantGenerations: 1,
        nodePlugin: createDetailedNodePlugin({ model: raw }),
        textMeasurer: measurer,
      },
    );
    expect(res.nodes.length).toBeGreaterThan(0);
    // At maxDescendantGenerations: 1, F1 (depth 2) must never have its children requested
    expect(childrenCalls).not.toContain('F1');
    expect(childrenCalls).not.toContain('F2');

    expect(() =>
      computeLayout(
        { startIndi: 'I1', expanded: 'not-a-set' as unknown as Set<string> },
        {
          graph: raw,
          chart: 'relatives',
          nodePlugin: createSimpleNodePlugin({ model: raw }),
          textMeasurer: measurer,
        },
      ),
    ).toThrow(/ViewState\.expanded/);
  });

  it('forwards implex through createFancyConfig and createBotanicalConfig', () => {
    const graph = loadGedcomGraph('01-shared-grandfather-full-cousins.ged');
    const fancyCfg = createFancyConfig({
      model: graph,
      implex: 'prune',
      textMeasurer: measurer,
    });
    const botanicalCfg = createBotanicalConfig({
      model: graph,
      implex: 'prune',
      textMeasurer: measurer,
    });
    expect(fancyCfg.implex).toBe('prune');
    expect(botanicalCfg.implex).toBe('prune');

    const fancyLayout = computeLayout({ startIndi: 'I13' }, fancyCfg);
    const botLayout = computeLayout({ startIndi: 'I13' }, botanicalCfg);
    expect(personCounts(fancyLayout.nodes)['I1']).toBe(1);
    expect(personCounts(botLayout.nodes)['I1']).toBe(1);

    // Ensure createImplexLayer composes cleanly with fancy layers
    const withLayer = computeLayout(
      { startIndi: 'I13' },
      { ...fancyCfg, layers: [...(fancyCfg.layers ?? []), createImplexLayer()] },
    );
    expect(withLayer.size[0]).toBeGreaterThan(0);
  });
});
