import { describe, expect, it, vi } from 'vitest';
import {
  computeLayout,
  createFixedTextMeasurer,
  type ViewState,
} from '../../src/core/index.js';
import { createModelGraph, type ModelData } from '../../src/model/index.js';
import { createSimpleNodePlugin } from '../../src/presets/index.js';

function config(data: ModelData) {
  const graph = createModelGraph(data);
  return {
    graph,
    chart: 'relatives' as const,
    nodePlugin: createSimpleNodePlugin({ model: graph }),
    textMeasurer: createFixedTextMeasurer(),
  };
}

describe('Relatives link identity', () => {
  for (const child of ['R', 'S'])
    for (const owner of ['H', 'W']) {
      it(`links retained marriages of ${owner} on ${child}'s side`, () => {
        const options = config({
          indis: ['R', 'S', 'H', 'W', 'X', 'Y'].map((id) => ({ id })),
          fams: [
            { id: 'A', husb: 'R', wife: 'S' },
            { id: 'P', husb: 'H', wife: 'W', children: [child] },
            ...['X', 'Y'].map((id) => ({
              id: `extra${id}`,
              husb: owner === 'H' ? owner : id,
              wife: owner === 'W' ? owner : id,
            })),
          ],
        });
        for (const maxNodes of [2, 3, 4]) {
          const result = computeLayout(
            { startIndi: 'R' },
            { ...options, maxNodes },
          );
          const marriages = result.links.filter(
            (l) => l.kind === 'additionalMarriage',
          );
          expect(result.nodes).toHaveLength(maxNodes);
          expect(marriages).toHaveLength(maxNodes - 2);
          const person = (id: string, slot: string) => {
            const n = result.nodes.find((n) => n.id === id)!;
            return slot === 'indiParents' ? n.indiId : n.spouseId;
          };
          for (const l of marriages) {
            expect(l.fromNodeId).not.toBe(l.toNodeId);
            expect(person(l.fromNodeId, l.fromSlot)).toBe(owner);
            expect(person(l.toNodeId, l.toSlot)).toBe(owner);
          }
        }
      });
    }
  it.each([
    ['B->C', 'A->B'],
    ['X', 'Y'],
  ])('keeps ancestor slots distinct for %s and %s', (left, right) => {
    const options = config({
      indis: ['R', 'S', 'P', 'Q', 'T', 'U'].map((id) => ({ id })),
      fams: [
        { id: 'A', husb: 'R', wife: 'S' },
        { id: left, husb: 'P', children: ['R'] },
        { id: right, husb: 'Q', wife: 'T', children: ['S'] },
        { id: 'C', husb: 'U', children: ['T'] },
      ],
    });
    const layout = (collapsed?: ViewState['collapsed']) =>
      computeLayout(
        { startIndi: 'R', collapsed },
        { ...options, maxAncestorGenerations: 2 },
      );
    const result = layout();
    expect(result.nodes).toHaveLength(4);
    expect(result.links).toContainEqual(
      expect.objectContaining({
        fromNodeId: left,
        toNodeId: 'A',
        childIndiId: 'R',
        toSlot: 'indiParents',
      }),
    );
    expect(result.links).toContainEqual(
      expect.objectContaining({
        fromNodeId: 'C',
        toNodeId: right,
        childIndiId: 'T',
        toSlot: 'spouseParents',
      }),
    );
    expect(
      layout(new Set(['A:indiParents']))
        .nodes.map((n) => n.id)
        .sort(),
    ).toEqual(['A', right, 'C'].sort());
  });
});

describe('Descendant traversal work', () => {
  it('skips generation-boundary children and stops at the first rejected node', () => {
    const children = Array.from({ length: 1000 }, (_, i) => `C${i}`);
    const options = config({
      indis: ['R', ...children].map((id) => ({ id })),
      fams: [{ id: 'F', husb: 'R', children }],
    });
    const read = vi.spyOn(options.graph, 'getFamilyChildren');
    const check = vi.spyOn(options.graph, 'hasPerson');
    const capped = { ...options, maxAncestorGenerations: 0, maxNodes: 2 };
    computeLayout(
      { startIndi: 'R' },
      { ...capped, maxDescendantGenerations: 0 },
    );
    expect(read).not.toHaveBeenCalled();
    const result = computeLayout({ startIndi: 'R' }, capped);
    expect(result.nodes).toHaveLength(2);
    expect(result.problems.map((p) => p.code)).toContain('NODE_LIMIT_REACHED');
    expect(check.mock.calls.filter(([id]) => id.startsWith('C'))).toEqual([
      ['C0'],
      ['C1'],
    ]);
  });
  it('does not materialize every marriage for a capped root', () => {
    const options = config({
      indis: [{ id: 'R' }],
      fams: Array.from({ length: 1000 }, (_, i) => ({
        id: `F${i}`,
        husb: 'R',
      })),
    });
    const read = vi.spyOn(options.graph, 'getFamilyPartners');
    const result = computeLayout(
      { startIndi: 'R' },
      { ...options, maxNodes: 1 },
    );
    expect(result.nodes).toHaveLength(1);
    expect(read.mock.calls.length).toBeLessThan(12);
  });
});
