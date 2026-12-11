import { isModelGraph, toModelGraph } from './graph-adapter.js';
import type {
  ModelData,
  ModelDataInput,
  ModelGraph,
  PersonRecord,
} from './types.js';

/** Path value meaning "no rated link on the way" (above QUAY 0..3). */
const UNLIMITED = 4;

/**
 * A confidence as a level 0..4, whatever number the data has (2.5, -1), or
 * undefined if it has none (`null` in data read from JSON).
 */
function toLevel(value: number | null | undefined): number | undefined {
  if (value == null || Number.isNaN(value)) return undefined;
  return Math.max(0, Math.min(UNLIMITED, Math.floor(value)));
}

/** Whether the person has a confidence that can lower anybody's certainty. */
function isRated(
  person: Pick<PersonRecord, 'confidence' | 'parentLinkConfidence'> | undefined,
): boolean {
  return (
    person !== undefined &&
    ((toLevel(person.confidence) ?? UNLIMITED) < UNLIMITED ||
      (toLevel(person.parentLinkConfidence) ?? UNLIMITED) < UNLIMITED)
  );
}

/**
 * Computes effective QUAY certainty (0..3) per person using widest-path
 * propagation from `startIndiId` over reconciled bidirectional `indi` <-> `fam`
 * links without mutating caller records.
 *
 * For `ModelData` the result has every rated person, also those the start
 * person is not related to (they keep their own confidence). For a
 * `ModelGraph`, which cannot list its people, it has the people reachable
 * from the start person.
 *
 * The search visits everybody the start person is related to. A caller that
 * asks for many start persons of one model (a chart that is refocused on
 * every click) can pass a set as `unrated` and keep it between the calls:
 * the function adds the people it finds to have no rated relative at all,
 * and answers at once for a `ModelGraph` when the start person is in the
 * set (for `ModelData` unrelated rated people are still returned). Use one
 * set per model, and a new one when the confidences change.
 */
export function computeConfidenceMap(
  input: ModelDataInput | ModelGraph,
  startIndiId: string,
  unrated?: Set<string>,
): Map<string, number> {
  if (isModelGraph(input)) {
    if (unrated?.has(startIndiId)) {
      return new Map();
    }
  } else {
    if (
      !input ||
      typeof input !== 'object' ||
      !Array.isArray(input.indis) ||
      !Array.isArray(input.fams)
    ) {
      throw new TypeError(
        'computeConfidenceMap() expects a ModelGraph or { indis, fams } model data.',
      );
    }
    if (!input.indis.some((indi) => Boolean(indi?.id) && isRated(indi))) {
      // Nobody is rated, so everybody is certain: no graph is needed.
      if (unrated) {
        for (const indi of input.indis) {
          if (indi?.id) unrated.add(indi.id);
        }
      }
      return new Map();
    }
  }
  const graph = toModelGraph(input);

  const personIds: string[] = [];
  const personIndex = new Map<string, number>();
  const familyIds: string[] = [];
  const familyNumbers = new Map<string, number>();

  const getOrAddFamily = (familyId: string): number => {
    let family = familyNumbers.get(familyId);
    if (family === undefined) {
      family = familyIds.length;
      familyNumbers.set(familyId, family);
      familyIds.push(familyId);
    }
    return family;
  };

  if (!isModelGraph(input)) {
    for (let i = 0; i < input.indis.length; i++) {
      const id = input.indis[i]?.id;
      if (id && !personIndex.has(id)) {
        personIndex.set(id, personIds.length);
        personIds.push(id);
      }
    }
    for (let i = 0; i < input.fams.length; i++) {
      const id = input.fams[i]?.id;
      if (id && !familyNumbers.has(id) && graph.hasFamily(id)) {
        getOrAddFamily(id);
      }
    }
  } else {
    // Seed from startIndiId + traverse reconciled graph components
    const queue: string[] = [];
    let anyRated = false;
    if (graph.hasPerson(startIndiId)) {
      personIndex.set(startIndiId, 0);
      personIds.push(startIndiId);
      queue.push(startIndiId);
      anyRated = isRated(graph.getPerson(startIndiId));
    }
    /** Adds a person that has not been seen yet. */
    const visitPerson = (p: string | null): void => {
      if (p && !personIndex.has(p) && graph.hasPerson(p)) {
        personIndex.set(p, personIds.length);
        personIds.push(p);
        queue.push(p);
        if (!anyRated) {
          anyRated = isRated(graph.getPerson(p));
        }
      }
    };
    /** Adds the members of a family that have not been seen yet. */
    const visitFamily = (familyId: string | null): void => {
      if (
        !familyId ||
        familyNumbers.has(familyId) ||
        !graph.hasFamily(familyId)
      ) {
        return;
      }
      getOrAddFamily(familyId);
      const partners = graph.getFamilyPartners(familyId);
      visitPerson(partners[0]);
      visitPerson(partners[1]);
      const children = graph.getFamilyChildren(familyId);
      for (let i = 0; i < children.length; i++) {
        visitPerson(children[i]!);
      }
    };
    while (queue.length > 0) {
      const pid = queue.pop()!;
      visitFamily(graph.getPersonParentFamily(pid));
      const spouseFams = graph.getPersonSpouseFamilies(pid);
      for (let i = 0; i < spouseFams.length; i++) {
        visitFamily(spouseFams[i]!);
      }
    }
    if (!anyRated) {
      // Nobody the start person is related to is rated: everybody is
      // certain, also from the point of view of any of them.
      if (unrated) {
        for (let i = 0; i < personIds.length; i++) unrated.add(personIds[i]!);
      }
      return new Map();
    }
  }

  // The search works on numbers: person n is the n-th id of `personIds`,
  // families are numbered in `familyNumbers`. Links come from both sides so
  // that adopted / multi-family children (listed in `getFamilyChildren` of
  // a second family while `getPersonParentFamily` points at the first) and
  // one-sided links of custom graphs carry confidence too.
  const personCount = personIds.length;
  const linkPerson: number[] = [];
  const linkFamily: number[] = [];
  const linkWeight: number[] = [];
  /** The links of every person. */
  const personLinks: number[][] = new Array(personCount);
  for (let n = 0; n < personCount; n++) {
    personLinks[n] = [];
  }
  /** The links of every family. */
  const familyLinks: number[][] = new Array(familyIds.length);
  for (let f = 0; f < familyIds.length; f++) {
    familyLinks[f] = [];
  }
  const addLink = (person: number, family: number, weight: number): void => {
    const idx = linkPerson.length;
    personLinks[person]!.push(idx);
    let fl = familyLinks[family];
    if (!fl) {
      fl = [];
      familyLinks[family] = fl;
    }
    fl.push(idx);
    linkPerson.push(person);
    linkFamily.push(family);
    linkWeight.push(weight);
  };
  const ownConfidence = new Int8Array(personCount);
  const parentConfidence = new Int8Array(personCount);
  let startPerson = -1;
  for (let n = 0; n < personCount; n++) {
    const pid = personIds[n]!;
    if (pid === startIndiId) startPerson = n;
    const person = graph.getPerson(pid);
    const own = toLevel(person?.confidence) ?? UNLIMITED;
    const pWeight = toLevel(person?.parentLinkConfidence) ?? own;
    ownConfidence[n] = own;
    parentConfidence[n] = pWeight;

    const famc = graph.getPersonParentFamily(pid);
    if (famc) {
      let famIdx = familyNumbers.get(famc);
      if (famIdx === undefined && graph.hasFamily(famc)) {
        famIdx = getOrAddFamily(famc);
      }
      if (famIdx !== undefined) {
        addLink(n, famIdx, pWeight);
      }
    }
    const spouseFams = graph.getPersonSpouseFamilies(pid);
    for (let i = 0; i < spouseFams.length; i++) {
      const famsId = spouseFams[i]!;
      let famIdx = familyNumbers.get(famsId);
      if (famIdx === undefined && graph.hasFamily(famsId)) {
        famIdx = getOrAddFamily(famsId);
      }
      if (famIdx !== undefined) {
        addLink(n, famIdx, UNLIMITED);
      }
    }
  }
  for (let famIdx = 0; famIdx < familyIds.length; famIdx++) {
    const fid = familyIds[famIdx]!;
    const partners = graph.getFamilyPartners(fid);
    for (let p = 0; p < 2; p++) {
      const partnerId = partners[p];
      if (!partnerId) continue;
      const pIdx = personIndex.get(partnerId);
      if (
        pIdx !== undefined &&
        !graph.getPersonSpouseFamilies(partnerId).includes(fid)
      ) {
        addLink(pIdx, famIdx, UNLIMITED);
      }
    }
    const children = graph.getFamilyChildren(fid);
    const childLen = children.length;
    if (childLen === 0) continue;
    let seenChildren: Set<string> | undefined;
    for (let i = 0; i < childLen; i++) {
      const childId = children[i]!;
      if (childLen > 1) {
        if (childLen <= 8) {
          let dup = false;
          for (let j = 0; j < i; j++) {
            if (children[j] === childId) {
              dup = true;
              break;
            }
          }
          if (dup) continue;
        } else {
          if (!seenChildren) seenChildren = new Set<string>();
          if (seenChildren.has(childId)) continue;
          seenChildren.add(childId);
        }
      }
      const cIdx = personIndex.get(childId);
      if (cIdx !== undefined && graph.getPersonParentFamily(childId) !== fid) {
        addLink(cIdx, famIdx, parentConfidence[cIdx]!);
      }
    }
  }

  // Bucketed widest-path search (levels 4 down to 0). -1 stands for "not
  // reached"; a bucket holds people as n and families as -n - 1.
  const bestPerson = new Int8Array(personCount).fill(-1);
  const bestFamily = new Int8Array(familyLinks.length).fill(-1);
  const buckets: number[][] = [[], [], [], [], []];
  if (startPerson !== -1) {
    bestPerson[startPerson] = UNLIMITED;
    buckets[UNLIMITED]!.push(startPerson);
  }

  for (let level = UNLIMITED; level >= 0; level--) {
    const bucket = buckets[level]!;
    while (bucket.length > 0) {
      const node = bucket.pop()!;
      if (node >= 0) {
        if (bestPerson[node] !== level) continue;
        const pLinks = personLinks[node]!;
        for (let i = 0; i < pLinks.length; i++) {
          const link = pLinks[i]!;
          const family = linkFamily[link]!;
          const w = linkWeight[link]!;
          const val = level < w ? level : w;
          if (val > bestFamily[family]!) {
            bestFamily[family] = val;
            buckets[val]!.push(-family - 1);
          }
        }
      } else {
        const family = -node - 1;
        if (bestFamily[family] !== level) continue;
        const fLinks = familyLinks[family]!;
        for (let i = 0; i < fLinks.length; i++) {
          const link = fLinks[i]!;
          const person = linkPerson[link]!;
          const w = linkWeight[link]!;
          const val = level < w ? level : w;
          if (val > bestPerson[person]!) {
            bestPerson[person] = val;
            buckets[val]!.push(person);
          }
        }
      }
    }
  }

  const result = new Map<string, number>();
  for (let n = 0; n < personCount; n++) {
    const own = ownConfidence[n]!;
    const pathVal = bestPerson[n]!;
    const effective = pathVal !== -1 && pathVal < own ? pathVal : own;
    if (effective < UNLIMITED) {
      result.set(personIds[n]!, effective);
    }
  }
  return result;
}

/**
 * Returns a non-mutated copy of `ModelData` with each reachable person's
 * `confidence` updated to `min(ownConfidence, widestPathConfidence)` while
 * keeping `parentLinkConfidence` unchanged.
 */
export function propagateConfidence(
  data: ModelData,
  startIndiId: string,
): ModelData {
  const confMap = computeConfidenceMap(data, startIndiId);
  return {
    ...data,
    indis: data.indis.map((indi) => {
      if (!indi?.id) return indi;
      const effective = confMap.get(indi.id);
      if (effective === indi.confidence) {
        return indi;
      }
      const copy = { ...indi };
      if (effective === undefined) {
        delete copy.confidence;
      } else {
        copy.confidence = effective;
      }
      return copy;
    }),
  };
}
