import type {
  DateOrRange,
  DateRange,
  DateValue,
  EventRecord,
  FamilyRecord,
  MediaRecord,
  ModelData,
  PersonRecord,
} from '../model/index.js';

/** Structural GEDCOM entry node compatible with `parse-gedcom` ASTs. */
export interface GedcomEntry {
  level: number;
  pointer: string;
  tag: string;
  data: string;
  tree: GedcomEntry[];
}

const FIRST_LINE_RE = /^\s*0 (?:@[^@]+@ )?[A-Za-z_][A-Za-z0-9_]*(?:\s|$)/;
// Line pattern fallback for non-standard GEDCOM lines and error classification.
const LINE_RE =
  /(?<![0-9])0*([1-9][0-9]*|0) (@[^@]+@ |)([A-Za-z0-9_]+)( [^\n\r]*|)/;
const PTR_REF_RE = /^@([^@#][^@]*)@$/;

function findTag(
  tree: readonly GedcomEntry[] | undefined,
  tag: string,
): GedcomEntry | undefined {
  if (!tree || tree.length === 0) return undefined;
  for (let i = 0; i < tree.length; i++) {
    if (tree[i]!.tag === tag) return tree[i]!;
  }
  return undefined;
}

function isGedcom7Version(raw: string | undefined): boolean {
  if (!raw) return false;
  const major = parseInt(raw.trim(), 10);
  return !Number.isNaN(major) && major >= 7;
}

/**
 * Returns true if the GEDCOM version declared in `HEAD -> GEDC -> VERS` is 7.0
 * or newer. Accepts either the `HEAD` entry or the top-level `GedcomEntry[]`
 * array. Defaults to `false` (GEDCOM 5.5.1 rules) when version metadata is
 * absent.
 */
export function isGedcom7(
  headOrEntries: GedcomEntry | readonly GedcomEntry[] | undefined,
): boolean {
  if (!headOrEntries) return false;
  const head = Array.isArray(headOrEntries)
    ? findTag(headOrEntries, 'HEAD')
    : (headOrEntries as GedcomEntry);
  if (!head || head.tag !== 'HEAD') return false;
  const gedc = findTag(head.tree, 'GEDC');
  const vers = findTag(gedc?.tree, 'VERS');
  return isGedcom7Version(vers?.data);
}

/**
 * Decodes GEDCOM `@` escape sequences in a single line's value.
 *
 * - GEDCOM 5.5.1 and earlier (`gedcom7 = false`): every literal `@` is
 *   escaped as `@@`.
 * - GEDCOM 7.0+ (`gedcom7 = true`): only a leading `@` at the start of a
 *   line value is escaped as `@@`; mid-line `@` and `@@` are literal.
 */
export function unescapeGedcomText(text: string, gedcom7 = false): string {
  if (gedcom7) {
    return text.length >= 2 &&
      text.charCodeAt(0) === 64 &&
      text.charCodeAt(1) === 64
      ? text.slice(1)
      : text;
  }
  return text.indexOf('@@') === -1 ? text : text.replace(/@@/g, '@');
}

/**
 * The text of a line together with any `CONC` / `CONT` continuations under it.
 */
function rawText(entry: GedcomEntry | undefined, gedcom7 = false): string {
  if (!entry) return '';
  let text = unescapeGedcomText(entry.data ?? '', gedcom7);
  const tree = entry.tree;
  if (!tree || tree.length === 0) return text;
  for (let i = 0; i < tree.length; i++) {
    const child = tree[i]!;
    if (child.tag === 'CONC') {
      text += unescapeGedcomText(child.data ?? '', gedcom7);
    } else if (child.tag === 'CONT') {
      text += `\n${unescapeGedcomText(child.data ?? '', gedcom7)}`;
    }
  }
  return text;
}

/**
 * The value of a line without the white space around it. For every value but
 * free text (notes), where a space at the end of a line counts.
 */
function valueOf(entry: GedcomEntry | undefined, gedcom7 = false): string {
  return rawText(entry, gedcom7).trim();
}

function pointerToId(rawPointer: string | undefined): string {
  if (!rawPointer) return '';
  const pointer = rawPointer.trim();
  const len = pointer.length;
  if (
    len >= 2 &&
    pointer.charCodeAt(0) === 64 &&
    pointer.charCodeAt(len - 1) === 64
  ) {
    return len > 2 ? pointer.slice(1, -1) : '';
  }
  return pointer;
}

/** Returns the ids without repetitions, in their order. */
function unique(ids: string[]): string[] {
  const len = ids.length;
  if (len <= 1) return ids;
  if (len === 2) {
    return ids[0] === ids[1] ? [ids[0]!] : ids;
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (let i = 0; i < len; i++) {
    const id = ids[i]!;
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

/** A count such as NCHI: a whole number, or nothing. */
function parseCount(entry: GedcomEntry | undefined): number | undefined {
  if (!entry) return undefined;
  const value = valueOf(entry);
  if (value.length === 0) return undefined;
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    if (c < 48 || c > 57) return undefined;
  }
  return Number(value);
}

function extractName(name: string | undefined): {
  firstName?: string;
  lastName?: string;
} {
  if (!name) return {};
  const slash1 = name.indexOf('/');
  if (slash1 === -1) {
    const first = name.trim();
    return first ? { firstName: first } : {};
  }
  const first = name.slice(0, slash1).trim();
  const slash2 = name.indexOf('/', slash1 + 1);
  const last = (
    slash2 === -1 ? name.slice(slash1 + 1) : name.slice(slash1 + 1, slash2)
  ).trim();
  if (first && last) return { firstName: first, lastName: last };
  if (first) return { firstName: first };
  if (last) return { lastName: last };
  return {};
}

const MONTHS = new Map<string, number>([
  ['jan', 1],
  ['feb', 2],
  ['mar', 3],
  ['apr', 4],
  ['may', 5],
  ['jun', 6],
  ['jul', 7],
  ['aug', 8],
  ['sep', 9],
  ['oct', 10],
  ['nov', 11],
  ['dec', 12],
]);

function hasWrappingParens(text: string): boolean {
  if (
    text.length < 2 ||
    text.charCodeAt(0) !== 40 ||
    text.charCodeAt(text.length - 1) !== 41
  ) {
    return false;
  }
  let depth = 0;
  for (let i = 0; i < text.length - 1; i++) {
    const ch = text.charCodeAt(i);
    if (ch === 40) {
      depth++;
    } else if (ch === 41) {
      depth--;
      if (depth === 0) return false;
    }
  }
  return depth === 1;
}

function parseSmallUnsignedInt(s: string, maxDigits: number): number {
  const len = s.length;
  if (len === 0 || len > maxDigits) return -1;
  let val = 0;
  for (let i = 0; i < len; i++) {
    const d = s.charCodeAt(i) - 48;
    if (d < 0 || d > 9) return -1;
    val = val * 10 + d;
  }
  return val;
}

function parseSingleDateTokens(
  rawParts: string[],
  startIdx: number,
  endIdx: number,
): DateValue | undefined {
  let parts = rawParts;
  let start = startIdx;
  let end = endIdx;
  if (start >= end) {
    return undefined;
  }

  // Strip surrounding parentheses only when one pair wraps the whole phrase
  const firstToken = parts[start]!;
  const lastToken = parts[end - 1]!;
  if (
    firstToken.charCodeAt(0) === 40 &&
    lastToken.charCodeAt(lastToken.length - 1) === 41
  ) {
    const joined =
      start === 0 && end === parts.length
        ? parts.join(' ')
        : parts.slice(start, end).join(' ');
    if (hasWrappingParens(joined)) {
      const inner = joined.slice(1, -1).trim();
      if (!inner) return undefined;
      parts = inner.split(/\s+/);
      start = 0;
      end = parts.length;
    }
  }

  const origStart = start;
  const origEnd = end;
  const result: DateValue = {};

  const firstLower = parts[start]!.toLowerCase();
  if (firstLower === 'cal' || firstLower === 'abt' || firstLower === 'est') {
    result.qualifier = firstLower;
    start++;
  }

  if (start < end) {
    const year = parseSmallUnsignedInt(parts[end - 1]!, 4);
    if (year !== -1) {
      result.year = year;
      end--;
    }
  }

  if (start < end) {
    const lastLower = parts[end - 1]!.toLowerCase();
    const monthNum = MONTHS.get(lastLower);
    if (monthNum !== undefined) {
      result.month = monthNum;
      end--;
    }
  }

  if (result.month !== undefined && start < end) {
    const day = parseSmallUnsignedInt(parts[start]!, 2);
    // "32 JAN" is no date: it stays text.
    if (day >= 1 && day <= 31) {
      result.day = day;
      start++;
    }
  }

  if (
    start < end ||
    (result.year === undefined &&
      result.month === undefined &&
      result.day === undefined)
  ) {
    const fullText =
      origStart === 0 && origEnd === parts.length
        ? parts.join(' ')
        : parts.slice(origStart, origEnd).join(' ');
    return { text: fullText };
  }
  return result;
}

function hasDatePart(date: DateValue | undefined): date is DateValue {
  return (
    date !== undefined &&
    (date.year !== undefined ||
      date.month !== undefined ||
      date.day !== undefined)
  );
}

/**
 * Fast ASCII tag matcher that avoids allocating a sliced string for the most
 * common GEDCOM tags (returning the interned literal instead).
 */
function matchCommonTag(text: string, start: number, end: number): string {
  const len = end - start;
  if (len === 4) {
    const c0 = text.charCodeAt(start);
    const c1 = text.charCodeAt(start + 1);
    const c2 = text.charCodeAt(start + 2);
    const c3 = text.charCodeAt(start + 3);
    switch (c0) {
      case 66: // B
        if (c1 === 73 && c2 === 82 && c3 === 84) return 'BIRT';
        if (c1 === 65 && c2 === 80 && c3 === 77) return 'BAPM';
        break;
      case 67: // C
        if (c1 === 72) {
          if (c2 === 73 && c3 === 76) return 'CHIL';
          if (c2 === 65 && c3 === 78) return 'CHAN';
        } else if (c1 === 79 && c2 === 78) {
          if (c3 === 67) return 'CONC';
          if (c3 === 84) return 'CONT';
        }
        break;
      case 68: // D
        if (c1 === 65 && c2 === 84 && c3 === 69) return 'DATE';
        if (c1 === 69 && c2 === 65 && c3 === 84) return 'DEAT';
        break;
      case 69: // E
        if (c1 === 86 && c2 === 69 && c3 === 78) return 'EVEN';
        break;
      case 70: // F
        if (c1 === 65 && c2 === 77) {
          if (c3 === 67) return 'FAMC';
          if (c3 === 83) return 'FAMS';
        } else if (c1 === 73 && c2 === 76 && c3 === 69) {
          return 'FILE';
        }
        break;
      case 72: // H
        if (c1 === 85 && c2 === 83 && c3 === 66) return 'HUSB';
        if (c1 === 69 && c2 === 65 && c3 === 68) return 'HEAD';
        break;
      case 73: // I
        if (c1 === 78 && c2 === 68 && c3 === 73) return 'INDI';
        break;
      case 77: // M
        if (c1 === 65 && c2 === 82 && c3 === 82) return 'MARR';
        break;
      case 78: // N
        if (c1 === 65 && c2 === 77 && c3 === 69) return 'NAME';
        if (c1 === 79 && c2 === 84 && c3 === 69) return 'NOTE';
        if (c1 === 67 && c2 === 72 && c3 === 73) return 'NCHI';
        break;
      case 79: // O
        if (c1 === 66 && c2 === 74 && c3 === 69) return 'OBJE';
        if (c1 === 67 && c2 === 67 && c3 === 85) return 'OCCU';
        break;
      case 80: // P
        if (c1 === 76 && c2 === 65 && c3 === 67) return 'PLAC';
        break;
      case 81: // Q
        if (c1 === 85 && c2 === 65 && c3 === 89) return 'QUAY';
        break;
      case 83: // S
        if (c1 === 79 && c2 === 85 && c3 === 82) return 'SOUR';
        break;
      case 84: // T
        if (c1 === 73 && c2 === 84 && c3 === 76) return 'TITL';
        if (c1 === 89 && c2 === 80 && c3 === 69) return 'TYPE';
        if (c1 === 82 && c2 === 76 && c3 === 82) return 'TRLR';
        break;
      case 87: // W
        if (c1 === 73 && c2 === 70 && c3 === 69) return 'WIFE';
        break;
    }
  } else if (len === 3) {
    const c0 = text.charCodeAt(start);
    const c1 = text.charCodeAt(start + 1);
    const c2 = text.charCodeAt(start + 2);
    if (c0 === 83 && c1 === 69 && c2 === 88) return 'SEX';
    if (c0 === 70 && c1 === 65 && c2 === 77) return 'FAM';
    if (c0 === 67 && c1 === 72 && c2 === 82) return 'CHR';
    if (c0 === 78 && c1 === 77 && c2 === 82) return 'NMR';
  }
  return text.slice(start, end);
}

function parseMonth3(s: string, start: number, end: number): number {
  if (end - start !== 3) return 0;
  // Lowercase ASCII via `| 32`
  const c0 = s.charCodeAt(start) | 32;
  const c1 = s.charCodeAt(start + 1) | 32;
  const c2 = s.charCodeAt(start + 2) | 32;
  switch (c0) {
    case 106: // j
      if (c1 === 97 && c2 === 110) return 1; // jan
      if (c1 === 117 && c2 === 110) return 6; // jun
      if (c1 === 117 && c2 === 108) return 7; // jul
      return 0;
    case 102: // f
      return c1 === 101 && c2 === 98 ? 2 : 0; // feb
    case 109: // m
      if (c1 === 97 && c2 === 114) return 3; // mar
      if (c1 === 97 && c2 === 121) return 5; // may
      return 0;
    case 97: // a
      if (c1 === 112 && c2 === 114) return 4; // apr
      if (c1 === 117 && c2 === 103) return 8; // aug
      return 0;
    case 115: // s
      return c1 === 101 && c2 === 112 ? 9 : 0; // sep
    case 111: // o
      return c1 === 99 && c2 === 116 ? 10 : 0; // oct
    case 110: // n
      return c1 === 111 && c2 === 118 ? 11 : 0; // nov
    case 100: // d
      return c1 === 101 && c2 === 99 ? 12 : 0; // dec
    default:
      return 0;
  }
}

function parseSmallUnsignedIntSlice(
  s: string,
  start: number,
  end: number,
  maxDigits: number,
): number {
  const len = end - start;
  if (len <= 0 || len > maxDigits) return -1;
  let val = 0;
  for (let i = start; i < end; i++) {
    const d = s.charCodeAt(i) - 48;
    if (d < 0 || d > 9) return -1;
    val = val * 10 + d;
  }
  return val;
}

function isAsciiWhitespace(code: number): boolean {
  return code === 32 || (code >= 9 && code <= 13);
}

/**
 * Parses a GEDCOM date or date range string into a `DateOrRange` record.
 */
export function parseGedcomDate(gedcomDate: string): DateOrRange | undefined {
  // Fast path for the 90%+ common case: plain ASCII dates without @calendar@ or parens
  // (e.g. "9 JUN 2019", "JUN 2019", "2019", "ABT 1850").
  if (gedcomDate.indexOf('@') === -1 && gedcomDate.indexOf('(') === -1) {
    const len = gedcomDate.length;
    let i = 0;
    while (i < len && isAsciiWhitespace(gedcomDate.charCodeAt(i))) i++;
    if (i >= len) return undefined;
    const t0Start = i;
    while (i < len && !isAsciiWhitespace(gedcomDate.charCodeAt(i))) i++;
    const t0End = i;
    while (i < len && isAsciiWhitespace(gedcomDate.charCodeAt(i))) i++;

    const c0 = gedcomDate.charCodeAt(t0Start);
    // Single token: e.g. "1850"
    if (i >= len) {
      const year = parseSmallUnsignedIntSlice(gedcomDate, t0Start, t0End, 4);
      if (year !== -1) return { date: { year } };
      const month = parseMonth3(gedcomDate, t0Start, t0End);
      if (month !== 0) return { date: { month } };
    } else if (c0 >= 48 && c0 <= 57) {
      // Two or three tokens starting with a digit (e.g. "9 JUN 2019", "9 JUN")
      const t1Start = i;
      while (i < len && !isAsciiWhitespace(gedcomDate.charCodeAt(i))) i++;
      const t1End = i;
      while (i < len && isAsciiWhitespace(gedcomDate.charCodeAt(i))) i++;
      if (i >= len) {
        // 2 tokens: "9 JUN"
        const month = parseMonth3(gedcomDate, t1Start, t1End);
        if (month !== 0) {
          const day = parseSmallUnsignedIntSlice(gedcomDate, t0Start, t0End, 2);
          if (day >= 1 && day <= 31) {
            return { date: { month, day } };
          }
        }
      } else {
        const t2Start = i;
        while (i < len && !isAsciiWhitespace(gedcomDate.charCodeAt(i))) i++;
        const t2End = i;
        while (i < len && isAsciiWhitespace(gedcomDate.charCodeAt(i))) i++;
        if (i >= len) {
          // 3 tokens: "9 JUN 2019"
          const year = parseSmallUnsignedIntSlice(
            gedcomDate,
            t2Start,
            t2End,
            4,
          );
          const month = parseMonth3(gedcomDate, t1Start, t1End);
          const day = parseSmallUnsignedIntSlice(gedcomDate, t0Start, t0End, 2);
          if (year !== -1 && month !== 0 && day >= 1 && day <= 31) {
            return { date: { year, month, day } };
          }
        }
      }
    } else if (t0End - t0Start === 3) {
      // 3-letter first token: month ("JUN 2019") or qualifier ("ABT 1850")
      const t1Start = i;
      while (i < len && !isAsciiWhitespace(gedcomDate.charCodeAt(i))) i++;
      const t1End = i;
      while (i < len && isAsciiWhitespace(gedcomDate.charCodeAt(i))) i++;
      if (i >= len) {
        const month = parseMonth3(gedcomDate, t0Start, t0End);
        if (month !== 0) {
          const year = parseSmallUnsignedIntSlice(
            gedcomDate,
            t1Start,
            t1End,
            4,
          );
          if (year !== -1) return { date: { year, month } };
        }
        const q0 = c0 | 32;
        const q1 = gedcomDate.charCodeAt(t0Start + 1) | 32;
        const q2 = gedcomDate.charCodeAt(t0Start + 2) | 32;
        const qual =
          q0 === 97 && q1 === 98 && q2 === 116
            ? 'abt'
            : q0 === 99 && q1 === 97 && q2 === 108
              ? 'cal'
              : q0 === 101 && q1 === 115 && q2 === 116
                ? 'est'
                : '';
        if (qual) {
          const year = parseSmallUnsignedIntSlice(
            gedcomDate,
            t1Start,
            t1End,
            4,
          );
          if (year !== -1) return { date: { qualifier: qual, year } };
        }
      }
    }
  }

  const cleaned = (
    gedcomDate.indexOf('@') !== -1
      ? gedcomDate.replace(/@#?[^@]*@/g, '')
      : gedcomDate
  ).trim();
  if (!cleaned) return undefined;

  // Split on whitespace without allocating a second filtered array (cleaned is trimmed)
  const parts = cleaned.split(/\s+/);
  const len = parts.length;
  if (len === 0) return undefined;

  const first = parts[0]!;
  const c0 = first.charCodeAt(0);
  // Range keywords only start with B/b or A/a (BET/BETWEEN/BEF/BEFORE/AFT/AFTER)
  if (c0 === 66 || c0 === 98 || c0 === 65 || c0 === 97) {
    const firstLower = first.toLowerCase();
    if (
      firstLower === 'bet' ||
      firstLower === 'bet.' ||
      firstLower === 'between'
    ) {
      let andIdx = -1;
      for (let i = 1; i < len; i++) {
        if (parts[i]!.toLowerCase() === 'and') {
          andIdx = i;
          break;
        }
      }
      if (andIdx === -1) {
        // Malformed BET without AND: treat remaining tokens safely without slicing -1
        const fallback = parseSingleDateTokens(parts, 1, len);
        return hasDatePart(fallback)
          ? { dateRange: { from: fallback } }
          : { date: { text: parts.join(' ') } };
      }
      const from = parseSingleDateTokens(parts, 1, andIdx);
      const to = parseSingleDateTokens(parts, andIdx + 1, len);
      if (!hasDatePart(from) && !hasDatePart(to)) {
        return { date: { text: parts.join(' ') } };
      }
      const dateRange: DateRange = {};
      if (from) dateRange.from = from;
      if (to) dateRange.to = to;
      return { dateRange };
    }

    if (
      firstLower === 'bef' ||
      firstLower === 'bef.' ||
      firstLower === 'before' ||
      firstLower === 'aft' ||
      firstLower === 'aft.' ||
      firstLower === 'after'
    ) {
      const date = parseSingleDateTokens(parts, 1, len);
      if (!hasDatePart(date)) return { date: { text: parts.join(' ') } };
      return firstLower.charCodeAt(0) === 98
        ? { dateRange: { to: date } }
        : { dateRange: { from: date } };
    }
  }

  const date = parseSingleDateTokens(parts, 0, len);
  return date ? { date } : undefined;
}

/** What records refer to by id: media objects and shared notes. */
interface SharedRecords {
  objects: ReadonlyMap<string, GedcomEntry>;
  notes: ReadonlyMap<string, GedcomEntry>;
  gedcom7: boolean;
}

function appendNoteEntry(
  noteTag: GedcomEntry,
  shared: SharedRecords,
  lines: string[],
): void {
  const trimmed = (noteTag.data ?? '').trim();
  let note: GedcomEntry | undefined = noteTag;
  if (
    trimmed.length > 2 &&
    trimmed.charCodeAt(0) === 64 &&
    trimmed.charCodeAt(trimmed.length - 1) === 64
  ) {
    const reference = PTR_REF_RE.exec(trimmed);
    if (reference) {
      note = shared.notes.get(reference[1]!);
    }
  }
  if (!note) return;
  const gedcom7 = shared.gedcom7;
  lines.push(unescapeGedcomText(note.data ?? '', gedcom7));
  const tree = note.tree;
  if (!tree || tree.length === 0) return;
  for (let i = 0; i < tree.length; i++) {
    const entry = tree[i]!;
    if (entry.tag === 'CONC') {
      lines[lines.length - 1] += unescapeGedcomText(entry.data ?? '', gedcom7);
    } else if (entry.tag === 'CONT') {
      // An empty CONT is an empty line.
      lines.push(unescapeGedcomText(entry.data ?? '', gedcom7));
    }
  }
}

function finalizeNotes(lines: string[]): string[] | undefined {
  for (let i = 0; i < lines.length; i++) {
    if (lines[i]!.trim() !== '') return lines;
  }
  return undefined;
}

function bestQuayFromSour(
  sour: GedcomEntry,
  best: number | undefined,
): number | undefined {
  const quay = findTag(sour.tree, 'QUAY');
  if (!quay) return best;
  const raw = valueOf(quay);
  if (raw.length === 1) {
    const val = raw.charCodeAt(0) - 48;
    if (val >= 0 && val <= 3 && (best === undefined || val > best)) {
      return val;
    }
  }
  return best;
}

function bestQuayFromEntry(
  entry: GedcomEntry | undefined,
  best: number | undefined,
): number | undefined {
  const tree = entry?.tree;
  if (!tree || tree.length === 0) return best;
  for (let i = 0; i < tree.length; i++) {
    const child = tree[i]!;
    if (child.tag === 'SOUR') {
      best = bestQuayFromSour(child, best);
    }
  }
  return best;
}

/**
 * Returns the highest QUAY value (0..3) among direct SOUR citations under the
 * given entries, or `undefined` if none carry a valid QUAY value.
 */
export function bestCitationQuality(
  entries: ReadonlyArray<GedcomEntry | undefined>,
): number | undefined {
  let best: number | undefined;
  for (let i = 0; i < entries.length; i++) {
    best = bestQuayFromEntry(entries[i], best);
  }
  return best;
}

/**
 * Shared event builder used by both `createEvent` (AST path) and
 * `parseGedcomDirect` (streaming path).
 */
function buildEventFromFields(opts: {
  dateText: string;
  placeText: string;
  typeText: string;
  rawValue: string;
  confidence: number | undefined;
  attachNotes?: ((event: EventRecord) => void) | undefined;
}): EventRecord | undefined {
  const parsedDate = opts.dateText ? parseGedcomDate(opts.dateText) : undefined;
  const place = opts.placeText ? opts.placeText.trim() || undefined : undefined;

  let result: EventRecord | undefined;
  if (parsedDate || place) {
    result = parsedDate ? { ...parsedDate } : {};
    if (place) result.place = place;
    result.confirmed = true;
    const type = opts.typeText ? opts.typeText.trim() : '';
    if (type) result.type = type;
    opts.attachNotes?.(result);
  } else if (opts.rawValue.trim().toLowerCase() === 'y') {
    result = { confirmed: true };
  }

  if (result && opts.confidence !== undefined) {
    result.confidence = opts.confidence;
  }
  return result;
}

/**
 * Shared partner-slot assignment supporting traditional (`HUSB` + `WIFE`) and
 * same-sex (`HUSB` + `HUSB` or `WIFE` + `WIFE`) families while preventing a
 * person from occupying both slots.
 */
function assignFamilyPartners(
  fam: FamilyRecord,
  validHusbs: readonly string[],
  validWifes: readonly string[],
): void {
  if (validHusbs.length >= 2 && validWifes.length === 0) {
    fam.husb = validHusbs[0]!;
    fam.wife = validHusbs[1]!;
  } else if (validWifes.length >= 2 && validHusbs.length === 0) {
    fam.husb = validWifes[0]!;
    fam.wife = validWifes[1]!;
  } else {
    if (validHusbs[0]) fam.husb = validHusbs[0];
    // One person is not both partners.
    for (let i = 0; i < validWifes.length; i++) {
      const pid = validWifes[i]!;
      if (pid !== fam.husb) {
        fam.wife = pid;
        break;
      }
    }
  }
}

function createEvent(
  entry: GedcomEntry | undefined,
  shared: SharedRecords,
): EventRecord | undefined {
  if (!entry) return undefined;
  let typeTag: GedcomEntry | undefined;
  let dateTag: GedcomEntry | undefined;
  let placeTag: GedcomEntry | undefined;
  let confidence: number | undefined;
  let noteTags: GedcomEntry[] | undefined;

  const tree = entry.tree;
  if (tree && tree.length > 0) {
    for (let i = 0; i < tree.length; i++) {
      const child = tree[i]!;
      switch (child.tag) {
        case 'TYPE':
          if (!typeTag) typeTag = child;
          break;
        case 'DATE':
          if (!dateTag) dateTag = child;
          break;
        case 'PLAC':
          if (!placeTag) placeTag = child;
          break;
        case 'SOUR':
          confidence = bestQuayFromSour(child, confidence);
          break;
        case 'NOTE':
          if (!noteTags) noteTags = [child];
          else noteTags.push(child);
          break;
      }
    }
  }

  const gedcom7 = shared.gedcom7;
  return buildEventFromFields({
    dateText: dateTag ? rawText(dateTag, gedcom7) : '',
    placeText: placeTag ? rawText(placeTag, gedcom7) : '',
    typeText: typeTag ? rawText(typeTag, gedcom7) : '',
    rawValue: rawText(entry, gedcom7),
    confidence,
    attachNotes: noteTags
      ? (result) => {
          const lines: string[] = [];
          for (let i = 0; i < noteTags.length; i++) {
            appendNoteEntry(noteTags[i]!, shared, lines);
          }
          const notes = finalizeNotes(lines);
          if (notes) result.notes = notes;
        }
      : undefined,
  });
}

function isMaidenName(nameTag: GedcomEntry): boolean {
  // "maiden" in GEDCOM 5.5.1, "MAIDEN" in GEDCOM 7.
  const type = findTag(nameTag.tree, 'TYPE');
  return type !== undefined && valueOf(type).toLowerCase() === 'maiden';
}

function createIndi(
  entry: GedcomEntry,
  shared: SharedRecords,
  familyIds: ReadonlySet<string>,
): PersonRecord {
  const id = pointerToId(entry.pointer);
  const rawFams: string[] = [];
  let mainName: GedcomEntry | undefined;
  let maidenName: GedcomEntry | undefined;
  let nchiTag: GedcomEntry | undefined;
  let nmrTag: GedcomEntry | undefined;
  let sexTag: GedcomEntry | undefined;
  let famcId: string | undefined;
  let objeTags: GedcomEntry[] | undefined;
  let birtTag: GedcomEntry | undefined;
  let deatTag: GedcomEntry | undefined;
  let chrTag: GedcomEntry | undefined;
  let bapmTag: GedcomEntry | undefined;
  let directConfidence: number | undefined;
  let noteLines: string[] | undefined;
  let rawOccupations: string[] | undefined;
  let rawTitles: string[] | undefined;
  const events: EventRecord[] = [];

  const tree = entry.tree;
  if (tree && tree.length > 0) {
    for (let i = 0; i < tree.length; i++) {
      const child = tree[i]!;
      switch (child.tag) {
        case 'FAMS': {
          const fid = pointerToId(child.data);
          if (familyIds.has(fid)) rawFams.push(fid);
          break;
        }
        case 'NAME':
          if (isMaidenName(child)) {
            if (!maidenName) maidenName = child;
          } else {
            if (!mainName) mainName = child;
          }
          break;
        case 'NCHI':
          if (!nchiTag) nchiTag = child;
          break;
        case 'NMR':
          if (!nmrTag) nmrTag = child;
          break;
        case 'SEX':
          if (!sexTag) sexTag = child;
          break;
        case 'FAMC':
          // Multi-FAMC: skip @VOID@ or dangling FAMC tags to pick the first valid existing family
          if (famcId === undefined) {
            const candidate = pointerToId(child.data);
            if (familyIds.has(candidate)) famcId = candidate;
          }
          break;
        case 'OBJE':
          if (!objeTags) objeTags = [child];
          else objeTags.push(child);
          break;
        case 'BIRT':
          if (!birtTag) birtTag = child;
          break;
        case 'DEAT':
          if (!deatTag) deatTag = child;
          break;
        case 'CHR':
          if (!chrTag) chrTag = child;
          break;
        case 'BAPM':
          if (!bapmTag) bapmTag = child;
          break;
        case 'SOUR':
          directConfidence = bestQuayFromSour(child, directConfidence);
          break;
        case 'NOTE':
          if (!noteLines) noteLines = [];
          appendNoteEntry(child, shared, noteLines);
          break;
        case 'OCCU': {
          const v = valueOf(child, shared.gedcom7);
          if (v) {
            if (!rawOccupations) rawOccupations = [v];
            else rawOccupations.push(v);
          }
          break;
        }
        case 'TITL': {
          const v = valueOf(child, shared.gedcom7);
          if (v) {
            if (!rawTitles) rawTitles = [v];
            else rawTitles.push(v);
          }
          break;
        }
        case 'EVEN': {
          const ev = createEvent(child, shared);
          if (ev !== undefined) events.push(ev);
          break;
        }
      }
    }
  }

  const indi: PersonRecord = { id, fams: unique(rawFams) };

  if (mainName) {
    const { firstName, lastName } = extractName(
      rawText(mainName, shared.gedcom7),
    );
    if (firstName) indi.firstName = firstName;
    if (lastName) indi.lastName = lastName;
  }
  if (maidenName) {
    const { firstName, lastName } = extractName(
      rawText(maidenName, shared.gedcom7),
    );
    if (lastName) indi.maidenName = lastName;
    if (firstName && !indi.firstName) indi.firstName = firstName;
  }

  const numberOfChildren = parseCount(nchiTag);
  if (numberOfChildren !== undefined) {
    indi.numberOfChildren = numberOfChildren;
  }
  const numberOfMarriages = parseCount(nmrTag);
  if (numberOfMarriages !== undefined) {
    indi.numberOfMarriages = numberOfMarriages;
  }
  if (sexTag) {
    const sex = valueOf(sexTag);
    if (sex) indi.sex = sex;
  }

  if (famcId !== undefined) {
    indi.famc = famcId;
  }

  // Images (inline OBJE or top-level @O1@ pointer)
  if (objeTags) {
    const images: MediaRecord[] = [];
    for (let i = 0; i < objeTags.length; i++) {
      const tag = objeTags[i]!;
      const trimmed = (tag.data ?? '').trim();
      const reference =
        trimmed.length > 2 &&
        trimmed.charCodeAt(0) === 64 &&
        trimmed.charCodeAt(trimmed.length - 1) === 64
          ? PTR_REF_RE.exec(trimmed)
          : null;
      const realObje = reference ? shared.objects.get(reference[1]!) : tag;
      if (!realObje) continue;
      const url = valueOf(findTag(realObje.tree, 'FILE'), shared.gedcom7);
      if (!url) continue;
      const title = valueOf(findTag(realObje.tree, 'TITL'), shared.gedcom7);
      images.push(title ? { url, title } : { url });
    }
    indi.images = images;
  }

  const birth = createEvent(birtTag, shared);
  if (birth) indi.birth = birth;

  const death = createEvent(deatTag, shared);
  if (death) indi.death = death;

  let confidence = directConfidence;
  if (birtTag) confidence = bestQuayFromEntry(birtTag, confidence);
  if (chrTag) confidence = bestQuayFromEntry(chrTag, confidence);
  if (bapmTag) confidence = bestQuayFromEntry(bapmTag, confidence);
  if (confidence !== undefined) {
    indi.confidence = confidence;
    indi.parentLinkConfidence = confidence;
  }

  if (noteLines) {
    const notes = finalizeNotes(noteLines);
    if (notes) indi.notes = notes;
  }

  if (rawOccupations) {
    indi.occupations = unique(rawOccupations);
  }
  if (rawTitles) {
    indi.titles = unique(rawTitles);
  }

  indi.events = events;

  return indi;
}

function createFam(
  entry: GedcomEntry,
  shared: SharedRecords,
  personIds: ReadonlySet<string>,
): FamilyRecord {
  const id = pointerToId(entry.pointer);
  const rawChildren: string[] = [];
  const rawHusbs: string[] = [];
  const rawWifes: string[] = [];
  let marrTag: GedcomEntry | undefined;
  let noteLines: string[] | undefined;
  let events: EventRecord[] | undefined;

  const tree = entry.tree;
  if (tree && tree.length > 0) {
    for (let i = 0; i < tree.length; i++) {
      const child = tree[i]!;
      switch (child.tag) {
        case 'CHIL': {
          const cid = pointerToId(child.data);
          if (personIds.has(cid)) rawChildren.push(cid);
          break;
        }
        case 'HUSB': {
          const pid = pointerToId(child.data);
          if (personIds.has(pid)) rawHusbs.push(pid);
          break;
        }
        case 'WIFE': {
          const pid = pointerToId(child.data);
          if (personIds.has(pid)) rawWifes.push(pid);
          break;
        }
        case 'MARR':
          if (!marrTag) marrTag = child;
          break;
        case 'NOTE':
          if (!noteLines) noteLines = [];
          appendNoteEntry(child, shared, noteLines);
          break;
        case 'EVEN': {
          const ev = createEvent(child, shared);
          if (ev !== undefined) {
            if (!events) events = [ev];
            else events.push(ev);
          }
          break;
        }
      }
    }
  }

  const fam: FamilyRecord = { id, children: unique(rawChildren) };

  // A line that is there twice names one partner, not two.
  assignFamilyPartners(fam, unique(rawHusbs), unique(rawWifes));

  const marriage = createEvent(marrTag, shared);
  if (marriage) fam.marriage = marriage;

  if (noteLines) {
    const notes = finalizeNotes(noteLines);
    if (notes) fam.notes = notes;
  }

  if (events && events.length > 0) {
    fam.events = events;
  }

  return fam;
}

/**
 * Converts a parsed `GedcomEntry[]` AST into `ModelData` (`{ indis, fams }`).
 * References to records that do not exist, or that are of another kind (a
 * FAMS that points at a person), are left out, and so are INDI and FAM
 * records without an id.
 */
export function gedcomEntriesToModel(
  entries: readonly GedcomEntry[],
): ModelData {
  const objects = new Map<string, GedcomEntry>();
  const notes = new Map<string, GedcomEntry>();
  const personIds = new Set<string>();
  const familyIds = new Set<string>();
  const indiEntries: GedcomEntry[] = [];
  const famEntries: GedcomEntry[] = [];

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i]!;
    const tag = e.tag;
    if (tag === 'INDI') {
      const id = pointerToId(e.pointer);
      if (id && id !== 'VOID') {
        personIds.add(id);
        indiEntries.push(e);
      }
    } else if (tag === 'FAM') {
      const id = pointerToId(e.pointer);
      if (id && id !== 'VOID') {
        familyIds.add(id);
        famEntries.push(e);
      }
    } else if (tag === 'OBJE') {
      const id = pointerToId(e.pointer);
      if (id && id !== 'VOID') {
        objects.set(id, e);
      }
    } else if (tag === 'NOTE') {
      const id = pointerToId(e.pointer);
      if (id && id !== 'VOID') {
        notes.set(id, e);
      }
    }
  }

  const shared: SharedRecords = {
    objects,
    notes,
    gedcom7: isGedcom7(entries),
  };

  const indis: PersonRecord[] = new Array(indiEntries.length);
  for (let i = 0; i < indiEntries.length; i++) {
    indis[i] = createIndi(indiEntries[i]!, shared, familyIds);
  }
  const fams: FamilyRecord[] = new Array(famEntries.length);
  for (let i = 0; i < famEntries.length; i++) {
    fams[i] = createFam(famEntries[i]!, shared, personIds);
  }

  return { indis, fams };
}

function isSpaceOrTab(code: number): boolean {
  return code === 32 || code === 9 || code === 11 || code === 12;
}

function isTagChar(code: number): boolean {
  return (
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    (code >= 48 && code <= 57) ||
    code === 95
  );
}

const L0_NONE = 0;
const L0_INDI = 1;
const L0_FAM = 2;
const L0_OBJE = 3;
const L0_NOTE = 4;
const L0_HEAD = 5;

const L1_NONE = 0;
const L1_NAME = 1;
const L1_NCHI = 2;
const L1_NMR = 3;
const L1_SEX = 4;
const L1_FAMS = 5;
const L1_FAMC = 6;
const L1_OBJE = 7;
const L1_BIRT = 8;
const L1_DEAT = 9;
const L1_CHR = 10;
const L1_BAPM = 11;
const L1_SOUR = 12;
const L1_NOTE = 13;
const L1_OCCU = 14;
const L1_TITL = 15;
const L1_EVEN = 16;
const L1_CHIL = 17;
const L1_HUSB = 18;
const L1_WIFE = 19;
const L1_MARR = 20;
const L1_OBJE_FILE = 21;
const L1_OBJE_TITL = 22;

const TXT_NONE = 0;
const TXT_NAME_TYPE = 1;
const TXT_EV_DATE = 2;
const TXT_EV_PLAC = 3;
const TXT_EV_TYPE = 4;
const TXT_QUAY = 5;
const TXT_OBJE_FILE = 6;
const TXT_OBJE_TITL = 7;
const TXT_NOTE_LINES = 8;

interface PendingNotesEntry {
  target: { notes?: string[] | undefined };
  items: Array<string | string[]>;
}

interface PendingImagesEntry {
  indi: PersonRecord;
  items: Array<string | MediaRecord>;
}

function parseNonNegIntString(value: string): number | undefined {
  if (value.length === 0) return undefined;
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    if (c < 48 || c > 57) return undefined;
  }
  return Number(value);
}

function parseQuayString(
  raw: string,
  best: number | undefined,
): number | undefined {
  const trimmed = raw.trim();
  if (trimmed.length === 1) {
    const val = trimmed.charCodeAt(0) - 48;
    if (val >= 0 && val <= 3 && (best === undefined || val > best)) {
      return val;
    }
  }
  return best;
}

function extractPointerRef(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (
    trimmed.length > 2 &&
    trimmed.charCodeAt(0) === 64 &&
    trimmed.charCodeAt(trimmed.length - 1) === 64
  ) {
    const m = PTR_REF_RE.exec(trimmed);
    if (m) return m[1]!;
  }
  return undefined;
}

function filterUniqueIdsInPlace(
  ids: string[],
  validSet: ReadonlySet<string>,
): string[] {
  const len = ids.length;
  if (len === 0) return ids;
  if (len === 1) {
    return validSet.has(ids[0]!) ? ids : [];
  }
  if (len === 2) {
    const a = ids[0]!;
    const b = ids[1]!;
    const aOk = validSet.has(a);
    const bOk = validSet.has(b);
    if (aOk && bOk) return a === b ? [a] : ids;
    if (aOk) return [a];
    if (bOk) return [b];
    return [];
  }
  const seen = new Set<string>();
  let write = 0;
  for (let i = 0; i < len; i++) {
    const id = ids[i]!;
    if (validSet.has(id) && !seen.has(id)) {
      seen.add(id);
      ids[write++] = id;
    }
  }
  ids.length = write;
  return ids;
}

interface DirectParserState {
  indis: PersonRecord[];
  fams: FamilyRecord[];
  personIds: Set<string>;
  familyIds: Set<string>;
  sharedNotes: Map<string, string[]>;
  sharedObjects: Map<string, MediaRecord>;

  // Rare deferred fixups (only populated when needed)
  multiFamc: Map<PersonRecord, string[]> | undefined;
  multiPartners:
    | Map<FamilyRecord, { husbs: string[]; wifes: string[] }>
    | undefined;
  pendingNotes: PendingNotesEntry[] | undefined;
  pendingImages: PendingImagesEntry[] | undefined;

  // Active level-0 state
  l0Kind: number;
  l0Id: string;
  gedcom7: boolean;
  headInGedc: boolean;
  curIndi: PersonRecord | undefined;
  curFam: FamilyRecord | undefined;
  curSharedNoteLines: string[] | undefined;
  curSharedObjeFile: string;
  curSharedObjeTitl: string;
  seenSharedObjeFile: boolean;
  seenSharedObjeTitl: boolean;

  // Active INDI fields
  indiHasMainName: boolean;
  indiHasMaidenName: boolean;
  indiMainFirst: string | undefined;
  indiMainLast: string | undefined;
  indiMaidenFirst: string | undefined;
  indiMaidenLast: string | undefined;
  indiSeenNchi: boolean;
  indiSeenNmr: boolean;
  indiSeenSex: boolean;
  indiSeenBirt: boolean;
  indiSeenDeat: boolean;
  indiSeenChr: boolean;
  indiSeenBapm: boolean;
  indiConfidence: number | undefined;
  indiRawOccus: string[] | undefined;
  indiRawTitls: string[] | undefined;
  indiNoteItems: Array<string | string[]> | undefined;
  indiHasNoteRef: boolean;
  indiImageItems: Array<string | MediaRecord> | undefined;
  indiHasObjeTag: boolean;
  indiHasImageRef: boolean;
  indiEvents: EventRecord[];

  // Active FAM fields
  famSeenMarr: boolean;
  famNoteItems: Array<string | string[]> | undefined;
  famHasNoteRef: boolean;
  famEvents: EventRecord[] | undefined;

  // Active level-1 state
  l1Kind: number;
  l1Text: string;

  // Active NAME state
  nameSeenType: boolean;
  nameTypeText: string;

  // Active EVENT state (BIRT / DEAT / MARR / EVEN)
  evSeenType: boolean;
  evSeenDate: boolean;
  evSeenPlac: boolean;
  evTypeText: string;
  evDateText: string;
  evPlacText: string;
  evConfidence: number | undefined;
  evNoteItems: Array<string | string[]> | undefined;
  evHasNoteRef: boolean;

  // Active inline OBJE state (under INDI)
  inlineObjeIsRef: boolean;
  inlineObjeSeenFile: boolean;
  inlineObjeSeenTitl: boolean;
  inlineObjeFile: string;
  inlineObjeTitl: string;

  // Active SOUR / QUAY state
  sourSeenQuay: boolean;
  quayText: string;
  quayTargetIndi: boolean;
  quayTargetEvent: boolean;

  // Active NOTE lines buffers (level-1 inline note and level-2 event inline note)
  l1NoteLines: string[] | undefined;
  activeNoteLines: string[] | undefined;

  // Active level-2 / level-3 CONC/CONT target
  txtTarget: number;
  txtLevel: number;

  sawNonBlank: boolean;
  sawAnyEntry: boolean;
  skipLevel: number;
}

function createDirectParserState(): DirectParserState {
  return {
    indis: [],
    fams: [],
    personIds: new Set<string>(),
    familyIds: new Set<string>(),
    sharedNotes: new Map<string, string[]>(),
    sharedObjects: new Map<string, MediaRecord>(),
    multiFamc: undefined,
    multiPartners: undefined,
    pendingNotes: undefined,
    pendingImages: undefined,
    l0Kind: L0_NONE,
    l0Id: '',
    gedcom7: false,
    headInGedc: false,
    curIndi: undefined,
    curFam: undefined,
    curSharedNoteLines: undefined,
    curSharedObjeFile: '',
    curSharedObjeTitl: '',
    seenSharedObjeFile: false,
    seenSharedObjeTitl: false,
    indiHasMainName: false,
    indiHasMaidenName: false,
    indiMainFirst: undefined,
    indiMainLast: undefined,
    indiMaidenFirst: undefined,
    indiMaidenLast: undefined,
    indiSeenNchi: false,
    indiSeenNmr: false,
    indiSeenSex: false,
    indiSeenBirt: false,
    indiSeenDeat: false,
    indiSeenChr: false,
    indiSeenBapm: false,
    indiConfidence: undefined,
    indiRawOccus: undefined,
    indiRawTitls: undefined,
    indiNoteItems: undefined,
    indiHasNoteRef: false,
    indiImageItems: undefined,
    indiHasObjeTag: false,
    indiHasImageRef: false,
    indiEvents: [],
    famSeenMarr: false,
    famNoteItems: undefined,
    famHasNoteRef: false,
    famEvents: undefined,
    l1Kind: L1_NONE,
    l1Text: '',
    nameSeenType: false,
    nameTypeText: '',
    evSeenType: false,
    evSeenDate: false,
    evSeenPlac: false,
    evTypeText: '',
    evDateText: '',
    evPlacText: '',
    evConfidence: undefined,
    evNoteItems: undefined,
    evHasNoteRef: false,
    inlineObjeIsRef: false,
    inlineObjeSeenFile: false,
    inlineObjeSeenTitl: false,
    inlineObjeFile: '',
    inlineObjeTitl: '',
    sourSeenQuay: false,
    quayText: '',
    quayTargetIndi: false,
    quayTargetEvent: false,
    l1NoteLines: undefined,
    activeNoteLines: undefined,
    txtTarget: TXT_NONE,
    txtLevel: -1,
    sawNonBlank: false,
    sawAnyEntry: false,
    skipLevel: -1,
  };
}

function flushDirectQuay(s: DirectParserState): void {
  if (s.txtTarget !== TXT_QUAY) return;
  if (s.quayTargetEvent) {
    s.evConfidence = parseQuayString(s.quayText, s.evConfidence);
  }
  if (s.quayTargetIndi) {
    s.indiConfidence = parseQuayString(s.quayText, s.indiConfidence);
  }
  s.txtTarget = TXT_NONE;
  s.txtLevel = -1;
  s.quayTargetEvent = false;
  s.quayTargetIndi = false;
}

function flushDirectSubL2(s: DirectParserState): void {
  flushDirectQuay(s);
  s.quayTargetEvent = false;
  s.quayTargetIndi = false;
  if (s.txtTarget !== TXT_NONE) {
    if (s.txtTarget === TXT_NOTE_LINES) {
      s.activeNoteLines = undefined;
    }
    s.txtTarget = TXT_NONE;
    s.txtLevel = -1;
  }
}

function finalizeDirectNoteItems(
  s: DirectParserState,
  target: { notes?: string[] | undefined },
  items: Array<string | string[]>,
  hasRef: boolean,
): void {
  if (hasRef) {
    if (!s.pendingNotes) s.pendingNotes = [];
    s.pendingNotes.push({ target, items });
    return;
  }
  const lines: string[] = [];
  for (let k = 0; k < items.length; k++) {
    const part = items[k] as string[];
    for (let j = 0; j < part.length; j++) {
      lines.push(part[j]!);
    }
  }
  const finalNotes = finalizeNotes(lines);
  if (finalNotes) target.notes = finalNotes;
}

function buildDirectEventRecord(s: DirectParserState): EventRecord | undefined {
  return buildEventFromFields({
    dateText: s.evDateText,
    placeText: s.evPlacText,
    typeText: s.evTypeText,
    rawValue: s.l1Text,
    confidence: s.evConfidence,
    attachNotes: s.evNoteItems
      ? (result) =>
          finalizeDirectNoteItems(s, result, s.evNoteItems!, s.evHasNoteRef)
      : undefined,
  });
}

function startDirectEvent(
  s: DirectParserState,
  kind: number,
  data: string,
): void {
  s.l1Kind = kind;
  s.l1Text = data;
  s.evSeenType = false;
  s.evSeenDate = false;
  s.evSeenPlac = false;
  s.evTypeText = '';
  s.evDateText = '';
  s.evPlacText = '';
  s.evConfidence = undefined;
  s.evNoteItems = undefined;
  s.evHasNoteRef = false;
}

function flushDirectL1(s: DirectParserState): void {
  if (s.l1Kind === L1_NONE) return;
  flushDirectSubL2(s);

  switch (s.l1Kind) {
    case L1_NAME: {
      const maiden =
        s.nameSeenType && s.nameTypeText.trim().toLowerCase() === 'maiden';
      if (maiden) {
        if (!s.indiHasMaidenName) {
          s.indiHasMaidenName = true;
          const { firstName, lastName } = extractName(s.l1Text);
          s.indiMaidenFirst = firstName;
          s.indiMaidenLast = lastName;
        }
      } else {
        if (!s.indiHasMainName) {
          s.indiHasMainName = true;
          const { firstName, lastName } = extractName(s.l1Text);
          s.indiMainFirst = firstName;
          s.indiMainLast = lastName;
        }
      }
      break;
    }
    case L1_NCHI: {
      const n = parseNonNegIntString(s.l1Text.trim());
      if (n !== undefined) s.curIndi!.numberOfChildren = n;
      break;
    }
    case L1_NMR: {
      const n = parseNonNegIntString(s.l1Text.trim());
      if (n !== undefined) s.curIndi!.numberOfMarriages = n;
      break;
    }
    case L1_SEX: {
      const sex = s.l1Text.trim();
      if (sex) s.curIndi!.sex = sex;
      break;
    }
    case L1_FAMS: {
      const fid = pointerToId(s.l1Text);
      if (fid) s.curIndi!.fams!.push(fid);
      break;
    }
    case L1_FAMC: {
      const fid = pointerToId(s.l1Text);
      if (fid) {
        if (s.curIndi!.famc === undefined) {
          s.curIndi!.famc = fid;
        } else {
          if (!s.multiFamc) s.multiFamc = new Map();
          let list = s.multiFamc.get(s.curIndi!);
          if (!list) {
            list = [s.curIndi!.famc];
            s.multiFamc.set(s.curIndi!, list);
          }
          list.push(fid);
        }
      }
      break;
    }
    case L1_OBJE: {
      if (!s.inlineObjeIsRef) {
        const url = s.inlineObjeFile.trim();
        if (url) {
          const title = s.inlineObjeTitl.trim();
          const rec: MediaRecord = title ? { url, title } : { url };
          if (!s.indiImageItems) s.indiImageItems = [rec];
          else s.indiImageItems.push(rec);
        }
      }
      break;
    }
    case L1_BIRT: {
      const ev = buildDirectEventRecord(s);
      if (ev) s.curIndi!.birth = ev;
      break;
    }
    case L1_DEAT: {
      const ev = buildDirectEventRecord(s);
      if (ev) s.curIndi!.death = ev;
      break;
    }
    case L1_EVEN: {
      const ev = buildDirectEventRecord(s);
      if (ev) {
        if (s.l0Kind === L0_FAM) {
          if (!s.famEvents) s.famEvents = [ev];
          else s.famEvents.push(ev);
        } else {
          s.indiEvents.push(ev);
        }
      }
      break;
    }
    case L1_OCCU: {
      const v = s.l1Text.trim();
      if (v) {
        if (!s.indiRawOccus) s.indiRawOccus = [v];
        else s.indiRawOccus.push(v);
      }
      break;
    }
    case L1_TITL: {
      const v = s.l1Text.trim();
      if (v) {
        if (!s.indiRawTitls) s.indiRawTitls = [v];
        else s.indiRawTitls.push(v);
      }
      break;
    }
    case L1_CHIL: {
      const cid = pointerToId(s.l1Text);
      if (cid) s.curFam!.children!.push(cid);
      break;
    }
    case L1_HUSB: {
      const pid = pointerToId(s.l1Text);
      if (pid) {
        const mp = s.multiPartners?.get(s.curFam!);
        if (mp) {
          mp.husbs.push(pid);
        } else if (s.curFam!.husb === undefined) {
          s.curFam!.husb = pid;
        } else {
          if (!s.multiPartners) s.multiPartners = new Map();
          s.multiPartners.set(s.curFam!, {
            husbs: [s.curFam!.husb, pid],
            wifes: s.curFam!.wife !== undefined ? [s.curFam!.wife] : [],
          });
        }
      }
      break;
    }
    case L1_WIFE: {
      const pid = pointerToId(s.l1Text);
      if (pid) {
        const mp = s.multiPartners?.get(s.curFam!);
        if (mp) {
          mp.wifes.push(pid);
        } else if (s.curFam!.wife === undefined) {
          s.curFam!.wife = pid;
        } else {
          if (!s.multiPartners) s.multiPartners = new Map();
          s.multiPartners.set(s.curFam!, {
            husbs: s.curFam!.husb !== undefined ? [s.curFam!.husb] : [],
            wifes: [s.curFam!.wife, pid],
          });
        }
      }
      break;
    }
    case L1_MARR: {
      const ev = buildDirectEventRecord(s);
      if (ev) s.curFam!.marriage = ev;
      break;
    }
    case L1_OBJE_FILE:
      s.curSharedObjeFile = s.inlineObjeFile;
      break;
    case L1_OBJE_TITL:
      s.curSharedObjeTitl = s.inlineObjeTitl;
      break;
  }

  s.l1Kind = L1_NONE;
  s.l1NoteLines = undefined;
  s.txtTarget = TXT_NONE;
  s.txtLevel = -1;
}

function flushDirectL0(s: DirectParserState): void {
  if (s.l0Kind === L0_NONE) return;
  flushDirectL1(s);

  if (s.l0Kind === L0_INDI && s.curIndi) {
    if (s.indiMainFirst) s.curIndi.firstName = s.indiMainFirst;
    if (s.indiMainLast) s.curIndi.lastName = s.indiMainLast;
    if (s.indiMaidenLast) s.curIndi.maidenName = s.indiMaidenLast;
    if (s.indiMaidenFirst && !s.curIndi.firstName) {
      s.curIndi.firstName = s.indiMaidenFirst;
    }
    if (s.indiHasObjeTag) {
      if (s.indiHasImageRef) {
        if (!s.pendingImages) s.pendingImages = [];
        s.pendingImages.push({
          indi: s.curIndi,
          items: s.indiImageItems ?? [],
        });
      } else {
        s.curIndi.images =
          (s.indiImageItems as MediaRecord[] | undefined) ?? [];
      }
    }
    if (s.indiConfidence !== undefined) {
      s.curIndi.confidence = s.indiConfidence;
      s.curIndi.parentLinkConfidence = s.indiConfidence;
    }
    if (s.indiNoteItems) {
      finalizeDirectNoteItems(s, s.curIndi, s.indiNoteItems, s.indiHasNoteRef);
    }
    if (s.indiRawOccus) s.curIndi.occupations = unique(s.indiRawOccus);
    if (s.indiRawTitls) s.curIndi.titles = unique(s.indiRawTitls);
    s.curIndi.events = s.indiEvents;
    s.indis.push(s.curIndi);
    s.curIndi = undefined;
  } else if (s.l0Kind === L0_FAM && s.curFam) {
    if (s.famNoteItems) {
      finalizeDirectNoteItems(s, s.curFam, s.famNoteItems, s.famHasNoteRef);
    }
    if (s.famEvents && s.famEvents.length > 0) {
      s.curFam.events = s.famEvents;
    }
    s.fams.push(s.curFam);
    s.curFam = undefined;
  } else if (s.l0Kind === L0_NOTE && s.curSharedNoteLines) {
    s.sharedNotes.set(s.l0Id, s.curSharedNoteLines);
    s.curSharedNoteLines = undefined;
  } else if (s.l0Kind === L0_OBJE) {
    const url = s.curSharedObjeFile.trim();
    if (url) {
      const title = s.curSharedObjeTitl.trim();
      s.sharedObjects.set(s.l0Id, title ? { url, title } : { url });
    } else {
      s.sharedObjects.delete(s.l0Id);
    }
  }

  s.l0Kind = L0_NONE;
  s.l0Id = '';
}

function handleDirectLevel0(
  s: DirectParserState,
  pointer: string,
  tag: string,
  data: string,
): void {
  s.sawAnyEntry = true;
  flushDirectL0(s);
  const id = pointer.length > 2 ? pointerToId(pointer) : '';
  if (id && id !== 'VOID') {
    if (tag === 'INDI') {
      s.skipLevel = -1;
      s.l0Kind = L0_INDI;
      s.l0Id = id;
      s.personIds.add(id);
      s.curIndi = { id, fams: [] };
      s.indiHasMainName = false;
      s.indiHasMaidenName = false;
      s.indiMainFirst = undefined;
      s.indiMainLast = undefined;
      s.indiMaidenFirst = undefined;
      s.indiMaidenLast = undefined;
      s.indiSeenNchi = false;
      s.indiSeenNmr = false;
      s.indiSeenSex = false;
      s.indiSeenBirt = false;
      s.indiSeenDeat = false;
      s.indiSeenChr = false;
      s.indiSeenBapm = false;
      s.indiConfidence = undefined;
      s.indiRawOccus = undefined;
      s.indiRawTitls = undefined;
      s.indiNoteItems = undefined;
      s.indiHasNoteRef = false;
      s.indiImageItems = undefined;
      s.indiHasObjeTag = false;
      s.indiHasImageRef = false;
      s.indiEvents = [];
      return;
    }
    if (tag === 'FAM') {
      s.skipLevel = -1;
      s.l0Kind = L0_FAM;
      s.l0Id = id;
      s.familyIds.add(id);
      s.curFam = { id, children: [] };
      s.famSeenMarr = false;
      s.famNoteItems = undefined;
      s.famHasNoteRef = false;
      s.famEvents = undefined;
      return;
    }
    if (tag === 'NOTE') {
      s.skipLevel = -1;
      s.l0Kind = L0_NOTE;
      s.l0Id = id;
      s.curSharedNoteLines = [unescapeGedcomText(data, s.gedcom7)];
      return;
    }
    if (tag === 'OBJE') {
      s.skipLevel = -1;
      s.l0Kind = L0_OBJE;
      s.l0Id = id;
      s.curSharedObjeFile = '';
      s.curSharedObjeTitl = '';
      s.seenSharedObjeFile = false;
      s.seenSharedObjeTitl = false;
      return;
    }
  }
  if (tag === 'HEAD') {
    s.skipLevel = -1;
    s.l0Kind = L0_HEAD;
    s.headInGedc = false;
    return;
  }
  s.skipLevel = 0;
}

function handleDirectContinuation(
  s: DirectParserState,
  level: number,
  tag: string,
  data: string,
): boolean {
  if (tag !== 'CONC' && tag !== 'CONT') return false;

  // Level-2 CONC / CONT directly against the active level-1 tag
  if (level === 2) {
    flushDirectSubL2(s);
    const text = unescapeGedcomText(data, s.gedcom7);
    if (s.l1Kind === L1_NOTE) {
      if (s.l1NoteLines) {
        if (tag === 'CONC') {
          s.l1NoteLines[s.l1NoteLines.length - 1] += text;
        } else {
          s.l1NoteLines.push(text);
        }
      }
    } else {
      const piece = tag === 'CONC' ? text : `\n${text}`;
      switch (s.l1Kind) {
        case L1_NAME:
        case L1_NCHI:
        case L1_NMR:
        case L1_SEX:
        case L1_BIRT:
        case L1_DEAT:
        case L1_MARR:
        case L1_EVEN:
        case L1_OCCU:
        case L1_TITL:
          s.l1Text += piece;
          break;
        case L1_OBJE_FILE:
          s.inlineObjeFile += piece;
          break;
        case L1_OBJE_TITL:
          s.inlineObjeTitl += piece;
          break;
      }
    }
    return true;
  }

  // Level-3 / level-4 CONC / CONT for active level-2 / level-3 text fields
  if (s.txtTarget !== TXT_NONE && level === s.txtLevel + 1) {
    const text = unescapeGedcomText(data, s.gedcom7);
    if (s.txtTarget === TXT_NOTE_LINES) {
      if (tag === 'CONC') {
        s.activeNoteLines![s.activeNoteLines!.length - 1] += text;
      } else {
        s.activeNoteLines!.push(text);
      }
    } else {
      const piece = tag === 'CONC' ? text : `\n${text}`;
      switch (s.txtTarget) {
        case TXT_NAME_TYPE:
          s.nameTypeText += piece;
          break;
        case TXT_EV_DATE:
          s.evDateText += piece;
          break;
        case TXT_EV_PLAC:
          s.evPlacText += piece;
          break;
        case TXT_EV_TYPE:
          s.evTypeText += piece;
          break;
        case TXT_QUAY:
          s.quayText += piece;
          break;
        case TXT_OBJE_FILE:
          s.inlineObjeFile += piece;
          break;
        case TXT_OBJE_TITL:
          s.inlineObjeTitl += piece;
          break;
      }
    }
    return true;
  }

  return false;
}

function handleDirectLevel1Indi(
  s: DirectParserState,
  tag: string,
  data: string,
): void {
  switch (tag) {
    case 'NAME':
      s.l1Kind = L1_NAME;
      s.l1Text = unescapeGedcomText(data, s.gedcom7);
      s.nameSeenType = false;
      s.nameTypeText = '';
      break;
    case 'SEX':
      if (s.indiSeenSex) {
        s.skipLevel = 1;
      } else {
        s.indiSeenSex = true;
        s.l1Kind = L1_SEX;
        s.l1Text = data;
      }
      break;
    case 'BIRT':
      if (s.indiSeenBirt) {
        s.skipLevel = 1;
      } else {
        s.indiSeenBirt = true;
        startDirectEvent(s, L1_BIRT, unescapeGedcomText(data, s.gedcom7));
      }
      break;
    case 'DEAT':
      if (s.indiSeenDeat) {
        s.skipLevel = 1;
      } else {
        s.indiSeenDeat = true;
        startDirectEvent(s, L1_DEAT, unescapeGedcomText(data, s.gedcom7));
      }
      break;
    case 'FAMC':
      s.l1Kind = L1_FAMC;
      s.l1Text = data;
      break;
    case 'FAMS':
      s.l1Kind = L1_FAMS;
      s.l1Text = data;
      break;
    case 'CHR':
      if (s.indiSeenChr) {
        s.skipLevel = 1;
      } else {
        s.indiSeenChr = true;
        s.l1Kind = L1_CHR;
      }
      break;
    case 'BAPM':
      if (s.indiSeenBapm) {
        s.skipLevel = 1;
      } else {
        s.indiSeenBapm = true;
        s.l1Kind = L1_BAPM;
      }
      break;
    case 'SOUR':
      s.l1Kind = L1_SOUR;
      s.sourSeenQuay = false;
      break;
    case 'NOTE': {
      s.l1Kind = L1_NOTE;
      const ref = extractPointerRef(data);
      if (ref !== undefined) {
        s.indiHasNoteRef = true;
        if (!s.indiNoteItems) s.indiNoteItems = [ref];
        else s.indiNoteItems.push(ref);
        s.skipLevel = 1;
      } else {
        const lines = [unescapeGedcomText(data, s.gedcom7)];
        if (!s.indiNoteItems) s.indiNoteItems = [lines];
        else s.indiNoteItems.push(lines);
        s.l1NoteLines = lines;
      }
      break;
    }
    case 'OBJE': {
      s.indiHasObjeTag = true;
      s.l1Kind = L1_OBJE;
      const ref = extractPointerRef(data);
      if (ref !== undefined) {
        s.inlineObjeIsRef = true;
        s.indiHasImageRef = true;
        if (!s.indiImageItems) s.indiImageItems = [ref];
        else s.indiImageItems.push(ref);
        s.skipLevel = 1;
      } else {
        s.inlineObjeIsRef = false;
        s.inlineObjeSeenFile = false;
        s.inlineObjeSeenTitl = false;
        s.inlineObjeFile = '';
        s.inlineObjeTitl = '';
      }
      break;
    }
    case 'OCCU':
      s.l1Kind = L1_OCCU;
      s.l1Text = unescapeGedcomText(data, s.gedcom7);
      break;
    case 'TITL':
      s.l1Kind = L1_TITL;
      s.l1Text = unescapeGedcomText(data, s.gedcom7);
      break;
    case 'NCHI':
      if (s.indiSeenNchi) {
        s.skipLevel = 1;
      } else {
        s.indiSeenNchi = true;
        s.l1Kind = L1_NCHI;
        s.l1Text = data;
      }
      break;
    case 'NMR':
      if (s.indiSeenNmr) {
        s.skipLevel = 1;
      } else {
        s.indiSeenNmr = true;
        s.l1Kind = L1_NMR;
        s.l1Text = data;
      }
      break;
    case 'EVEN':
      startDirectEvent(s, L1_EVEN, unescapeGedcomText(data, s.gedcom7));
      break;
    default:
      s.skipLevel = 1;
      break;
  }
}

function handleDirectLevel1Fam(
  s: DirectParserState,
  tag: string,
  data: string,
): void {
  switch (tag) {
    case 'HUSB':
      s.l1Kind = L1_HUSB;
      s.l1Text = data;
      break;
    case 'WIFE':
      s.l1Kind = L1_WIFE;
      s.l1Text = data;
      break;
    case 'CHIL':
      s.l1Kind = L1_CHIL;
      s.l1Text = data;
      break;
    case 'MARR':
      if (s.famSeenMarr) {
        s.skipLevel = 1;
      } else {
        s.famSeenMarr = true;
        startDirectEvent(s, L1_MARR, unescapeGedcomText(data, s.gedcom7));
      }
      break;
    case 'NOTE': {
      s.l1Kind = L1_NOTE;
      const ref = extractPointerRef(data);
      if (ref !== undefined) {
        s.famHasNoteRef = true;
        if (!s.famNoteItems) s.famNoteItems = [ref];
        else s.famNoteItems.push(ref);
        s.skipLevel = 1;
      } else {
        const lines = [unescapeGedcomText(data, s.gedcom7)];
        if (!s.famNoteItems) s.famNoteItems = [lines];
        else s.famNoteItems.push(lines);
        s.l1NoteLines = lines;
      }
      break;
    }
    case 'EVEN':
      startDirectEvent(s, L1_EVEN, unescapeGedcomText(data, s.gedcom7));
      break;
    default:
      s.skipLevel = 1;
      break;
  }
}

function handleDirectLevel1(
  s: DirectParserState,
  tag: string,
  data: string,
): void {
  flushDirectL1(s);
  if (s.l0Kind === L0_INDI) {
    handleDirectLevel1Indi(s, tag, data);
  } else if (s.l0Kind === L0_FAM) {
    handleDirectLevel1Fam(s, tag, data);
  } else if (s.l0Kind === L0_NOTE) {
    if (tag === 'CONC') {
      s.curSharedNoteLines![s.curSharedNoteLines!.length - 1] +=
        unescapeGedcomText(data, s.gedcom7);
    } else if (tag === 'CONT') {
      s.curSharedNoteLines!.push(unescapeGedcomText(data, s.gedcom7));
    } else {
      s.skipLevel = 1;
    }
  } else if (s.l0Kind === L0_OBJE) {
    if (tag === 'FILE' && !s.seenSharedObjeFile) {
      s.seenSharedObjeFile = true;
      s.l1Kind = L1_OBJE_FILE;
      const text = unescapeGedcomText(data, s.gedcom7);
      s.curSharedObjeFile = text;
      s.inlineObjeFile = text;
    } else if (tag === 'TITL' && !s.seenSharedObjeTitl) {
      s.seenSharedObjeTitl = true;
      s.l1Kind = L1_OBJE_TITL;
      const text = unescapeGedcomText(data, s.gedcom7);
      s.curSharedObjeTitl = text;
      s.inlineObjeTitl = text;
    } else {
      s.skipLevel = 1;
    }
  } else if (s.l0Kind === L0_HEAD) {
    if (tag === 'GEDC') {
      s.headInGedc = true;
    } else {
      s.headInGedc = false;
      s.skipLevel = 1;
    }
  }
}

function handleDirectLevel2(
  s: DirectParserState,
  tag: string,
  data: string,
): void {
  flushDirectSubL2(s);
  if (s.l0Kind === L0_HEAD) {
    if (s.headInGedc && tag === 'VERS') {
      s.gedcom7 = isGedcom7Version(data);
    }
    s.skipLevel = 2;
    return;
  }
  if (s.l0Kind === L0_OBJE) {
    // CONC/CONT on level-1 FILE/TITL already handled; sync into shared fields
    if (s.l1Kind === L1_OBJE_FILE) s.curSharedObjeFile = s.inlineObjeFile;
    else if (s.l1Kind === L1_OBJE_TITL) s.curSharedObjeTitl = s.inlineObjeTitl;
    return;
  }
  switch (s.l1Kind) {
    case L1_BIRT:
    case L1_DEAT:
    case L1_MARR:
    case L1_EVEN:
      if (tag === 'DATE') {
        if (!s.evSeenDate) {
          s.evSeenDate = true;
          s.evDateText = unescapeGedcomText(data, s.gedcom7);
          s.txtTarget = TXT_EV_DATE;
          s.txtLevel = 2;
        } else {
          s.skipLevel = 2;
        }
      } else if (tag === 'PLAC') {
        if (!s.evSeenPlac) {
          s.evSeenPlac = true;
          s.evPlacText = unescapeGedcomText(data, s.gedcom7);
          s.txtTarget = TXT_EV_PLAC;
          s.txtLevel = 2;
        } else {
          s.skipLevel = 2;
        }
      } else if (tag === 'TYPE') {
        if (!s.evSeenType) {
          s.evSeenType = true;
          s.evTypeText = unescapeGedcomText(data, s.gedcom7);
          s.txtTarget = TXT_EV_TYPE;
          s.txtLevel = 2;
        } else {
          s.skipLevel = 2;
        }
      } else if (tag === 'SOUR') {
        s.sourSeenQuay = false;
        s.quayTargetEvent = true;
        s.quayTargetIndi = s.l1Kind === L1_BIRT;
      } else if (tag === 'NOTE') {
        const ref = extractPointerRef(data);
        if (ref !== undefined) {
          s.evHasNoteRef = true;
          if (!s.evNoteItems) s.evNoteItems = [ref];
          else s.evNoteItems.push(ref);
          s.skipLevel = 2;
        } else {
          const lines = [unescapeGedcomText(data, s.gedcom7)];
          if (!s.evNoteItems) s.evNoteItems = [lines];
          else s.evNoteItems.push(lines);
          s.activeNoteLines = lines;
          s.txtTarget = TXT_NOTE_LINES;
          s.txtLevel = 2;
        }
      } else {
        s.skipLevel = 2;
      }
      break;
    case L1_NAME:
      if (tag === 'TYPE' && !s.nameSeenType) {
        s.nameSeenType = true;
        s.nameTypeText = unescapeGedcomText(data, s.gedcom7);
        s.txtTarget = TXT_NAME_TYPE;
        s.txtLevel = 2;
      } else {
        s.skipLevel = 2;
      }
      break;
    case L1_SOUR:
      if (tag === 'QUAY' && !s.sourSeenQuay) {
        s.sourSeenQuay = true;
        s.quayText = data;
        s.quayTargetEvent = false;
        s.quayTargetIndi = true;
        s.txtTarget = TXT_QUAY;
        s.txtLevel = 2;
      } else {
        s.skipLevel = 2;
      }
      break;
    case L1_CHR:
    case L1_BAPM:
      if (tag === 'SOUR') {
        s.sourSeenQuay = false;
        s.quayTargetEvent = false;
        s.quayTargetIndi = true;
      } else {
        s.skipLevel = 2;
      }
      break;
    case L1_OBJE:
      if (!s.inlineObjeIsRef) {
        if (tag === 'FILE' && !s.inlineObjeSeenFile) {
          s.inlineObjeSeenFile = true;
          s.inlineObjeFile = unescapeGedcomText(data, s.gedcom7);
          s.txtTarget = TXT_OBJE_FILE;
          s.txtLevel = 2;
        } else if (tag === 'TITL' && !s.inlineObjeSeenTitl) {
          s.inlineObjeSeenTitl = true;
          s.inlineObjeTitl = unescapeGedcomText(data, s.gedcom7);
          s.txtTarget = TXT_OBJE_TITL;
          s.txtLevel = 2;
        } else {
          s.skipLevel = 2;
        }
      }
      break;
    default:
      s.skipLevel = 2;
      break;
  }
}

function handleDirectLevel3(
  s: DirectParserState,
  tag: string,
  data: string,
): void {
  flushDirectQuay(s);
  if (
    tag === 'QUAY' &&
    !s.sourSeenQuay &&
    (s.quayTargetEvent || s.quayTargetIndi)
  ) {
    s.sourSeenQuay = true;
    s.quayText = data;
    s.txtTarget = TXT_QUAY;
    s.txtLevel = 3;
  }
}

function resolveDirectCrossReferences(s: DirectParserState): void {
  const { indis, fams, personIds, familyIds, multiFamc, multiPartners } = s;
  for (let i = 0; i < indis.length; i++) {
    const indi = indis[i]!;
    indi.fams = filterUniqueIdsInPlace(indi.fams!, familyIds);
    if (indi.famc !== undefined) {
      const cands = multiFamc?.get(indi);
      if (cands) {
        let chosen: string | undefined;
        for (let k = 0; k < cands.length; k++) {
          if (familyIds.has(cands[k]!)) {
            chosen = cands[k]!;
            break;
          }
        }
        if (chosen !== undefined) indi.famc = chosen;
        else delete indi.famc;
      } else if (!familyIds.has(indi.famc)) {
        delete indi.famc;
      }
    }
  }

  for (let i = 0; i < fams.length; i++) {
    const fam = fams[i]!;
    fam.children = filterUniqueIdsInPlace(fam.children!, personIds);
    const mp = multiPartners?.get(fam);
    if (mp) {
      delete fam.husb;
      delete fam.wife;
      const validHusbs = filterUniqueIdsInPlace(mp.husbs, personIds);
      const validWifes = filterUniqueIdsInPlace(mp.wifes, personIds);
      assignFamilyPartners(fam, validHusbs, validWifes);
    } else {
      if (fam.husb !== undefined && !personIds.has(fam.husb)) {
        delete fam.husb;
      }
      if (
        fam.wife !== undefined &&
        (!personIds.has(fam.wife) || fam.wife === fam.husb)
      ) {
        delete fam.wife;
      }
    }
  }
}

function resolveDirectSharedRecords(s: DirectParserState): void {
  if (s.pendingNotes) {
    for (let i = 0; i < s.pendingNotes.length; i++) {
      const { target, items } = s.pendingNotes[i]!;
      const lines: string[] = [];
      for (let k = 0; k < items.length; k++) {
        const item = items[k]!;
        if (typeof item === 'string') {
          const shared = s.sharedNotes.get(item);
          if (shared) {
            for (let j = 0; j < shared.length; j++) lines.push(shared[j]!);
          }
        } else {
          for (let j = 0; j < item.length; j++) lines.push(item[j]!);
        }
      }
      const finalNotes = finalizeNotes(lines);
      if (finalNotes) target.notes = finalNotes;
    }
  }

  if (s.pendingImages) {
    for (let i = 0; i < s.pendingImages.length; i++) {
      const { indi, items } = s.pendingImages[i]!;
      const images: MediaRecord[] = [];
      for (let k = 0; k < items.length; k++) {
        const item = items[k]!;
        if (typeof item === 'string') {
          const shared = s.sharedObjects.get(item);
          if (shared) images.push(shared);
        } else {
          images.push(item);
        }
      }
      indi.images = images;
    }
  }
}

/**
 * Direct-to-model single-pass streaming GEDCOM parser.
 * Builds `PersonRecord` and `FamilyRecord` objects directly without allocating
 * an intermediate `GedcomEntry` AST, then resolves forward references (family/
 * person ID validation, shared `@N@` notes, and shared `@O@` media objects).
 */
function parseGedcomDirect(gedcomText: string): ModelData {
  const len = gedcomText.length;
  let pos = len > 0 && gedcomText.charCodeAt(0) === 0xfeff ? 1 : 0;

  let nextNl = gedcomText.indexOf('\n', pos);
  let nextCr = gedcomText.indexOf('\r', pos);

  const s = createDirectParserState();

  while (pos < len) {
    let lineEnd: number;
    let nextPos: number;
    if (nextCr !== -1 && (nextNl === -1 || nextCr < nextNl)) {
      lineEnd = nextCr;
      if (nextCr + 1 === nextNl) {
        nextPos = nextNl + 1;
        nextNl = gedcomText.indexOf('\n', nextPos);
      } else {
        nextPos = nextCr + 1;
      }
      nextCr = gedcomText.indexOf('\r', nextPos);
    } else if (nextNl !== -1) {
      lineEnd = nextNl;
      nextPos = nextNl + 1;
      nextNl = gedcomText.indexOf('\n', nextPos);
    } else {
      lineEnd = len;
      nextPos = len;
    }

    const lineStart = pos;
    let i = lineStart;
    pos = nextPos;

    while (i < lineEnd && isSpaceOrTab(gedcomText.charCodeAt(i))) {
      i++;
    }
    if (i >= lineEnd) continue;
    if (
      !s.sawNonBlank &&
      gedcomText.charCodeAt(i) >= 128 &&
      gedcomText.slice(i, lineEnd).trim() === ''
    ) {
      continue;
    }

    if (!s.sawNonBlank) {
      s.sawNonBlank = true;
      const firstLine = gedcomText.slice(i, lineEnd);
      if (!FIRST_LINE_RE.test(firstLine)) {
        const m = LINE_RE.exec(firstLine);
        if (m && parseInt(m[1]!, 10) > 0) {
          throw new Error(
            'Invalid GEDCOM: the text has to start with a level 0 line, such as "0 HEAD".',
            { cause: new Error('GEDCOM text must start with a level 0 line.') },
          );
        }
        throw new Error(
          'Invalid GEDCOM: the text has no GEDCOM line, such as "0 HEAD".',
        );
      }
    }

    // Parse level digits
    let level = -1;
    const c0 = gedcomText.charCodeAt(i);
    if (c0 === 48) {
      if (i + 1 < lineEnd && gedcomText.charCodeAt(i + 1) === 32) {
        level = 0;
        i += 2;
      }
    } else if (c0 >= 49 && c0 <= 57) {
      let lv = c0 - 48;
      let j = i + 1;
      while (j < lineEnd) {
        const d = gedcomText.charCodeAt(j);
        if (d >= 48 && d <= 57) {
          lv = lv * 10 + (d - 48);
          j++;
        } else {
          break;
        }
      }
      if (j < lineEnd && gedcomText.charCodeAt(j) === 32) {
        level = lv;
        i = j + 1;
      }
    }

    // Fast path: skip lines inside an ignored record or subtree
    if (level !== -1 && s.skipLevel !== -1 && level > s.skipLevel) {
      continue;
    }

    let pointer = '';
    let tag = '';
    let data = '';

    if (level !== -1) {
      if (i < lineEnd && gedcomText.charCodeAt(i) === 64) {
        const closeAt = gedcomText.indexOf('@', i + 1);
        if (
          closeAt > i + 1 &&
          closeAt + 1 < lineEnd &&
          gedcomText.charCodeAt(closeAt + 1) === 32
        ) {
          pointer = gedcomText.slice(i, closeAt + 1);
          i = closeAt + 2;
        }
      }

      const tagStart = i;
      while (i < lineEnd && isTagChar(gedcomText.charCodeAt(i))) {
        i++;
      }
      if (i > tagStart && (i === lineEnd || gedcomText.charCodeAt(i) === 32)) {
        tag = matchCommonTag(gedcomText, tagStart, i);
        if (i < lineEnd) {
          while (i < lineEnd && isSpaceOrTab(gedcomText.charCodeAt(i))) {
            i++;
          }
          if (i < lineEnd) {
            data =
              gedcomText.charCodeAt(i) >= 128
                ? gedcomText.slice(i, lineEnd).trimStart()
                : gedcomText.slice(i, lineEnd);
          }
        }
      } else {
        level = -1;
      }
    }

    if (level === -1) {
      const m = LINE_RE.exec(gedcomText.slice(lineStart, lineEnd));
      if (!m) continue;
      level = parseInt(m[1]!, 10);
      if (s.skipLevel !== -1 && level > s.skipLevel) continue;
      pointer = m[2]!.trim();
      tag = m[3]!.trim();
      data = m[4]!.trimStart();
    }

    if (level === 0) {
      handleDirectLevel0(s, pointer, tag, data);
      continue;
    }

    if (!s.sawAnyEntry) {
      throw new Error(
        'Invalid GEDCOM: the text has to start with a level 0 line, such as "0 HEAD".',
        { cause: new Error('GEDCOM text must start with a level 0 line.') },
      );
    }

    if (s.skipLevel !== -1 && level <= s.skipLevel) {
      s.skipLevel = -1;
    }

    if (handleDirectContinuation(s, level, tag, data)) {
      continue;
    }

    if (level === 1) {
      handleDirectLevel1(s, tag, data);
    } else if (level === 2) {
      handleDirectLevel2(s, tag, data);
    } else if (level === 3) {
      handleDirectLevel3(s, tag, data);
    }
  }

  // Sync any pending shared OBJE CONC/CONT before final flush
  if (s.l0Kind === L0_OBJE) {
    if (s.l1Kind === L1_OBJE_FILE) s.curSharedObjeFile = s.inlineObjeFile;
    else if (s.l1Kind === L1_OBJE_TITL) s.curSharedObjeTitl = s.inlineObjeTitl;
  }
  flushDirectL0(s);

  resolveDirectCrossReferences(s);
  resolveDirectSharedRecords(s);

  return { indis: s.indis, fams: s.fams };
}

/**
 * Parses raw GEDCOM text into `ModelData` (`{ indis, fams }`). Lines may end
 * in LF, CR LF or CR. An empty or blank text gives an empty model, and so
 * does GEDCOM without people (`0 HEAD` alone): look at `indis.length` before
 * taking a start person from the result.
 *
 * @throws TypeError if the argument is not a string.
 * @throws Error with a message that starts with `Invalid GEDCOM` if the text
 * has no GEDCOM line at all (a web page, JSON, an image), or if its first
 * GEDCOM line is not at level 0; the error of the tokenizer is then its
 * `cause`.
 */
export function gedcomToModel(gedcomText: string): ModelData {
  if (typeof gedcomText !== 'string') {
    throw new TypeError(
      'gedcomToModel() takes the text of a GEDCOM file as a string.',
    );
  }
  return parseGedcomDirect(gedcomText);
}
