import { describe, expect, it } from 'vitest';
import { buildRelativesStage1 } from '../../src/core/relatives-layout.js';
import { createModelGraph } from '../../src/model/index.js';

// The parents of the start person are first cousins: both descend from F4.
const graph = createModelGraph({
  indis: [
    { id: 'I1', famc: 'F1' },
    { id: 'I10', famc: 'F1' },
    { id: 'I2', famc: 'F2', fams: ['F1'] },
    { id: 'I3', famc: 'F3', fams: ['F1'] },
    { id: 'I4', famc: 'F4', fams: ['F2'] },
    { id: 'I5', fams: ['F2'] },
    { id: 'I6', fams: ['F3'] },
    { id: 'I7', famc: 'F4', fams: ['F3'] },
    { id: 'I8', fams: ['F4'] },
    { id: 'I9', fams: ['F4'] },
  ],
  fams: [
    { id: 'F1', husb: 'I2', wife: 'I3', children: ['I1', 'I10'] },
    { id: 'F2', husb: 'I4', wife: 'I5', children: ['I2'] },
    { id: 'F3', husb: 'I6', wife: 'I7', children: ['I3'] },
    { id: 'F4', husb: 'I8', wife: 'I9', children: ['I4', 'I7'] },
  ],
});

function counts(repeatedFamilies?: 'expand' | 'once', startIndi = 'I1') {
  const stage = buildRelativesStage1(
    { startIndi },
    { graph, problems: [], repeatedFamilies },
  );
  const result: Record<string, number> = {};
  for (const n of stage.orderedNodes) {
    for (const id of [n.indiId, n.spouseId]) {
      if (id) result[id] = (result[id] ?? 0) + 1;
    }
  }
  return result;
}

describe('repeatedFamilies', () => {
  it('draws the line of the start person again and again by default', () => {
    expect(counts()['I1']).toBe(3);
  });

  it('draws the descendants of a repeated family once, and drops nobody', () => {
    const once = counts('once');
    expect(once['I1']).toBe(1);
    expect(once['I10']).toBe(1);
    expect(once['I8']).toBe(2);
    expect(Object.keys(once).sort()).toEqual(Object.keys(counts()).sort());
  });

  it('draws them once also when the cousins are below the start person', () => {
    const once = counts('once', 'I8');
    expect(once['I1']).toBe(1);
    expect(once['I10']).toBe(1);
    expect(once['I2']).toBe(2);
    expect(once['I3']).toBe(2);
  });
});
