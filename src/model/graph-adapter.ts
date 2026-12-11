import type { Problem } from '../core/index.js';
import type {
  FamilyRecord,
  ModelDataInput,
  ModelGraph,
  PersonRecord,
} from './types.js';

const EMPTY_STRINGS: readonly string[] = Object.freeze([]);
const EMPTY_PARTNERS: readonly [string | null, string | null] = Object.freeze([
  null,
  null,
]);

/** Whether the value is a `ModelGraph` and not plain `ModelData`. */
export function isModelGraph(
  value: ModelDataInput | ModelGraph,
): value is ModelGraph {
  return (
    Boolean(value) &&
    typeof value === 'object' &&
    typeof (value as ModelGraph).getPerson === 'function' &&
    typeof (value as ModelGraph).hasPerson === 'function'
  );
}

/** Returns the graph of a model: the model itself if it is a graph. */
export function toModelGraph(model: ModelDataInput | ModelGraph): ModelGraph {
  return isModelGraph(model) ? model : createModelGraph(model);
}

/**
 * Wraps plain `ModelData` (`{ indis, fams }`) into an O(1) `ModelGraph`
 * implementing `FamilyGraph` while reconciling asymmetric one-sided
 * `indi` <-> `fam` pointers without mutating caller records.
 *
 * What cannot be reconciled is reported in `problems`: of two records with
 * one id the last one is used, a link that is listed twice counts once, and
 * a person is not a spouse in a family whose two partner slots are taken by
 * other people (a partner that does not exist gives way to the person).
 */
export function createModelGraph(data: ModelDataInput): ModelGraph {
  if (
    !data ||
    typeof data !== 'object' ||
    !Array.isArray(data.indis) ||
    !Array.isArray(data.fams)
  ) {
    throw new TypeError(
      'createModelGraph() expects { indis, fams } model data.',
    );
  }
  // The graph hands the records out as they are; it does not write to them.
  const personMap = new Map<string, PersonRecord>();
  const familyMap = new Map<string, FamilyRecord>();
  const problems: Problem[] = [];

  for (const indi of data.indis as readonly PersonRecord[]) {
    if (!indi?.id) continue;
    if (personMap.has(indi.id)) {
      problems.push({
        code: 'DUPLICATE_ID',
        message: `Person "${indi.id}" has more than one record; the last one is used.`,
        entityId: indi.id,
      });
    }
    personMap.set(indi.id, indi);
  }
  for (const fam of data.fams as readonly FamilyRecord[]) {
    if (!fam?.id) continue;
    if (familyMap.has(fam.id)) {
      problems.push({
        code: 'DUPLICATE_ID',
        message: `Family "${fam.id}" has more than one record; the last one is used.`,
        entityId: fam.id,
      });
    }
    familyMap.set(fam.id, fam);
  }

  const parentFamilyByPerson = new Map<string, string | null>();
  const spouseFamiliesByPerson = new Map<string, string[]>();
  const partnersByFamily = new Map<string, [string | null, string | null]>();
  const childrenByFamily = new Map<string, string[]>();
  // Lazily populated Sets for lists with > 8 entries so worst-case lookup stays O(1).
  const LARGE_LIST_THRESHOLD = 8;
  const largeSpouseSets = new Map<string, Set<string>>();
  const largeChildSets = new Map<string, Set<string>>();

  const listHas = (
    ownerId: string,
    list: readonly string[],
    sets: Map<string, Set<string>>,
    value: string,
  ): boolean => {
    if (list.length <= LARGE_LIST_THRESHOLD) {
      return list.includes(value);
    }
    let set = sets.get(ownerId);
    if (!set) {
      set = new Set(list);
      sets.set(ownerId, set);
    }
    return set.has(value);
  };

  const listAdd = (
    ownerId: string,
    list: string[],
    sets: Map<string, Set<string>>,
    value: string,
  ): void => {
    list.push(value);
    const set = sets.get(ownerId);
    if (set) set.add(value);
  };

  /** Copies a list of links; a link that is listed twice counts once. */
  const uniqueLinks = (
    ids: readonly string[] | undefined,
    describe: () => string,
    ownerId: string,
    sets: Map<string, Set<string>>,
  ): string[] => {
    if (!ids || ids.length === 0) return [];
    const len = ids.length;
    if (len === 1) {
      const a = ids[0];
      return a ? [a] : [];
    }
    if (len === 2) {
      const a = ids[0];
      const b = ids[1];
      if (!a) return b ? [b] : [];
      if (!b) return [a];
      if (a === b) {
        problems.push({
          code: 'DUPLICATE_LINK',
          message: `${describe()} more than once.`,
          entityId: ownerId,
        });
        return [a];
      }
      return [a, b];
    }
    const out: string[] = [];
    let hasDuplicate = false;
    if (len <= LARGE_LIST_THRESHOLD) {
      for (let i = 0; i < len; i++) {
        const id = ids[i];
        if (!id) continue;
        if (out.includes(id)) {
          hasDuplicate = true;
        } else {
          out.push(id);
        }
      }
    } else {
      const seen = new Set<string>();
      for (let i = 0; i < len; i++) {
        const id = ids[i];
        if (!id) continue;
        if (seen.has(id)) {
          hasDuplicate = true;
        } else {
          seen.add(id);
          out.push(id);
        }
      }
      if (out.length > LARGE_LIST_THRESHOLD) {
        sets.set(ownerId, seen);
      }
    }
    if (hasDuplicate) {
      problems.push({
        code: 'DUPLICATE_LINK',
        message: `${describe()} more than once.`,
        entityId: ownerId,
      });
    }
    return out;
  };

  // Initialize from raw records
  for (const indi of personMap.values()) {
    parentFamilyByPerson.set(indi.id, indi.famc || null);
    spouseFamiliesByPerson.set(
      indi.id,
      uniqueLinks(
        indi.fams,
        () => `Person "${indi.id}" lists a family in fams`,
        indi.id,
        largeSpouseSets,
      ),
    );
  }
  for (const fam of familyMap.values()) {
    const husb = fam.husb || null;
    let wife = fam.wife || null;
    if (husb !== null && husb === wife) {
      wife = null;
      problems.push({
        code: 'DUPLICATE_LINK',
        message: `Family "${fam.id}" lists "${husb}" as both partners.`,
        entityId: fam.id,
      });
    }
    partnersByFamily.set(fam.id, [husb, wife]);
    childrenByFamily.set(
      fam.id,
      uniqueLinks(
        fam.children,
        () => `Family "${fam.id}" lists a child`,
        fam.id,
        largeChildSets,
      ),
    );
  }

  // Reconcile person -> family pointers
  for (const indi of personMap.values()) {
    if (indi.famc) {
      const famChildren = childrenByFamily.get(indi.famc);
      if (!famChildren) {
        problems.push({
          code: 'MISSING_FAMILY',
          message: `Person "${indi.id}" references missing famc "${indi.famc}".`,
          entityId: indi.famc,
        });
      } else if (!listHas(indi.famc, famChildren, largeChildSets, indi.id)) {
        listAdd(indi.famc, famChildren, largeChildSets, indi.id);
        problems.push({
          code: 'ASYMMETRIC_CHILD_LINK',
          message: `Person "${indi.id}" has famc "${indi.famc}", but family did not list them in children.`,
          entityId: indi.id,
        });
      }
    }

    const pFams = spouseFamiliesByPerson.get(indi.id)!;
    for (let i = 0; i < pFams.length; i++) {
      const famId = pFams[i]!;
      const partners = partnersByFamily.get(famId);
      if (!partners) {
        problems.push({
          code: 'MISSING_FAMILY',
          message: `Person "${indi.id}" references missing fams "${famId}".`,
          entityId: famId,
        });
        continue;
      }
      if (partners[0] !== indi.id && partners[1] !== indi.id) {
        // The person takes an empty slot (a woman the second one first),
        // or else the slot of somebody who does not exist, who is reported
        // and gives way.
        const firstSlot: 0 | 1 = indi.sex === 'F' ? 1 : 0;
        const secondSlot: 0 | 1 = firstSlot === 1 ? 0 : 1;
        let slot: 0 | 1 | undefined;
        if (partners[firstSlot] === null) {
          slot = firstSlot;
        } else if (partners[secondSlot] === null) {
          slot = secondSlot;
        } else if (!personMap.has(partners[firstSlot]!)) {
          slot = firstSlot;
        } else if (!personMap.has(partners[secondSlot]!)) {
          slot = secondSlot;
        }
        if (slot !== undefined) {
          const missing = partners[slot];
          if (missing !== null) {
            problems.push({
              code: 'MISSING_PERSON',
              message: `Family "${famId}" references missing partner "${missing}".`,
              entityId: missing,
            });
          }
          partners[slot] = indi.id;
        } else {
          // Both slots are taken by others: the person is not a spouse here.
          pFams.splice(i, 1);
          i--;
          largeSpouseSets.get(indi.id)?.delete(famId);
          problems.push({
            code: 'UNRESOLVED_SPOUSE_LINK',
            message: `Person "${indi.id}" has fams "${famId}", but the family already has two other partners; the link is ignored.`,
            entityId: indi.id,
          });
          continue;
        }
        problems.push({
          code: 'ASYMMETRIC_SPOUSE_LINK',
          message: `Person "${indi.id}" has fams "${famId}", but family did not list them as partner.`,
          entityId: indi.id,
        });
      }
    }
  }

  const reconcilePartner = (famId: string, partnerId: string | null): void => {
    if (!partnerId) return;
    const pFams = spouseFamiliesByPerson.get(partnerId);
    if (!pFams) {
      problems.push({
        code: 'MISSING_PERSON',
        message: `Family "${famId}" references missing partner "${partnerId}".`,
        entityId: partnerId,
      });
    } else if (!listHas(partnerId, pFams, largeSpouseSets, famId)) {
      listAdd(partnerId, pFams, largeSpouseSets, famId);
      problems.push({
        code: 'ASYMMETRIC_SPOUSE_LINK',
        message: `Family "${famId}" lists partner "${partnerId}", but person did not list "${famId}" in fams.`,
        entityId: famId,
      });
    }
  };

  // Reconcile family -> person pointers
  for (const fam of familyMap.values()) {
    const partners = partnersByFamily.get(fam.id)!;
    reconcilePartner(fam.id, partners[0]);
    reconcilePartner(fam.id, partners[1]);

    const famChildren = childrenByFamily.get(fam.id)!;
    for (let i = 0; i < famChildren.length; i++) {
      const childId = famChildren[i]!;
      if (!personMap.has(childId)) {
        problems.push({
          code: 'MISSING_PERSON',
          message: `Family "${fam.id}" references missing child "${childId}".`,
          entityId: childId,
        });
        continue;
      }
      const curFamc = parentFamilyByPerson.get(childId);
      if (!curFamc) {
        parentFamilyByPerson.set(childId, fam.id);
        problems.push({
          code: 'ASYMMETRIC_CHILD_LINK',
          message: `Family "${fam.id}" lists child "${childId}", but person had no famc.`,
          entityId: childId,
        });
      } else if (!familyMap.has(curFamc)) {
        // The family the person names does not exist; this one does.
        parentFamilyByPerson.set(childId, fam.id);
        problems.push({
          code: 'ASYMMETRIC_CHILD_LINK',
          message: `Family "${fam.id}" lists child "${childId}", whose famc "${curFamc}" does not exist.`,
          entityId: childId,
        });
      }
    }
  }

  return {
    problems,
    hasPerson(id: string): boolean {
      return personMap.has(id);
    },
    hasFamily(id: string): boolean {
      return familyMap.has(id);
    },
    getPerson(id: string): PersonRecord | undefined {
      return personMap.get(id);
    },
    getFamily(id: string): FamilyRecord | undefined {
      return familyMap.get(id);
    },
    getPersonParentFamily(personId: string): string | null {
      return parentFamilyByPerson.get(personId) ?? null;
    },
    getPersonSpouseFamilies(personId: string): readonly string[] {
      return spouseFamiliesByPerson.get(personId) ?? EMPTY_STRINGS;
    },
    getFamilyPartners(
      familyId: string,
    ): readonly [string | null, string | null] {
      return partnersByFamily.get(familyId) ?? EMPTY_PARTNERS;
    },
    getFamilyChildren(familyId: string): readonly string[] {
      return childrenByFamily.get(familyId) ?? EMPTY_STRINGS;
    },
  };
}
