import {
  isHorizontalDirection,
  type AnimationHelpers,
  type CoreTheme,
  type Direction,
  type DrawHelpers,
  type LayoutNode,
  type MeasuredNode,
  type NodePlugin,
  type Problem,
  type Region,
  type SizeNodeInput,
  type StyleScheme,
  type TextMeasurer,
} from '../core/index.js';
import type { BoxPlugin } from './text-box.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Ties the group of a box to the region it was drawn for. */
const REGION_ATTRIBUTE = 'data-topola-region';
const regionKey = (region: Region): string => `${region.kind}:${region.id}`;

export interface PersonBoxContext {
  personId: string;
  nodeId: string;
  generation: number;
  isRoot: boolean;
}

export interface FamilyBoxContext {
  familyId: string;
  nodeId: string;
  generation: number;
  isRoot: boolean;
}

/**
 * Returns the rules of CSS that is a plain list of rules, each without the
 * white space or top-level comments around it, or nothing if the CSS has
 * anything else (an at-rule, nested blocks, or an unclosed comment/string).
 */
function splitPlainRules(css: string): string[] | undefined {
  const rules: string[] = [];
  let depth = 0;
  let ruleStart = -1;
  let i = 0;
  while (i < css.length) {
    const ch = css[i]!;
    if (depth === 0 && ruleStart === -1 && /\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      if (end === -1) return undefined;
      i = end + 2;
      continue;
    }
    if (ch === '"' || ch === "'") {
      if (depth === 0 && ruleStart === -1) {
        ruleStart = i;
      }
      i++;
      let closed = false;
      while (i < css.length) {
        const sc = css[i]!;
        if (sc === '\\') {
          i += 2;
          continue;
        }
        if (sc === '\n' || sc === '\r') return undefined;
        if (sc === ch) {
          closed = true;
          i++;
          break;
        }
        i++;
      }
      if (!closed) return undefined;
      continue;
    }
    if (ch === '@') return undefined;
    if (ch === '{') {
      if (depth !== 0 || ruleStart === -1) return undefined;
      depth = 1;
      i++;
      continue;
    }
    if (ch === '}') {
      if (depth !== 1) return undefined;
      depth = 0;
      rules.push(css.slice(ruleStart, i + 1).trim());
      ruleStart = -1;
      i++;
      continue;
    }
    if (depth === 0 && ruleStart === -1) {
      ruleStart = i;
    }
    i++;
  }
  if (depth !== 0 || ruleStart !== -1) return undefined;
  return rules;
}

export interface CoupleAssemblerOptions<TTheme extends CoreTheme = CoreTheme> {
  personBox: BoxPlugin<PersonBoxContext, TTheme>;
  /**
   * The box of the marriage. With the namespace of the person box it is
   * drawn into the same group, and its CSS rules follow those of the person
   * box (a rule that both boxes have is written once). The selectors of the
   * two are then the same, so a rule of the family box applies to the person
   * boxes too, and wins: give the boxes the same rule for a selector they
   * share, or different namespaces.
   */
  familyBox?: BoxPlugin<FamilyBoxContext, TTheme> | undefined;
  /**
   * Defaults for theme fields shared by the node, e.g. the fields a custom
   * box adds. (The defaults of a text box belong to that box alone and are
   * not shared.)
   */
  defaultTheme?: Partial<TTheme> | undefined;
}

/**
 * Combines a person BoxPlugin and an optional family BoxPlugin into a full
 * NodePlugin: equalizes person-box `alongBefore` per `rowId`, arranges spouses
 * and marriage boxes around seam `(0, 0)`, computes outer-perimeter link
 * anchors, emits regions, and wires `helpers.markPerson` / `markFamily`.
 */
export function createCoupleAssembler<TTheme extends CoreTheme = CoreTheme>(
  options: CoupleAssemblerOptions<TTheme>,
): NodePlugin<TTheme> {
  const { personBox, familyBox } = options;

  return {
    defaultTheme: options.defaultTheme,

    getCss(
      scopeSelector: string,
      theme: TTheme,
      schemes: readonly StyleScheme[],
    ): string {
      const personCss = personBox.getCss(scopeSelector, theme, schemes);
      if (!familyBox) return personCss;
      const familyCss = familyBox.getCss(scopeSelector, theme, schemes);
      if (familyBox.namespace !== personBox.namespace) {
        return [personCss, familyCss].filter(Boolean).join('\n');
      }
      // Boxes that share a namespace share most rules: add those the family
      // box has on top (its own roles and colours). Whole rules are
      // compared, however the boxes break them into lines.
      const personRules = splitPlainRules(personCss);
      const familyRules = splitPlainRules(familyCss);
      if (!personRules || !familyRules) {
        // More than plain rules: nothing is left out. A rule that is there
        // twice does no harm.
        return [personCss, familyCss].filter(Boolean).join('\n');
      }
      const known = new Set(personRules);
      const ownRules = familyRules.filter((rule) => !known.has(rule));
      return [personCss, ...ownRules].filter(Boolean).join('\n');
    },

    sizeNodes(
      nodes: readonly SizeNodeInput[],
      ctx: {
        direction: Direction;
        theme: TTheme;
        measurer: TextMeasurer;
        problems: Problem[];
      },
    ): Map<string, MeasuredNode> {
      const nodeCount = nodes.length;
      const isHoriz = isHorizontalDirection(ctx.direction);
      const indiAcross = new Float64Array(nodeCount);
      const spouseAcross = new Float64Array(nodeCount);
      const famAlongArr = new Float64Array(nodeCount);
      const famAcrossArr = new Float64Array(nodeCount);
      const flags = new Uint8Array(nodeCount); // bit 0: hasIndi, bit 1: hasSpouse, bit 2: hasFam
      const maxPersonAlongPerRow = new Map<string, number>();

      // Pass 1: measure individual sub-boxes and collect max person `along` per rowId
      for (let i = 0; i < nodeCount; i++) {
        const input = nodes[i]!;
        let nodePersonMaxAlong = 0;
        let nodeFlags = 0;

        if (input.indiId !== undefined) {
          const sz = personBox.measureBox(
            {
              personId: input.indiId,
              nodeId: input.nodeId,
              generation: input.generation,
              isRoot: input.isRoot,
            },
            ctx,
          );
          const along = isHoriz ? sz.width : sz.height;
          const across = isHoriz ? sz.height : sz.width;
          indiAcross[i] = across;
          nodeFlags |= 1;
          if (along > nodePersonMaxAlong) nodePersonMaxAlong = along;
        }

        if (input.spouseId !== undefined) {
          const sz = personBox.measureBox(
            {
              personId: input.spouseId,
              nodeId: input.nodeId,
              generation: input.generation,
              isRoot: input.isRoot,
            },
            ctx,
          );
          const along = isHoriz ? sz.width : sz.height;
          const across = isHoriz ? sz.height : sz.width;
          spouseAcross[i] = across;
          nodeFlags |= 2;
          if (along > nodePersonMaxAlong) nodePersonMaxAlong = along;
        }

        if (familyBox && input.familyId !== undefined) {
          const sz = familyBox.measureBox(
            {
              familyId: input.familyId,
              nodeId: input.nodeId,
              generation: input.generation,
              isRoot: input.isRoot,
            },
            ctx,
          );
          if (sz.width > 0 && sz.height > 0) {
            famAlongArr[i] = isHoriz ? sz.width : sz.height;
            famAcrossArr[i] = isHoriz ? sz.height : sz.width;
            nodeFlags |= 4;
          }
        }

        flags[i] = nodeFlags;
        const prevRowMax = maxPersonAlongPerRow.get(input.rowId) ?? 0;
        if (nodePersonMaxAlong > prevRowMax) {
          maxPersonAlongPerRow.set(input.rowId, nodePersonMaxAlong);
        }
      }

      // Pass 2: assemble around seam (0, 0) using row-equalized person `alongBefore`
      const result = new Map<string, MeasuredNode>();

      for (let i = 0; i < nodeCount; i++) {
        const input = nodes[i]!;
        const nodeFlags = flags[i]!;
        const hasIndi = (nodeFlags & 1) !== 0;
        const hasSpouse = (nodeFlags & 2) !== 0;
        const hasFam = (nodeFlags & 4) !== 0;
        const personAlong =
          hasIndi || hasSpouse
            ? (maxPersonAlongPerRow.get(input.rowId) ?? 0)
            : 0;
        const famAlong = hasFam ? famAlongArr[i]! : 0;
        const famAcross = hasFam ? famAcrossArr[i]! : 0;

        const regions: Region[] = [];

        if (hasIndi && hasSpouse) {
          const ai = indiAcross[i]!;
          const as = spouseAcross[i]!;

          let famAcrossStart = 0;
          if (hasFam) {
            if (isHoriz) {
              // In horizontal mode, center marriage box on the couple seam (0)
              famAcrossStart = -famAcross / 2;
            } else if (ai + as <= famAcross) {
              famAcrossStart = -ai - (famAcross - ai - as) / 2;
            } else {
              famAcrossStart = Math.max(
                -ai,
                Math.min(-famAcross / 2, as - famAcross),
              );
            }
          }

          const acrossBefore = Math.max(ai, hasFam ? -famAcrossStart : 0);
          const acrossAfter = Math.max(
            as,
            hasFam ? famAcrossStart + famAcross : 0,
          );

          regions.push({
            kind: 'person',
            id: input.indiId!,
            x: -ai,
            y: -personAlong,
            width: ai,
            height: personAlong,
          });
          regions.push({
            kind: 'person',
            id: input.spouseId!,
            x: 0,
            y: -personAlong,
            width: as,
            height: personAlong,
          });
          if (hasFam && input.familyId !== undefined) {
            regions.push({
              kind: 'family',
              id: input.familyId,
              x: famAcrossStart,
              y: 0,
              width: famAcross,
              height: famAlong,
            });
          }

          result.set(input.nodeId, {
            extents: {
              alongBefore: personAlong,
              alongAfter: famAlong,
              acrossBefore,
              acrossAfter,
            },
            anchors: {
              indiParents: { along: -personAlong, across: -ai / 2 },
              spouseParents: { along: -personAlong, across: as / 2 },
              children: { along: famAlong, across: 0 },
            },
            regions,
          });
        } else {
          // Single person (indi-only or spouse-only) or parentless node: centered on across = 0
          const hasSingle = hasIndi || hasSpouse;
          const singlePersonId = hasIndi ? input.indiId : input.spouseId;
          const singleAcross = hasIndi
            ? indiAcross[i]!
            : hasSpouse
              ? spouseAcross[i]!
              : 0;
          const halfAcross = Math.max(singleAcross, hasFam ? famAcross : 0) / 2;

          if (hasSingle && singlePersonId !== undefined) {
            regions.push({
              kind: 'person',
              id: singlePersonId,
              x: -singleAcross / 2,
              y: -personAlong,
              width: singleAcross,
              height: personAlong,
            });
          }
          if (hasFam && input.familyId !== undefined) {
            regions.push({
              kind: 'family',
              id: input.familyId,
              x: -famAcross / 2,
              y: 0,
              width: famAcross,
              height: famAlong,
            });
          }

          result.set(input.nodeId, {
            extents: {
              alongBefore: personAlong,
              alongAfter: famAlong,
              acrossBefore: halfAcross,
              acrossAfter: halfAcross,
            },
            anchors: {
              indiParents: { along: -personAlong, across: 0 },
              spouseParents: { along: -personAlong, across: 0 },
              children: { along: famAlong, across: 0 },
            },
            regions,
          });
        }
      }

      return result;
    },

    drawNode(
      group: SVGGElement,
      node: LayoutNode,
      ctx: {
        direction: Direction;
        theme: TTheme;
        helpers: DrawHelpers;
        instanceId?: string | undefined;
        measurer?: TextMeasurer | undefined;
      },
    ): void {
      const doc = group.ownerDocument;
      const wrapper = doc.createElementNS(SVG_NS, 'g');
      wrapper.setAttribute('class', personBox.namespace);
      group.appendChild(wrapper);
      const boxCtx = {
        theme: ctx.theme,
        ...(ctx.instanceId !== undefined
          ? { instanceScopeId: ctx.instanceId }
          : {}),
        ...(ctx.measurer !== undefined ? { measurer: ctx.measurer } : {}),
      };

      for (const region of node.regions) {
        if (region.kind === 'person') {
          const pGroup = doc.createElementNS(SVG_NS, 'g');
          pGroup.setAttribute(REGION_ATTRIBUTE, regionKey(region));
          pGroup.setAttribute(
            'transform',
            `translate(${region.x}, ${region.y})`,
          );
          wrapper.appendChild(pGroup);
          personBox.drawBox(
            pGroup,
            {
              personId: region.id,
              nodeId: node.id,
              generation: node.generation,
              isRoot: node.isRoot,
            },
            region.width,
            region.height,
            boxCtx,
          );
          ctx.helpers.markPerson(pGroup, region.id);
        } else if (region.kind === 'family' && familyBox) {
          const fContainer =
            familyBox.namespace === personBox.namespace
              ? wrapper
              : (() => {
                  const fw = doc.createElementNS(SVG_NS, 'g');
                  fw.setAttribute('class', familyBox.namespace);
                  group.appendChild(fw);
                  return fw;
                })();
          const fGroup = doc.createElementNS(SVG_NS, 'g');
          fGroup.setAttribute(REGION_ATTRIBUTE, regionKey(region));
          fGroup.setAttribute(
            'transform',
            `translate(${region.x}, ${region.y})`,
          );
          fContainer.appendChild(fGroup);
          familyBox.drawBox(
            fGroup,
            {
              familyId: region.id,
              nodeId: node.id,
              generation: node.generation,
              isRoot: node.isRoot,
            },
            region.width,
            region.height,
            boxCtx,
          );
          ctx.helpers.markFamily(fGroup, region.id);
        }
      }
    },

    /**
     * Moves every box to its new place and brings it to its new size. A box
     * that cannot resize itself is drawn again inside its group.
     */
    resizeNode(
      group: SVGGElement,
      node: LayoutNode,
      ctx: {
        direction: Direction;
        theme: TTheme;
        animation: AnimationHelpers;
        instanceId?: string | undefined;
        measurer?: TextMeasurer | undefined;
      },
    ): void {
      // The groups of the boxes by region, in the order they were drawn. One
      // person in both places of a couple has two boxes with one key.
      const boxGroups = new Map<string | null, SVGGElement[]>();
      for (const boxGroup of Array.from(
        group.querySelectorAll<SVGGElement>(`[${REGION_ATTRIBUTE}]`),
      )) {
        const key = boxGroup.getAttribute(REGION_ATTRIBUTE);
        const groups = boxGroups.get(key) ?? [];
        groups.push(boxGroup);
        boxGroups.set(key, groups);
      }

      const boxDrawCtx = {
        theme: ctx.theme,
        ...(ctx.instanceId !== undefined
          ? { instanceScopeId: ctx.instanceId }
          : {}),
        ...(ctx.measurer !== undefined ? { measurer: ctx.measurer } : {}),
      };
      const boxResizeCtx = {
        theme: ctx.theme,
        animation: ctx.animation,
        ...(ctx.instanceId !== undefined
          ? { instanceScopeId: ctx.instanceId }
          : {}),
        ...(ctx.measurer !== undefined ? { measurer: ctx.measurer } : {}),
      };

      const resize = <TContext>(
        box: BoxPlugin<TContext, TTheme>,
        item: TContext,
        region: Region,
      ) => {
        const boxGroup = boxGroups.get(regionKey(region))?.shift();
        if (!boxGroup) return;
        ctx.animation.move(boxGroup, {
          transform: `translate(${region.x}, ${region.y})`,
        });
        if (box.resizeBox) {
          box.resizeBox(
            boxGroup,
            item,
            region.width,
            region.height,
            boxResizeCtx,
          );
        } else {
          while (boxGroup.firstChild) {
            boxGroup.removeChild(boxGroup.firstChild);
          }
          box.drawBox(boxGroup, item, region.width, region.height, boxDrawCtx);
        }
      };

      for (const region of node.regions) {
        const item = {
          nodeId: node.id,
          generation: node.generation,
          isRoot: node.isRoot,
        };
        if (region.kind === 'person') {
          resize(personBox, { ...item, personId: region.id }, region);
        } else if (familyBox) {
          resize(familyBox, { ...item, familyId: region.id }, region);
        }
      }
    },
  };
}
