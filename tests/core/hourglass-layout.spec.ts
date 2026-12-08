import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  computeLayout,
  createFixedTextMeasurer,
} from '../../src/core/index.js';
import { IdGenerator } from '../../src/core/id-generator.js';
import { buildAncestorTree } from '../../src/core/tree-builder.js';
import {
  createModelGraph,
  type ModelData,
} from '../../src/model/index.js';
import { createSimpleNodePlugin } from '../../src/presets/index.js';
import { gedcomToModel } from '../../src/gedcom/index.js';
import {
  generateFamily,
  type V3LayoutSnapshotsFile,
} from '../oracle/family-generator.js';
import {
  assertNoNodeOverlaps,
  createOracleNodePlugin,
} from './oracle-layout-helpers.js';

describe('Hourglass layout (Stage 1-3) & V3 Oracle Parity', () => {
  const repoRoot = path.resolve(__dirname, '../..');
  const snapshotsPath = path.join(
    repoRoot,
    'tests/oracle/v3-layout-snapshots.json',
  );
  const snapshots = JSON.parse(
    fs.readFileSync(snapshotsPath, 'utf8'),
  ) as V3LayoutSnapshotsFile;

  const datasetCache = new Map<string, ModelData>();
  const getDataset = (file: string): ModelData => {
    let cached = datasetCache.get(file);
    if (!cached) {
      const fullPath = path.join(repoRoot, 'demo/data', file);
      const raw = fs.readFileSync(fullPath, 'utf8');
      cached = file.endsWith('.ged')
        ? gedcomToModel(raw)
        : (JSON.parse(raw) as ModelData);
      datasetCache.set(file, cached);
    }
    return cached;
  };

  it('matches V3 seam coordinates, size, and origin across all 148 scenarios x 2 Hourglass modes (296 layouts) and preserves invariants for maxDescendantGenerations: 0', () => {
    const measurer = createFixedTextMeasurer(0.6);

    for (const scenario of snapshots.scenarios) {
      const rawData: ModelData =
        scenario.source.kind === 'dataset'
          ? getDataset(scenario.source.file)
          : (generateFamily(scenario.source.seed, scenario.source.params)
              .data as ModelData);

      const graph = createModelGraph(rawData);
      const nodePlugin = createOracleNodePlugin(graph, scenario.sizingMode);

      const modes = [
        {
          v3Key: 'descendant' as const,
          maxAncestorGenerations: 0,
          maxDescendantGenerations: undefined,
        },
        {
          v3Key: 'hourglass' as const,
          maxAncestorGenerations: undefined,
          maxDescendantGenerations: undefined,
        },
      ];

      let fullHourglass: ReturnType<typeof computeLayout> | undefined;

      for (const mode of modes) {
        const expected = scenario.charts[mode.v3Key];
        const actual = computeLayout(
          { startIndi: scenario.startIndi },
          {
            graph,
            chart: 'hourglass',
            direction: 'down',
            maxAncestorGenerations: mode.maxAncestorGenerations,
            maxDescendantGenerations: mode.maxDescendantGenerations,
            nodePlugin,
            textMeasurer: measurer,
          },
        );
        if (mode.v3Key === 'hourglass') {
          fullHourglass = actual;
        }

        assertNoNodeOverlaps(actual.nodes);
        expect(actual.nodes.length, `${scenario.id} (${mode.v3Key}) node count`).toBe(
          expected.nodes.length,
        );
        expect(
          new Set(actual.links.map((l) => l.id)).size,
          `${scenario.id} (${mode.v3Key}) unique link ids`,
        ).toBe(actual.links.length);

        const ancDeltaY = expected.hasUnequalMultiMarriageRoot
          ? (expected.unequalRootAncDeltaY ?? 0)
          : 0;

        const seenActualIds = new Set<string>();
        const startSpouseCount = graph.getPersonSpouseFamilies(
          scenario.startIndi,
        ).length;

        for (let i = 0; i < expected.nodes.length; i++) {
          const expNode = expected.nodes[i]!;
          const actNode = actual.nodes[i]!;
          expect(seenActualIds.has(actNode.id)).toBe(false);
          seenActualIds.add(actNode.id);

          expect(actNode.indiId, `${scenario.id} (${mode.v3Key}) node[${i}].indiId`).toBe(
            expNode.indiId,
          );
          expect(actNode.spouseId, `${scenario.id} (${mode.v3Key}) node[${i}].spouseId`).toBe(
            expNode.spouseId,
          );
          expect(actNode.familyId, `${scenario.id} (${mode.v3Key}) node[${i}].familyId`).toBe(
            expNode.familyId,
          );
          if (
            actNode.familyId !== undefined &&
            !(mode.v3Key === 'hourglass' && startSpouseCount > 1)
          ) {
            expect(actNode.id, `${scenario.id} (${mode.v3Key}) node[${i}].id`).toBe(
              expNode.id,
            );
          }
          expect(actNode.generation).toBe(expNode.generation);
          expect(actNode.x, `${scenario.id} (${mode.v3Key}) ${actNode.id}.x`).toBeCloseTo(
            expNode.x,
            2,
          );
          const expectedY =
            expNode.generation < 0 ? expNode.y + ancDeltaY : expNode.y;
          expect(actNode.y, `${scenario.id} (${mode.v3Key}) ${actNode.id}.y`).toBeCloseTo(
            expectedY,
            2,
          );
        }

        if (!expected.hasUnequalMultiMarriageRoot) {
          expect(actual.size[0], `${scenario.id} (${mode.v3Key}) width`).toBeCloseTo(
            expected.size[0],
            2,
          );
          expect(actual.size[1], `${scenario.id} (${mode.v3Key}) height`).toBeCloseTo(
            expected.size[1],
            2,
          );
          expect(actual.origin[0], `${scenario.id} (${mode.v3Key}) originX`).toBeCloseTo(
            expected.origin[0],
            2,
          );
          expect(actual.origin[1], `${scenario.id} (${mode.v3Key}) originY`).toBeCloseTo(
            expected.origin[1],
            2,
          );
        }
      }

      // maxDescendantGenerations: 0 keeps generation-0 root couple / extra
      // marriages and the full ancestor half while omitting descendants and
      // suppressing children expanders.
      const zeroDesc = computeLayout(
        { startIndi: scenario.startIndi },
        {
          graph,
          chart: 'hourglass',
          direction: 'down',
          maxDescendantGenerations: 0,
          nodePlugin,
          textMeasurer: measurer,
        },
      );
      assertNoNodeOverlaps(zeroDesc.nodes);
      const zeroDescNodeIds = new Set(zeroDesc.nodes.map((n) => n.id));
      expect(zeroDescNodeIds.size, `${scenario.id} (zeroDesc) unique node ids`).toBe(
        zeroDesc.nodes.length,
      );
      expect(
        new Set(zeroDesc.links.map((l) => l.id)).size,
        `${scenario.id} (zeroDesc) unique link ids`,
      ).toBe(zeroDesc.links.length);
      for (const link of zeroDesc.links) {
        expect(zeroDescNodeIds.has(link.fromNodeId)).toBe(true);
        expect(zeroDescNodeIds.has(link.toNodeId)).toBe(true);
      }

      const fullGen0 = fullHourglass!.nodes.filter((n) => n.generation === 0);
      const zeroDescGen0 = zeroDesc.nodes.filter((n) => n.generation === 0);
      expect(zeroDesc.nodes.every((n) => n.generation <= 0)).toBe(true);
      expect(zeroDescGen0.length, `${scenario.id} (zeroDesc) gen-0 count`).toBe(
        fullGen0.length,
      );
      for (let i = 0; i < fullGen0.length; i++) {
        expect(zeroDescGen0[i]!.id).toBe(fullGen0[i]!.id);
        expect(zeroDescGen0[i]!.indiId).toBe(fullGen0[i]!.indiId);
        expect(zeroDescGen0[i]!.spouseId).toBe(fullGen0[i]!.spouseId);
        expect(zeroDescGen0[i]!.familyId).toBe(fullGen0[i]!.familyId);
        expect(zeroDescGen0[i]!.isRoot).toBe(fullGen0[i]!.isRoot);
        expect(zeroDescGen0[i]!.expanders.children).toBeUndefined();
        expect(zeroDescGen0[i]!.expanders.indiParents).toBe(
          fullGen0[i]!.expanders.indiParents,
        );
        expect(zeroDescGen0[i]!.expanders.spouseParents).toBe(
          fullGen0[i]!.expanders.spouseParents,
        );
      }

      const fullAnc = fullHourglass!.nodes.filter((n) => n.generation < 0);
      const zeroDescAnc = zeroDesc.nodes.filter((n) => n.generation < 0);
      expect(zeroDescAnc.length, `${scenario.id} (zeroDesc) ancestor count`).toBe(
        fullAnc.length,
      );
      for (let i = 0; i < fullAnc.length; i++) {
        expect(zeroDescAnc[i]!.indiId).toBe(fullAnc[i]!.indiId);
        expect(zeroDescAnc[i]!.spouseId).toBe(fullAnc[i]!.spouseId);
        expect(zeroDescAnc[i]!.familyId).toBe(fullAnc[i]!.familyId);
        expect(zeroDescAnc[i]!.generation).toBe(fullAnc[i]!.generation);
        expect(zeroDescAnc[i]!.x).toBeCloseTo(fullAnc[i]!.x, 2);
        expect(zeroDescAnc[i]!.y).toBeCloseTo(fullAnc[i]!.y, 2);
      }

      // Unmarried start persons still match V3's pure ancestor layout geometry.
      if (graph.getPersonSpouseFamilies(scenario.startIndi).length === 0) {
        const expAnc = scenario.charts.ancestor;
        expect(zeroDesc.size[0], `${scenario.id} (zeroDesc unmarried) width`).toBeCloseTo(
          expAnc.size[0],
          2,
        );
        expect(zeroDesc.size[1], `${scenario.id} (zeroDesc unmarried) height`).toBeCloseTo(
          expAnc.size[1],
          2,
        );
        expect(zeroDesc.origin[0], `${scenario.id} (zeroDesc unmarried) originX`).toBeCloseTo(
          expAnc.origin[0],
          2,
        );
        expect(zeroDesc.origin[1], `${scenario.id} (zeroDesc unmarried) originY`).toBeCloseTo(
          expAnc.origin[1],
          2,
        );
      }
    }
  });

  it('handles missing startIndi, missing references, asymmetric links, and cycles gracefully', () => {
    const cyclicAndBroken: ModelData = {
      indis: [
        { id: 'I1', firstName: 'Root', famc: 'F_CYCLE', fams: ['F_MISSING'] },
        { id: 'I2', firstName: 'Parent', famc: 'F_CYCLE' }, // I2 is both parent AND child in F_CYCLE!
        { id: 'I3', firstName: 'OneSidedChild', famc: 'F_ASYM' },
      ],
      fams: [
        { id: 'F_CYCLE', husb: 'I2', wife: 'I_GHOST', children: ['I1'] },
        { id: 'F_ASYM', husb: 'I1' }, // I3 points to F_ASYM via famc without F_ASYM listing I3
      ],
    };

    const graph = createModelGraph(cyclicAndBroken);
    expect(graph.problems.some((p) => p.code === 'ASYMMETRIC_CHILD_LINK')).toBe(
      true,
    );
    expect(graph.getFamilyChildren('F_ASYM')).toContain('I3');

    const plugin = createSimpleNodePlugin({ model: graph });
    const measurer = createFixedTextMeasurer();

    // Missing startIndi returns finite [0, 0]
    const emptyRes = computeLayout(
      { startIndi: 'DOES_NOT_EXIST' },
      { graph, chart: 'hourglass', nodePlugin: plugin, textMeasurer: measurer },
    );
    expect(emptyRes.size).toEqual([0, 0]);
    expect(emptyRes.origin).toEqual([0, 0]);
    expect(emptyRes.nodes).toEqual([]);
    expect(
      emptyRes.problems.some((p) => p.code === 'MISSING_START_PERSON'),
    ).toBe(true);

    // Cyclic + missing references terminate cleanly and report Problems
    const res = computeLayout(
      { startIndi: 'I1' },
      { graph, chart: 'hourglass', nodePlugin: plugin, textMeasurer: measurer },
    );
    expect(Number.isFinite(res.size[0])).toBe(true);
    expect(Number.isFinite(res.size[1])).toBe(true);
    expect(res.problems.some((p) => p.code === 'CYCLE_DETECTED')).toBe(true);
    expect(res.problems.some((p) => p.code === 'MISSING_PERSON')).toBe(true);
    expect(res.problems.some((p) => p.code === 'MISSING_FAMILY')).toBe(true);
    // One-sided child I3 was reconciled and rendered
    expect(res.nodes.some((n) => n.indiId === 'I3')).toBe(true);
  });

  it('preserves DAG pedigree collapse (cousin marriages & shared ancestors) while suppressing boundary expanders', () => {
    const cousinData: ModelData = {
      indis: [
        { id: 'I1', fams: ['F1'] },
        { id: 'I2', fams: ['F1'] },
        { id: 'I3', famc: 'F1', fams: ['F2'] },
        { id: 'I4', famc: 'F1', fams: ['F2'] },
        { id: 'I5', famc: 'F2' },
      ],
      fams: [
        { id: 'F1', husb: 'I1', wife: 'I2', children: ['I3', 'I4'] },
        { id: 'F2', husb: 'I3', wife: 'I4', children: ['I5'] },
      ],
    };
    const graph = createModelGraph(cousinData);
    const plugin = createSimpleNodePlugin({ model: graph });
    const measurer = createFixedTextMeasurer();

    // Descendant view from I1: F2 appears twice (F2 and F2:1) and I5 appears twice (I5 and I5:1)
    const desc = computeLayout(
      { startIndi: 'I1' },
      {
        graph,
        chart: 'hourglass',
        maxAncestorGenerations: 0,
        nodePlugin: plugin,
        textMeasurer: measurer,
      },
    );
    const ids = desc.nodes.map((n) => n.id);
    expect(ids).toContain('F2');
    expect(ids).toContain('F2:1');
    expect(ids).toContain('I5');
    expect(ids).toContain('I5:1');
    expect(desc.problems).toEqual([]);

    // Generation limit = 1 suppresses children expander at depth 1
    const limited = computeLayout(
      { startIndi: 'I1' },
      {
        graph,
        chart: 'hourglass',
        maxAncestorGenerations: 0,
        maxDescendantGenerations: 1,
        nodePlugin: plugin,
        textMeasurer: measurer,
      },
    );
    const f2Node = limited.nodes.find((n) => n.id === 'F2')!;
    expect(f2Node.expanders.children).toBeUndefined();
  });

  it('satisfies 4-direction reflection and transposition invariants across down, up, right, and left', () => {
    const measurer = createFixedTextMeasurer(0.6);

    for (let seed = 2001; seed <= 2015; seed++) {
      const { data, startIndi } = generateFamily(seed, {
        ancestorGenerations: 2,
        descendantGenerations: 2,
        maxSiblings: 3,
        remarriageProb: 0.3,
        pedigreeCollapseProb: 0.1,
        singleParentProb: 0.2,
        parentlessSiblingsProb: 0,
        marriageDetailsProb: 0.7,
        wideMarriageProb: 0.2,
      });
      const graph = createModelGraph(data as ModelData);
      const plugin = createOracleNodePlugin(graph, 'withMarriage');

      const down = computeLayout(
        { startIndi },
        { graph, chart: 'hourglass', direction: 'down', nodePlugin: plugin, textMeasurer: measurer },
      );
      const up = computeLayout(
        { startIndi },
        { graph, chart: 'hourglass', direction: 'up', nodePlugin: plugin, textMeasurer: measurer },
      );
      const right = computeLayout(
        { startIndi },
        { graph, chart: 'hourglass', direction: 'right', nodePlugin: plugin, textMeasurer: measurer },
      );
      const left = computeLayout(
        { startIndi },
        { graph, chart: 'hourglass', direction: 'left', nodePlugin: plugin, textMeasurer: measurer },
      );

      assertNoNodeOverlaps(down.nodes);
      assertNoNodeOverlaps(up.nodes);
      assertNoNodeOverlaps(right.nodes);
      assertNoNodeOverlaps(left.nodes);

      // 'up' mirrors 'down' across y (with marriage boxes flipped above the seam)
      expect(up.size).toEqual(down.size);
      expect(up.nodes.length).toBe(down.nodes.length);
      for (let i = 0; i < down.nodes.length; i++) {
        const dNode = down.nodes[i]!;
        const uNode = up.nodes[i]!;
        expect(uNode.id).toBe(dNode.id);
        expect(uNode.x).toBeCloseTo(dNode.x, 4);
        expect(uNode.y).toBeCloseTo(-dNode.y, 4);

        const dFam = dNode.regions.find((r) => r.kind === 'family');
        const uFam = uNode.regions.find((r) => r.kind === 'family');
        if (dFam && uFam) {
          expect(dFam.y).toBe(0);
          expect(uFam.y).toBe(-uFam.height); // flipped above seam!
        }
      }

      // 'left' mirrors 'right' across x (with marriage boxes flipped left of the seam)
      expect(left.size).toEqual(right.size);
      expect(left.nodes.length).toBe(right.nodes.length);
      for (let i = 0; i < right.nodes.length; i++) {
        const rNode = right.nodes[i]!;
        const lNode = left.nodes[i]!;
        expect(lNode.id).toBe(rNode.id);
        expect(lNode.y).toBeCloseTo(rNode.y, 4);
        expect(lNode.x).toBeCloseTo(-rNode.x, 4);

        const rFam = rNode.regions.find((r) => r.kind === 'family');
        const lFam = lNode.regions.find((r) => r.kind === 'family');
        if (rFam && lFam) {
          expect(rFam.x).toBe(0);
          expect(lFam.x).toBe(-lFam.width); // flipped left of seam!
        }
      }
    }
  });

  it('enforces ancestor and descendant generation limits without mutating IdGenerator at limit 0 or counting extra marriages', () => {
    const chain: ModelData = {
      indis: [
        { id: 'I1', fams: ['F1'] },
        { id: 'I2', famc: 'F1', fams: ['F2', 'F4'] },
        { id: 'I3', famc: 'F2', fams: ['F3'] },
        { id: 'I4', famc: 'F3' },
        { id: 'I5', fams: ['F4'] },
      ],
      fams: [
        { id: 'F1', husb: 'I1', children: ['I2'] },
        { id: 'F2', husb: 'I2', children: ['I3'] },
        { id: 'F3', husb: 'I3', children: ['I4'] },
        { id: 'F4', husb: 'I2', wife: 'I5' },
      ],
    };
    const graph = createModelGraph(chain);
    const plugin = createSimpleNodePlugin({ model: graph });
    const measurer = createFixedTextMeasurer();

    // Ancestor limits: 0, 1, 2, 3, undefined
    for (const limit of [0, 1, 2, 3, undefined]) {
      const res = computeLayout(
        { startIndi: 'I4' },
        {
          graph,
          chart: 'hourglass',
          maxDescendantGenerations: 0,
          ...(limit === undefined ? {} : { maxAncestorGenerations: limit }),
          nodePlugin: plugin,
          textMeasurer: measurer,
        },
      );
      const expectedAncestors = ['I3', 'I2', 'I1'].slice(
        0,
        limit === undefined ? 3 : limit,
      );
      expect(res.nodes.map((n) => n.indiId)).toEqual([
        ...expectedAncestors,
        'I4',
      ]);
    }

    // A zero ancestor limit leaves the omitted parent family ID unused in IdGenerator
    const idGenerator = new IdGenerator();
    buildAncestorTree({
      graph,
      rootSpec: { kind: 'person', personId: 'I4' },
      baseGeneration: 0,
      maxGenerations: 0,
      idGenerator,
      rowPrefix: 'test',
      problems: [],
    });
    expect(idGenerator.getId('F3')).toBe('F3');

    // Family ancestor root counts as generation 0
    const famRoot = buildAncestorTree({
      graph,
      rootSpec: { kind: 'family', familyId: 'F3' },
      baseGeneration: 0,
      maxGenerations: 0,
      idGenerator: new IdGenerator(),
      rowPrefix: 'test',
      problems: [],
    });
    expect(famRoot.nodes.map((n) => n.indiId)).toEqual(['I3']);

    // Descendant limits: 0, 1, 2, undefined
    for (const limit of [0, 1, 2, undefined]) {
      const res = computeLayout(
        { startIndi: 'I1' },
        {
          graph,
          chart: 'hourglass',
          maxAncestorGenerations: 0,
          ...(limit === undefined ? {} : { maxDescendantGenerations: limit }),
          nodePlugin: plugin,
          textMeasurer: measurer,
        },
      );
      const ids = res.nodes.map((n) => n.indiId);
      expect(ids.includes('I2')).toBe(limit !== 0);
      expect(ids.includes('I3')).toBe(limit === undefined || limit >= 2);
      expect(ids.includes('I4')).toBe(limit === undefined);
    }

    // Multiple root marriages do not consume a generation
    const multiMarriage = computeLayout(
      { startIndi: 'I2' },
      {
        graph,
        chart: 'hourglass',
        maxAncestorGenerations: 0,
        maxDescendantGenerations: 1,
        nodePlugin: plugin,
        textMeasurer: measurer,
      },
    );
    expect(multiMarriage.nodes.some((n) => n.indiId === 'I3')).toBe(true);
    expect(multiMarriage.nodes.some((n) => n.indiId === 'I4')).toBe(false);
    expect(multiMarriage.nodes.some((n) => n.spouseId === 'I5')).toBe(true);
  });

  it('keeps root spouse(s) and climbs spouse ancestors at maxDescendantGenerations: 0, matching relatives', () => {
    const data: ModelData = {
      indis: [
        { id: 'S', famc: 'F_SP', fams: ['F_ROOT'] },
        { id: 'W', famc: 'F_WP', fams: ['F_ROOT'] },
        { id: 'C', famc: 'F_ROOT', fams: ['F_C'] },
        { id: 'GC', famc: 'F_C' },
        { id: 'SP1', famc: 'F_SGP', fams: ['F_SP'] },
        { id: 'SP2', fams: ['F_SP'] },
        { id: 'SGP', fams: ['F_SGP'] },
        { id: 'WP1', famc: 'F_WGP', fams: ['F_WP'] },
        { id: 'WP2', fams: ['F_WP'] },
        { id: 'WGP', fams: ['F_WGP'] },
      ],
      fams: [
        { id: 'F_ROOT', husb: 'S', wife: 'W', children: ['C'] },
        { id: 'F_C', husb: 'C', children: ['GC'] },
        { id: 'F_SP', husb: 'SP1', wife: 'SP2', children: ['S'] },
        { id: 'F_SGP', husb: 'SGP', children: ['SP1'] },
        { id: 'F_WP', husb: 'WP1', wife: 'WP2', children: ['W'] },
        { id: 'F_WGP', husb: 'WGP', children: ['WP1'] },
      ],
    };
    const graph = createModelGraph(data);
    const plugin = createSimpleNodePlugin({ model: graph });
    const measurer = createFixedTextMeasurer();

    // Single-marriage root with maxDescendantGenerations: 0
    for (const startIndi of ['S', 'W'] as const) {
      const hg = computeLayout(
        { startIndi },
        {
          graph,
          chart: 'hourglass',
          maxDescendantGenerations: 0,
          nodePlugin: plugin,
          textMeasurer: measurer,
        },
      );
      const rel = computeLayout(
        { startIndi },
        {
          graph,
          chart: 'relatives',
          maxDescendantGenerations: 0,
          nodePlugin: plugin,
          textMeasurer: measurer,
        },
      );
      assertNoNodeOverlaps(hg.nodes);

      const hgRoot = hg.nodes.find((n) => n.id === 'F_ROOT')!;
      const relRoot = rel.nodes.find((n) => n.id === 'F_ROOT')!;
      expect(hgRoot.indiId).toBe(startIndi);
      expect(hgRoot.spouseId).toBe(startIndi === 'S' ? 'W' : 'S');
      expect(hgRoot.indiId).toBe(relRoot.indiId);
      expect(hgRoot.spouseId).toBe(relRoot.spouseId);
      expect(hgRoot.expanders).toEqual({
        indiParents: 'minus',
        spouseParents: 'minus',
      });
      expect(hgRoot.expanders).toEqual(relRoot.expanders);

      const hgPeople = new Set(
        hg.nodes.flatMap((n) => [n.indiId, n.spouseId].filter(Boolean)),
      );
      expect(hgPeople).toEqual(
        new Set(['S', 'W', 'SP1', 'SP2', 'SGP', 'WP1', 'WP2', 'WGP']),
      );
      expect(hgPeople).toEqual(
        new Set(
          rel.nodes.flatMap((n) => [n.indiId, n.spouseId].filter(Boolean)),
        ),
      );
      expect(hg.nodes.every((n) => n.generation <= 0)).toBe(true);
    }

    // Combined maxAncestorGenerations: 1 + maxDescendantGenerations: 0
    const anc1Desc0 = computeLayout(
      { startIndi: 'S' },
      {
        graph,
        chart: 'hourglass',
        maxAncestorGenerations: 1,
        maxDescendantGenerations: 0,
        nodePlugin: plugin,
        textMeasurer: measurer,
      },
    );
    assertNoNodeOverlaps(anc1Desc0.nodes);
    expect(new Set(anc1Desc0.nodes.map((n) => n.id))).toEqual(
      new Set(['F_ROOT', 'F_SP', 'F_WP']),
    );
    expect(anc1Desc0.nodes.find((n) => n.id === 'F_ROOT')!.expanders).toEqual({
      indiParents: 'minus',
      spouseParents: 'minus',
    });
    expect(anc1Desc0.nodes.find((n) => n.id === 'F_SP')!.expanders).toEqual({});
    expect(anc1Desc0.nodes.find((n) => n.id === 'F_WP')!.expanders).toEqual({});

    // Both limits at 0: keep start couple, no ancestors, no children, no expanders
    const zeroBothHg = computeLayout(
      { startIndi: 'S' },
      {
        graph,
        chart: 'hourglass',
        maxAncestorGenerations: 0,
        maxDescendantGenerations: 0,
        nodePlugin: plugin,
        textMeasurer: measurer,
      },
    );
    const zeroBothRel = computeLayout(
      { startIndi: 'S' },
      {
        graph,
        chart: 'relatives',
        maxAncestorGenerations: 0,
        maxDescendantGenerations: 0,
        nodePlugin: plugin,
        textMeasurer: measurer,
      },
    );
    expect(zeroBothHg.nodes.map((n) => n.id)).toEqual(['F_ROOT']);
    expect(zeroBothHg.nodes[0]!.indiId).toBe('S');
    expect(zeroBothHg.nodes[0]!.spouseId).toBe('W');
    expect(zeroBothHg.nodes[0]!.expanders).toEqual({});
    expect(zeroBothHg.links).toEqual([]);
    expect(zeroBothHg.nodes.map((n) => [n.id, n.indiId, n.spouseId])).toEqual(
      zeroBothRel.nodes.map((n) => [n.id, n.indiId, n.spouseId]),
    );

    // Multi-marriage root: keeps extra marriages at gen 0, climbs only startIndi's ancestors
    const multiData: ModelData = {
      indis: [
        { id: 'S', famc: 'F_SP', fams: ['F1', 'F2'] },
        { id: 'W1', famc: 'F_W1P', fams: ['F1'] },
        { id: 'W2', famc: 'F_W2P', fams: ['F2'] },
        { id: 'C1', famc: 'F1' },
        { id: 'C2', famc: 'F2' },
        { id: 'SP', fams: ['F_SP'] },
        { id: 'W1P', fams: ['F_W1P'] },
        { id: 'W2P', fams: ['F_W2P'] },
      ],
      fams: [
        { id: 'F1', husb: 'S', wife: 'W1', children: ['C1'] },
        { id: 'F2', husb: 'S', wife: 'W2', children: ['C2'] },
        { id: 'F_SP', husb: 'SP', children: ['S'] },
        { id: 'F_W1P', husb: 'W1P', children: ['W1'] },
        { id: 'F_W2P', husb: 'W2P', children: ['W2'] },
      ],
    };
    const multiGraph = createModelGraph(multiData);
    const multiPlugin = createSimpleNodePlugin({ model: multiGraph });

    const multiHg = computeLayout(
      { startIndi: 'S' },
      {
        graph: multiGraph,
        chart: 'hourglass',
        maxDescendantGenerations: 0,
        nodePlugin: multiPlugin,
        textMeasurer: measurer,
      },
    );
    const multiRel = computeLayout(
      { startIndi: 'S' },
      {
        graph: multiGraph,
        chart: 'relatives',
        maxDescendantGenerations: 0,
        nodePlugin: multiPlugin,
        textMeasurer: measurer,
      },
    );
    assertNoNodeOverlaps(multiHg.nodes);
    expect(new Set(multiHg.nodes.map((n) => n.id))).toEqual(
      new Set(['F_SP', 'F1', 'F2']),
    );
    expect(new Set(multiHg.nodes.map((n) => n.id))).toEqual(
      new Set(multiRel.nodes.map((n) => n.id)),
    );
    expect(multiHg.nodes.find((n) => n.id === 'F1')!.expanders).toEqual({
      indiParents: 'minus',
    });
    expect(multiHg.nodes.find((n) => n.id === 'F2')!.expanders).toEqual({});
    expect(
      multiHg.links.some((l) => l.kind === 'additionalMarriage'),
    ).toBe(true);

    // Multi-marriage root with both limits at 0: keeps both marriages and additionalMarriage link
    const multiZeroBoth = computeLayout(
      { startIndi: 'S' },
      {
        graph: multiGraph,
        chart: 'hourglass',
        maxAncestorGenerations: 0,
        maxDescendantGenerations: 0,
        nodePlugin: multiPlugin,
        textMeasurer: measurer,
      },
    );
    const multiZeroBothRel = computeLayout(
      { startIndi: 'S' },
      {
        graph: multiGraph,
        chart: 'relatives',
        maxAncestorGenerations: 0,
        maxDescendantGenerations: 0,
        nodePlugin: multiPlugin,
        textMeasurer: measurer,
      },
    );
    assertNoNodeOverlaps(multiZeroBoth.nodes);
    expect(multiZeroBoth.nodes.map((n) => n.id)).toEqual(['F1', 'F2']);
    expect(multiZeroBoth.nodes.every((n) => Object.keys(n.expanders).length === 0)).toBe(true);
    expect(multiZeroBoth.links).toEqual(multiZeroBothRel.links);
  });
});
