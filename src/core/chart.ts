import { select } from 'd3-selection';
import { interrupt, type Transition } from 'd3-transition';
import {
  defaultRegionAriaLabel,
  fontFamilyNames,
  geometryOf,
  mixGeometry,
  nodeContentSignature,
  resolveTargetContainer,
  sameGeometry,
  type NodeGeometry,
} from './chart-helpers.js';
import { toClassToken } from './class-token.js';
import { generateChartCss } from './css-generator.js';
import {
  createDefaultLinkLayer,
  interruptDefaultLinks,
  isBuiltinDefaultLinkLayer,
  refreshDefaultLinkClasses,
} from './default-link-layer.js';
import {
  clickFromKeyboard,
  interruptExpanders,
  isActivationKey,
  isKeyboardClick,
  renderExpanders,
} from './expander-renderer.js';
import {
  checkConfig,
  checkViewState,
  computeLayout,
  resolveChartTheme,
} from './layout.js';
import { createCanvasTextMeasurer } from './text-measurer.js';
import {
  createTransitionBuckets,
  runTransitionBatch,
  scheduleRetainedTransition,
} from './transition-batch.js';
import {
  ANIMATION_FADE_MS as HIDE_TIME_MS,
  ANIMATION_MOVE_MS as MOVE_TIME_MS,
} from './types.js';
import type {
  AnimationHelpers,
  Chart,
  ChartConfig,
  ChartUpdateOptions,
  ChartUpdateResult,
  ClickTrigger,
  CoreTheme,
  CreateChartOptions,
  DrawHelpers,
  Layer,
  LayoutNode,
  LayoutResult,
  StyleScheme,
  TextMeasurer,
  ViewState,
} from './types.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const PROGRESS_ATTRIBUTE = 'data-topola-progress';

let nextInstanceNumber = 1;

interface MarkedElementRecord {
  element: SVGElement;
  kind: 'person' | 'family';
  entityId: string;
  /**
   * The `transform` the plug-in gave the element inside its node, or null if
   * the element is not positioned with a transform.
   */
  restTransform: string | null;
  /**
   * The scheme tokens and the class attribute the chart wrote last, to see
   * without reading them apart that nothing has changed.
   */
  tokens?: string;
  classes?: string;
  /** Whether the chart has made the element a tab stop (`keyboard`). */
  keyboard?: boolean;
  /** Last `aria-label` written by the chart when `keyboard` is on. */
  ariaLabel?: string | undefined;
}

interface RetainedNodeState {
  group: SVGGElement;
  /** Latest layout node data for this retained node. */
  node: LayoutNode;
  /** What the node was drawn from, see nodeContentSignature. */
  contentSignature: string;
  /** The geometry the node has, or is moving to. */
  geometry: NodeGeometry;
  /** The geometry the node is moving from, if the last update resized it. */
  geometryFrom: NodeGeometry | null;
  marked: MarkedElementRecord[];
  generation: number;
  /** Last transform target written or scheduled for `group`. */
  transform: string;
  /** Whether a transform transition on `group` is currently in flight. */
  moving: boolean;
  /** Whether an opacity transition on `group` is currently in flight. */
  fading: boolean;
  /** Whether an inline opacity style may be present on `group`. */
  hasOpacity: boolean;
}

const noop = (): void => {};

function prefersReducedMotion(doc: Document): boolean {
  try {
    return Boolean(
      doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    );
  } catch {
    return false;
  }
}

/**
 * Creates a chart in an `<svg>` or `<g>` element, given as the element or as a
 * selector. Throws if there is no such element.
 *
 * Nothing is drawn until the first `update()`. Several charts can share a
 * document: the CSS of each one applies to itself only.
 */
export function createChart<TTheme extends CoreTheme = CoreTheme>(
  options: CreateChartOptions<TTheme>,
): Chart<TTheme> {
  const target = resolveTargetContainer(options.svg);
  checkConfig(options.config);
  const doc = target.ownerDocument;
  // The id of the host, as far as it can be part of a class name.
  let instanceId = (options.scopeId ?? '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!instanceId) {
    // The number is unique in the document, also when the page has a second
    // copy of this module, which counts on its own.
    while (doc.querySelector(`.topola-${nextInstanceNumber}`)) {
      nextInstanceNumber++;
    }
    instanceId = String(nextInstanceNumber++);
  }
  const scopeClass = `topola-${instanceId}`;
  const sizeTransitionName = `topola-size-${instanceId}`;
  const scopeSelector = `.${scopeClass}`;

  let currentConfig: ChartConfig<TTheme> = { ...options.config };
  let ownedMeasurer: TextMeasurer | null = currentConfig.textMeasurer
    ? null
    : createCanvasTextMeasurer(doc);
  let lastViewState: ViewState | null = null;
  let prevLayout: LayoutResult | null = null;
  let disposed = false;

  let dataVersion = 0;
  let configVersion = 0;

  // Active nodes currently in the chart, keyed by layout node id.
  const retainedNodes = new Map<string, RetainedNodeState>();
  // Reverse lookup from a node's `<g>` element to its retained state, used by
  // batched transition callbacks.
  const nodeStateByGroup = new WeakMap<SVGGElement, RetainedNodeState>();
  // Marked person and family elements, used by delegated click and keydown
  // handlers on `nodesG`.
  const markedByElement = new WeakMap<
    Element,
    {
      nodeId: string;
      state: RetainedNodeState;
      kind: 'person' | 'family';
      entityId: string;
    }
  >();
  let rootTransform = '';
  let rootMoving = false;
  // Elements that have left the chart and are still fading out, mapped to
  // their exit transition.
  const exitingElements = new Map<Element, unknown>();
  // Elements of plug-ins and layers that the animation helpers are animating,
  // mapped to the helper transitions still scheduled or running on them.
  const helperAnimated = new Map<SVGElement, Set<unknown>>();
  let cancelCurrentHelpers: (() => void) | null = null;
  // The sub-group of every layer that has one, by slot and layer id, with
  // the layer that drew into it last.
  const layerGroups: Record<
    Layer['slot'],
    Map<string, { layer: Layer<TTheme>; group: SVGGElement }>
  > = { back: new Map(), links: new Map(), front: new Map() };
  // The default link layer has no sub-group: it draws straight into the
  // links slot. This is the layer that did so last (the one of the chart, or
  // one from the config with the same id).
  let directLinkLayer: Layer<TTheme> | null = null;

  // Create <style class="topola-style-<id>"> IMMEDIATELY BEFORE <g class="topola-<id>">
  const styleEl = doc.createElementNS(SVG_NS, 'style');
  styleEl.setAttribute('class', `topola-style-${instanceId}`);

  const rootG = doc.createElementNS(SVG_NS, 'g');
  rootG.setAttribute('class', scopeClass);

  const svgDefs = doc.createElementNS(SVG_NS, 'defs');
  const layersBackG = doc.createElementNS(SVG_NS, 'g');
  layersBackG.setAttribute('class', 'layers-back');
  const linksG = doc.createElementNS(SVG_NS, 'g');
  linksG.setAttribute('class', 'links');
  const handleNodesClick = (event: MouseEvent): void => {
    let cur = event.target instanceof Element ? event.target : null;
    while (cur && cur !== nodesG) {
      const info = markedByElement.get(cur);
      if (info) {
        if (retainedNodes.get(info.nodeId) !== info.state) return;
        const onClick =
          info.kind === 'person'
            ? currentConfig.onPersonClick
            : currentConfig.onFamilyClick;
        if (!onClick) return;
        event.stopPropagation();
        const trigger: ClickTrigger = isKeyboardClick(event)
          ? 'keyboard'
          : event.detail >= 2
            ? 'dblclick'
            : 'click';
        onClick({
          id: info.entityId,
          nodeId: info.nodeId,
          generation: info.state.generation,
          modifiers: {
            shiftKey: event.shiftKey,
            ctrlKey: event.ctrlKey,
            altKey: event.altKey,
            metaKey: event.metaKey,
          },
          event,
          trigger,
        });
        return;
      }
      cur = cur.parentElement;
    }
  };

  const handleNodesKeydown = (event: KeyboardEvent): void => {
    if (!currentConfig.keyboard) return;
    const targetEl = event.target instanceof Element ? event.target : null;
    if (!targetEl) return;
    const info = markedByElement.get(targetEl);
    if (!info || retainedNodes.get(info.nodeId) !== info.state) return;
    const onClick =
      info.kind === 'person'
        ? currentConfig.onPersonClick
        : currentConfig.onFamilyClick;
    if (onClick && isActivationKey(event)) {
      event.preventDefault();
      clickFromKeyboard(targetEl, event);
    }
  };

  const nodesG = doc.createElementNS(SVG_NS, 'g');
  nodesG.setAttribute('class', 'nodes');
  nodesG.addEventListener('click', handleNodesClick);
  nodesG.addEventListener('keydown', handleNodesKeydown);
  const expandersG = doc.createElementNS(SVG_NS, 'g');
  expandersG.setAttribute('class', 'expanders');
  const layersFrontG = doc.createElementNS(SVG_NS, 'g');
  layersFrontG.setAttribute('class', 'layers-front');

  // Moves from 0 to 1 with the nodes of an animated update. It tells how far
  // an animation had come when the next update cut it short.
  const progressProbe = doc.createElementNS(SVG_NS, 'g');
  progressProbe.setAttribute(PROGRESS_ATTRIBUTE, '1');
  svgDefs.appendChild(progressProbe);

  rootG.appendChild(svgDefs);
  rootG.appendChild(layersBackG);
  rootG.appendChild(linksG);
  rootG.appendChild(nodesG);
  rootG.appendChild(expandersG);
  rootG.appendChild(layersFrontG);

  target.appendChild(styleEl);
  target.appendChild(rootG);

  const defaultLinkLayer = createDefaultLinkLayer<TTheme>();
  // The expanders call this function, whatever handler the config has when
  // the click comes (a handler can change without the chart being drawn).
  const forwardExpanderClick: NonNullable<
    ChartConfig<TTheme>['onExpanderClick']
  > = (info) => currentConfig.onExpanderClick?.(info);

  const getActiveLayers = (): Layer<TTheme>[] => {
    const userLayers = currentConfig.layers ? [...currentConfig.layers] : [];
    const hasCustomLinksLayer = userLayers.some((l) => l.slot === 'links');
    if (!hasCustomLinksLayer) {
      userLayers.push(defaultLinkLayer);
    }
    return userLayers;
  };

  const getMeasurer = (): TextMeasurer => {
    if (currentConfig.textMeasurer) return currentConfig.textMeasurer;
    if (!ownedMeasurer) ownedMeasurer = createCanvasTextMeasurer(doc);
    return ownedMeasurer;
  };

  const refreshStylesheet = (): void => {
    const theme = resolveChartTheme<TTheme>(currentConfig);
    const css = generateChartCss({
      scopeSelector,
      theme,
      nodePlugin: currentConfig.nodePlugin,
      layers: getActiveLayers(),
      schemes: currentConfig.schemes ?? [],
      hasPersonClick: Boolean(currentConfig.onPersonClick),
      hasFamilyClick: Boolean(currentConfig.onFamilyClick),
      overrideCss: currentConfig.overrideCss,
    });
    // Setting the text makes the browser parse the whole sheet again.
    if (styleEl.textContent !== css) {
      styleEl.textContent = css;
    }
  };

  refreshStylesheet();

  // Auto-remeasure when async web fonts finish loading. A host page loads
  // fonts of its own all the time; only the fonts of the chart's theme change
  // its measurements, and remeasuring redraws every node.
  const fontLoadHandler = (event?: Event) => {
    if (disposed || !lastViewState) {
      return;
    }
    const loaded = (event as Partial<FontFaceSetLoadEvent> | undefined)
      ?.fontfaces;
    if (loaded && loaded.length === 0) {
      // No font has loaded (the loads failed): nothing changed.
      return;
    }
    if (loaded) {
      const used = fontFamilyNames(
        resolveChartTheme<TTheme>(currentConfig).fontFamily,
      );
      const relevant = loaded.some((face) =>
        fontFamilyNames(face.family).some((name) => used.includes(name)),
      );
      if (!relevant) {
        return;
      }
    }
    remeasure();
  };
  const fontsObj = doc.fonts;
  if (fontsObj?.addEventListener) {
    fontsObj.addEventListener('loadingdone', fontLoadHandler);
  }

  /**
   * With `ChartConfig.keyboard`, makes a marked element that reports clicks
   * a tab stop with the role of a button, sets `aria-label` on all marked
   * person/family regions, and removes these attributes otherwise.
   */
  const refreshKeyboardAccess = (
    item: MarkedElementRecord,
    node: LayoutNode,
  ): void => {
    const onClick =
      item.kind === 'person'
        ? currentConfig.onPersonClick
        : currentConfig.onFamilyClick;
    const keyboard = Boolean(currentConfig.keyboard);
    const wanted = Boolean(keyboard && onClick);
    if (wanted !== Boolean(item.keyboard)) {
      item.keyboard = wanted;
      if (wanted) {
        item.element.setAttribute('tabindex', '0');
        item.element.setAttribute('role', 'button');
      } else {
        item.element.removeAttribute('tabindex');
        item.element.removeAttribute('role');
      }
    }
    if (keyboard) {
      const nextLabel =
        item.kind === 'person'
          ? currentConfig.personLabel
            ? currentConfig.personLabel({ personId: item.entityId, node })
            : defaultRegionAriaLabel(item.element, 'person', item.entityId)
          : currentConfig.familyLabel
            ? currentConfig.familyLabel({ familyId: item.entityId, node })
            : defaultRegionAriaLabel(item.element, 'family', item.entityId);
      if (item.ariaLabel !== nextLabel) {
        item.element.setAttribute('aria-label', nextLabel);
        item.ariaLabel = nextLabel;
      }
    } else if (item.ariaLabel !== undefined) {
      item.element.removeAttribute('aria-label');
      item.ariaLabel = undefined;
    }
  };

  const refreshMarkedElements = (
    nodeId: string,
    state: RetainedNodeState,
    schemes: readonly StyleScheme[],
    viewState: ViewState,
  ): void => {
    for (const item of state.marked) {
      refreshKeyboardAccess(item, state.node);
      const baseClass =
        item.kind === 'person' ? 'person-region' : 'family-region';
      const isRootPerson =
        item.kind === 'person' &&
        state.node.isRoot &&
        item.entityId === viewState.startIndi;

      const newTokens: string[] = [];
      for (const scheme of schemes) {
        const raw =
          item.kind === 'person'
            ? scheme.classifyPerson?.({
                personId: item.entityId,
                nodeId,
                generation: state.generation,
                viewState,
              })
            : scheme.classifyFamily?.({
                familyId: item.entityId,
                nodeId,
                generation: state.generation,
                viewState,
              });
        if (raw) {
          const clean = toClassToken(raw);
          if (clean) newTokens.push(clean);
        }
      }
      const tokens = newTokens.join(' ');
      const tokenKey = isRootPerson ? `${tokens}\0root` : tokens;
      if (
        item.tokens === tokenKey &&
        item.element.getAttribute('class') === item.classes
      ) {
        // The same tokens as last time, and the classes are as written then.
        continue;
      }

      // Preserve any static classes set by the plugin other than previous scheme tokens
      const prevTokens = (item.element.getAttribute('data-topola-tokens') ?? '')
        .split(' ')
        .filter(Boolean);
      const prevTokenSet = new Set(prevTokens);

      const existingClasses = (item.element.getAttribute('class') ?? '')
        .split(/\s+/)
        .filter(
          (c) =>
            c.length > 0 &&
            !prevTokenSet.has(c) &&
            c !== baseClass &&
            c !== 'is-root',
        );

      if (item.element.getAttribute('data-topola-tokens') !== tokens) {
        item.element.setAttribute('data-topola-tokens', tokens);
      }
      const classes = [
        baseClass,
        ...(isRootPerson ? ['is-root'] : []),
        ...existingClasses,
        ...newTokens,
      ].join(' ');
      if (item.element.getAttribute('class') !== classes) {
        item.element.setAttribute('class', classes);
      }
      item.tokens = tokenKey;
      item.classes = classes;
    }
  };

  /**
   * Stops everything that is moving, where it is. Returns the elements of
   * plug-ins and layers whose helper animation was cut short.
   */
  const interruptAllTransitions = (): SVGElement[] => {
    if (rootMoving) {
      interrupt(rootG);
    }
    interrupt(target, sizeTransitionName);
    interrupt(progressProbe);
    // Elements that are fading out are left alone: interrupting them would
    // cancel their removal and leave them in the chart for good.
    const notExiting = function (this: Element): boolean {
      return !exitingElements.has(this);
    };
    const cutShort = [...helperAnimated.keys()];
    helperAnimated.clear();
    for (const element of cutShort) {
      interrupt(element);
    }
    for (const state of retainedNodes.values()) {
      if (state.moving || state.fading) {
        interrupt(state.group);
      }
      for (const item of state.marked) {
        interrupt(item.element);
      }
    }
    if (
      layerGroups.links.size === 0 &&
      (directLinkLayer === null || isBuiltinDefaultLinkLayer(directLinkLayer))
    ) {
      interruptDefaultLinks(linksG);
    } else if (linksG.firstChild) {
      select(linksG)
        .selectAll<Element, unknown>('*')
        .filter(notExiting)
        .interrupt();
    }
    // Nothing in the expander group is ever kept in `exitingElements`: the
    // expanders that leave are tracked by the renderer.
    interruptExpanders(expandersG);
    return cutShort;
  };

  const watchHelperTransition = (
    element: SVGElement,
    transition: Transition<SVGElement, unknown, null, undefined>,
  ): void => {
    let activeSet = helperAnimated.get(element);
    if (!activeSet) {
      activeSet = new Set();
      helperAnimated.set(element, activeSet);
    }
    activeSet.add(transition);
    transition.on('end.helper interrupt.helper cancel.helper', () => {
      const current = helperAnimated.get(element);
      if (current) {
        current.delete(transition);
        if (current.size === 0) {
          helperAnimated.delete(element);
        }
      }
    });
  };

  /**
   * Animation helpers for one update. Their transitions end with it.
   * `track` makes the update wait for a transition, and `touched` receives
   * every element a helper is called for.
   */
  const createAnimationHelpers = (
    animate: boolean,
    track: (transition: { end(): Promise<void> }) => void,
    touched: Set<SVGElement>,
    onCancel: () => void,
  ): AnimationHelpers => {
    let active = true;
    // The transition of every element moved during this update that has not
    // started yet. A second `move` of the element joins it: a transition of
    // its own would cancel the first one.
    const pendingMoves = new Map<
      SVGElement,
      {
        transition: Transition<SVGElement, unknown, null, undefined>;
        attributes: Record<string, string | number>;
      }
    >();
    // Where this update has moved every element to so far. A `move` that
    // comes when the transition of the element is under way (from a layer
    // that draws after waiting) starts a new one, which cuts the first one
    // short: it takes the targets of the first one along.
    const moveTargets = new Map<SVGElement, Record<string, string | number>>();
    cancelCurrentHelpers = () => {
      active = false;
      pendingMoves.clear();
      moveTargets.clear();
      onCancel();
    };
    return {
      move(element, attributes) {
        if (!active || disposed) return;
        touched.add(element);
        if (exitingElements.has(element)) {
          exitingElements.delete(element);
          interrupt(element);
        }
        if (!animate) {
          for (const [name, value] of Object.entries(attributes)) {
            element.setAttribute(name, String(value));
          }
          element.style.removeProperty('opacity');
          return;
        }
        const pending = pendingMoves.get(element);
        if (pending) {
          for (const [name, value] of Object.entries(attributes)) {
            pending.attributes[name] = value;
            pending.transition.attr(name, value);
          }
          return;
        }
        const target: Record<string, string | number> = {
          ...moveTargets.get(element),
          ...attributes,
        };
        moveTargets.set(element, target);
        const moveT = select(element)
          .transition()
          .delay(HIDE_TIME_MS)
          .duration(MOVE_TIME_MS)
          .style('opacity', '1');
        // Nothing can join the transition once it has started, or once
        // something has cut it short before it did (the next update, or a
        // `disappear` of the element).
        moveT.on('start.pending interrupt.pending cancel.pending', () => {
          if (pendingMoves.get(element)?.transition === moveT) {
            pendingMoves.delete(element);
          }
        });
        moveT
          // Interpolation may format values differently; end on the exact ones.
          .on('end.exact', () => {
            for (const [name, value] of Object.entries(target)) {
              element.setAttribute(name, String(value));
            }
          });
        for (const [name, value] of Object.entries(target)) {
          moveT.attr(name, value);
        }
        pendingMoves.set(element, { transition: moveT, attributes: target });
        watchHelperTransition(element, moveT);
        track(moveT);
      },
      appear(element) {
        if (!active || disposed) return;
        touched.add(element);
        exitingElements.delete(element);
        helperAnimated.delete(element);
        pendingMoves.delete(element);
        moveTargets.delete(element);
        interrupt(element);
        if (!animate) {
          element.style.removeProperty('opacity');
          return;
        }
        const enterT = select(element)
          .style('opacity', '0')
          .transition()
          .delay(HIDE_TIME_MS + MOVE_TIME_MS)
          .duration(HIDE_TIME_MS)
          .style('opacity', '1');
        watchHelperTransition(element, enterT);
        track(enterT);
      },
      disappear(element) {
        if (!active || disposed) return;
        touched.add(element);
        helperAnimated.delete(element);
        pendingMoves.delete(element);
        moveTargets.delete(element);
        interrupt(element);
        if (!animate) {
          exitingElements.delete(element);
          element.remove();
          return;
        }
        const exitT = select(element)
          .transition()
          .duration(HIDE_TIME_MS)
          .style('opacity', '0')
          .remove();
        exitingElements.set(element, exitT);
        exitT.on('end.exiting interrupt.exiting cancel.exiting', () => {
          if (exitingElements.get(element) === exitT) {
            exitingElements.delete(element);
          }
        });
        track(exitT);
      },
    };
  };

  const emptyResult = (): ChartUpdateResult => ({
    layout: {
      direction: currentConfig.direction ?? 'down',
      size: [0, 0],
      origin: [0, 0],
      nodes: [],
      links: [],
      problems: [],
    },
    finished: Promise.resolve(),
  });

  function update(
    viewState: ViewState,
    options?: ChartUpdateOptions,
  ): ChartUpdateResult {
    return disposed ? emptyResult() : draw(viewState, false, options);
  }

  /**
   * Lays the chart out and draws it. `forceStatic` draws at once, also in an
   * animated chart; otherwise `options.animate` goes before the config.
   */
  function draw(
    viewState: ViewState,
    forceStatic: boolean,
    options?: ChartUpdateOptions,
  ): ChartUpdateResult {
    checkViewState(viewState);
    const measurer = getMeasurer();
    const layout = computeLayout(viewState, {
      ...currentConfig,
      textMeasurer: measurer,
    });
    lastViewState = viewState;

    const theme = resolveChartTheme<TTheme>(currentConfig);
    const schemes = currentConfig.schemes ?? [];
    const activeLayers = getActiveLayers();
    const shouldAnimate =
      !forceStatic &&
      !prefersReducedMotion(doc) &&
      (options?.animate ?? Boolean(currentConfig.animate)) &&
      prevLayout !== null;

    cancelCurrentHelpers?.();
    cancelCurrentHelpers = null;
    // Interrupt any in-flight transitions in place so elements glide from live transforms
    const cutShort = interruptAllTransitions();

    const transitionPromises: Promise<unknown>[] = [];
    const layerPromises: Promise<unknown>[] = [];
    /** Waits for a transition; one that is cut short counts as ended. */
    const track = (transition: { end(): Promise<void> }): void => {
      transitionPromises.push(transition.end().then(noop, noop));
    };
    const touchedByHelpers = new Set<SVGElement>();
    let resolveCancelled!: () => void;
    const cancelledPromise = new Promise<void>((resolve) => {
      resolveCancelled = resolve;
    });
    const animation = createAnimationHelpers(
      shouldAnimate,
      track,
      touchedByHelpers,
      resolveCancelled,
    );

    const shouldUpdateSvgSize =
      currentConfig.updateSvgSize ?? target.localName === 'svg';
    if (shouldUpdateSvgSize) {
      const [width, height] = layout.size;
      // Only what has changed is written: a browser lays the page out and
      // paints the whole chart again when the size of an <svg> is set, also
      // to the size it has (measured in Chromium: about 85 ms for a chart
      // of 1,100 nodes, for a redraw that changes nothing else).
      const setSize = (w: number, h: number): void => {
        if (target.getAttribute('width') !== String(w)) {
          target.setAttribute('width', String(w));
        }
        if (target.getAttribute('height') !== String(h)) {
          target.setAttribute('height', String(h));
        }
      };
      // The size the <svg> has now, if it has one.
      const rawWidth = parseFloat(target.getAttribute('width') ?? '');
      const rawHeight = parseFloat(target.getAttribute('height') ?? '');
      const shownWidth = Number.isFinite(rawWidth) ? rawWidth : width;
      const shownHeight = Number.isFinite(rawHeight) ? rawHeight : height;
      if (shouldAnimate && (width < shownWidth || height < shownHeight)) {
        // A chart that shrinks at once is cut off while its nodes are still
        // at their old places: it keeps room for both layouts until the
        // nodes have moved. (The size is not interpolated; resizing the
        // <svg> on every frame makes the page lay out on every frame.)
        setSize(Math.max(width, shownWidth), Math.max(height, shownHeight));
        track(
          select<Element, unknown>(target)
            .transition(sizeTransitionName)
            .delay(HIDE_TIME_MS)
            .duration(MOVE_TIME_MS)
            .on('end', () => setSize(width, height)),
        );
      } else {
        setSize(width, height);
      }
    }

    // How far the previous update had moved things when this one began.
    const prevProgress = Number(progressProbe.getAttribute(PROGRESS_ATTRIBUTE));

    // Root origin transform on g.topola-<id>
    const originTransform = `translate(${layout.origin[0]}, ${layout.origin[1]})`;
    if (shouldAnimate) {
      if (rootMoving || rootTransform !== originTransform) {
        rootTransform = originTransform;
        rootMoving = true;
        const t = select(rootG)
          .transition()
          .delay(HIDE_TIME_MS)
          .duration(MOVE_TIME_MS)
          .attr('transform', originTransform)
          .on('end.settled', () => {
            rootMoving = false;
          });
        track(t);
      }
    } else if (rootMoving || rootTransform !== originTransform) {
      rootG.setAttribute('transform', originTransform);
      rootTransform = originTransform;
      rootMoving = false;
    }

    // Diff and draw nodes
    const nextNodeIds = new Set(layout.nodes.map((n) => n.id));

    // Exit nodes
    for (const [oldId, oldState] of retainedNodes.entries()) {
      if (!nextNodeIds.has(oldId)) {
        retainedNodes.delete(oldId);
        if (shouldAnimate) {
          for (const item of oldState.marked) {
            if (item.keyboard) {
              item.keyboard = false;
              item.element.removeAttribute('tabindex');
              item.element.removeAttribute('role');
            }
            if (item.ariaLabel !== undefined) {
              item.ariaLabel = undefined;
              item.element.removeAttribute('aria-label');
            }
          }
          oldState.group.style.pointerEvents = 'none';
          animation.disappear(oldState.group);
        } else {
          oldState.group.remove();
        }
      }
    }
    if (!shouldAnimate) {
      // Without animation the chart shows its new state at once.
      for (const element of [...exitingElements.keys()]) {
        interrupt(element);
        element.remove();
      }
      exitingElements.clear();
    }

    // Enter & update nodes
    let enterFrag: DocumentFragment | null = null;
    let anyResizing = false;
    const nodeBuckets = createTransitionBuckets<SVGGElement>();

    for (const node of layout.nodes) {
      const contentSig = nodeContentSignature(node, dataVersion, configVersion);
      const geometry = geometryOf(node);
      let state = retainedNodes.get(node.id);
      const isEnter = !state;
      const targetTransform = `translate(${node.x}, ${node.y})`;

      const nodeClass =
        node.isRoot && node.duplicateOf !== undefined
          ? 'node is-root is-stub'
          : node.isRoot
            ? 'node is-root'
            : node.duplicateOf !== undefined
              ? 'node is-stub'
              : 'node';
      if (!state) {
        const g = doc.createElementNS(SVG_NS, 'g');
        g.setAttribute('class', nodeClass);
        g.setAttribute('data-node-id', node.id);
        g.setAttribute('transform', targetTransform);
        if (!enterFrag) enterFrag = doc.createDocumentFragment();
        enterFrag.appendChild(g);
        state = {
          group: g,
          node,
          contentSignature: '',
          geometry,
          geometryFrom: null,
          marked: [],
          generation: node.generation,
          transform: targetTransform,
          moving: false,
          fading: false,
          hasOpacity: false,
        };
        retainedNodes.set(node.id, state);
        nodeStateByGroup.set(g, state);
      } else {
        if (state.group.getAttribute('class') !== nodeClass) {
          state.group.setAttribute('class', nodeClass);
        }
        state.node = node;
        state.generation = node.generation;
      }

      const { nodePlugin } = currentConfig;
      const sameContent = !isEnter && state.contentSignature === contentSig;

      // The geometry the node shows right now: the one it has, or, if the
      // previous update was resizing it, the one it had reached.
      // A resize that has come to its end shows its target exactly; mixing
      // would be off by rounding.
      const shown =
        state.geometryFrom && prevProgress < 1
          ? mixGeometry(state.geometryFrom, state.geometry, prevProgress)
          : state.geometry;
      // The same for the boxes the node is going to have. A node that shows
      // the new geometry already (most nodes of most updates) starts there.
      const settled = isEnter || sameGeometry(shown, geometry);
      const start = settled ? geometry : mixGeometry(shown, geometry, 0);
      const geometryChanged = !settled && !sameGeometry(start, geometry);
      const resizes = nodePlugin.resizeNode !== undefined;
      let restoreFocus: MarkedElementRecord | undefined;

      // A resize that was interrupted may have left the drawing anywhere
      // between two geometries; the plug-in brings it to the new one.
      const unsettled = state.geometryFrom !== null && prevProgress < 1;

      /** Lets the plug-in bring what it has drawn to the new geometry. */
      const resize = () => {
        nodePlugin.resizeNode?.(state.group, node, {
          direction: layout.direction,
          theme,
          animation,
          instanceId,
          measurer,
        });
      };
      // Whether the node changes its geometry in step with the rest of the
      // chart, starting from the geometry it shows.
      const resizesSmoothly = resizes && geometryChanged && shouldAnimate;
      if (resizesSmoothly) {
        anyResizing = true;
      }

      if (sameContent && resizes) {
        if (geometryChanged || unsettled) {
          // Only the size changed: the plug-in adapts what it has drawn.
          resize();
        }
      } else if (!sameContent || geometryChanged) {
        // Draw the node again. A plug-in that cannot resize may still place
        // boxes with a transform. Remember where each person / family box
        // sits inside the node, so that boxes surviving the redraw (e.g.
        // swapped spouses) glide to their new place instead of jumping.
        const prevTransforms = new Map<string, string>();
        if (shouldAnimate && !isEnter && !resizes) {
          for (const item of state.marked) {
            const transform = item.element.getAttribute('transform');
            if (transform !== null) {
              prevTransforms.set(`${item.kind}:${item.entityId}`, transform);
            }
          }
        }

        if (currentConfig.keyboard && state.group.contains(doc.activeElement)) {
          restoreFocus = state.marked.find(
            (item) => item.element === doc.activeElement,
          );
        }
        while (state.group.firstChild) {
          state.group.removeChild(state.group.firstChild);
        }
        state.marked = [];
        const capturedState = state;
        const mark = (
          kind: 'person' | 'family',
          element: SVGElement,
          entityId: string,
        ): void => {
          capturedState.marked.push({
            element,
            kind,
            entityId,
            restTransform: null,
          });
          markedByElement.set(element, {
            nodeId: node.id,
            state: capturedState,
            kind,
            entityId,
          });
        };
        const helpers: DrawHelpers = {
          ...animation,
          markPerson: (element, personId) => mark('person', element, personId),
          markFamily: (element, familyId) => mark('family', element, familyId),
        };

        // New content that changes size smoothly is drawn at the geometry the
        // old drawing showed, and resized from there.
        currentConfig.nodePlugin.drawNode(
          state.group,
          resizesSmoothly ? { ...node, ...start } : node,
          { direction: layout.direction, theme, helpers, instanceId, measurer },
        );
        state.contentSignature = contentSig;

        if (!resizes) {
          for (const item of state.marked) {
            item.restTransform = item.element.getAttribute('transform');
            const prev = prevTransforms.get(`${item.kind}:${item.entityId}`);
            if (item.restTransform !== null && prev !== undefined) {
              item.element.setAttribute('transform', prev);
            }
          }
        }

        if (resizesSmoothly) {
          resize();
        }
      }
      state.geometryFrom = resizesSmoothly ? start : null;
      state.geometry = geometry;

      // Move person / family boxes that are away from their resting place
      // (after a redraw or an interrupted glide) back to it. A plug-in that
      // resizes its nodes places its boxes itself.
      if (!resizes) {
        for (const item of state.marked) {
          const rest = item.restTransform;
          if (
            rest !== null &&
            item.element.getAttribute('transform') !== rest
          ) {
            animation.move(item.element, { transform: rest });
          }
        }
      }

      // Refresh StyleScheme classes across all surviving & entered marked elements
      refreshMarkedElements(node.id, state, schemes, viewState);
      if (restoreFocus) {
        const focused = restoreFocus;
        state.marked
          .find(
            (item) =>
              item.keyboard &&
              item.kind === focused.kind &&
              item.entityId === focused.entityId,
          )
          ?.element.focus({ preventScroll: true });
      }

      if (isEnter) {
        if (shouldAnimate) {
          state.group.style.opacity = '0';
          state.fading = true;
          state.hasOpacity = true;
          nodeBuckets.entering.push(state.group);
        }
      } else {
        const retainedState = state;
        scheduleRetainedTransition({
          element: retainedState.group,
          state: retainedState,
          animate: shouldAnimate,
          attrName: 'transform',
          currentTarget: retainedState.transform,
          nextTarget: targetTransform,
          setTarget: (v) => {
            retainedState.transform = v;
          },
          buckets: nodeBuckets,
        });
      }
    }

    if (enterFrag) {
      nodesG.appendChild(enterFrag);
    }

    if (anyResizing) {
      progressProbe.setAttribute(PROGRESS_ATTRIBUTE, '0');
      select(progressProbe)
        .transition()
        .delay(HIDE_TIME_MS)
        .duration(MOVE_TIME_MS)
        .attr(PROGRESS_ATTRIBUTE, 1);
    } else if (progressProbe.getAttribute(PROGRESS_ATTRIBUTE) !== '1') {
      progressProbe.setAttribute(PROGRESS_ATTRIBUTE, '1');
    }

    if (shouldAnimate) {
      runTransitionBatch({
        buckets: nodeBuckets,
        attrName: 'transform',
        getAttrValue: (el) => nodeStateByGroup.get(el)!.transform,
        onSettled: (el) => {
          const st = nodeStateByGroup.get(el);
          if (st) {
            st.moving = false;
            st.fading = false;
          }
        },
        track,
      });
    }

    // Render layers (back, links, front)
    const slotContainers = {
      back: layersBackG,
      links: linksG,
      front: layersFrontG,
    } as const;
    const isDefaultLinks = (layer: Layer<TTheme>): boolean =>
      layer.slot === 'links' && layer.id === 'default-links';

    // Remove the sub-groups of layers that have left the config
    const disposeErrors: unknown[] = [];
    for (const slot of ['back', 'links', 'front'] as const) {
      const keep = new Set(
        activeLayers.filter((l) => l.slot === slot).map((l) => l.id),
      );
      for (const [layerId, entry] of layerGroups[slot]) {
        if (!keep.has(layerId)) {
          layerGroups[slot].delete(layerId);
          try {
            entry.layer.dispose?.({ group: entry.group, svgDefs, instanceId });
          } catch (error) {
            disposeErrors.push(error);
          } finally {
            interrupt(entry.group);
            select(entry.group).selectAll('*').interrupt();
            entry.group.remove();
          }
        }
      }
      if (slot === 'links' && !keep.has('default-links')) {
        // The default link layer draws straight into the slot.
        const left = directLinkLayer;
        directLinkLayer = null;
        try {
          left?.dispose?.({ group: linksG, svgDefs, instanceId });
        } catch (error) {
          disposeErrors.push(error);
        } finally {
          const subGroups = new Set<Element>(
            [...layerGroups.links.values()].map((entry) => entry.group),
          );
          for (const child of Array.from(linksG.children)) {
            if (!subGroups.has(child)) {
              interrupt(child);
              select(child).selectAll('*').interrupt();
              child.remove();
            }
          }
        }
      }
    }

    // Every other layer has a sub-group of its own, keyed by layer.id.
    const subGroupOf = (layer: Layer<TTheme>): SVGGElement => {
      const groups = layerGroups[layer.slot];
      let entry = groups.get(layer.id);
      if (!entry) {
        const group = doc.createElementNS(SVG_NS, 'g');
        group.setAttribute('data-layer-id', layer.id);
        slotContainers[layer.slot].appendChild(group);
        entry = { layer, group };
        groups.set(layer.id, entry);
      }
      entry.layer = layer;
      return entry.group;
    };
    const layerTargets = activeLayers.map((layer) => {
      if (isDefaultLinks(layer)) {
        directLinkLayer = layer;
        return { layer, group: linksG };
      }
      return { layer, group: subGroupOf(layer) };
    });

    // The sub-groups of a slot are in the order of the config, so that a
    // later layer paints over an earlier one. A group that something has
    // taken out of the chart is put back.
    for (const slot of ['back', 'links', 'front'] as const) {
      const wanted = layerTargets
        .filter(({ layer }) => layer.slot === slot && !isDefaultLinks(layer))
        .map(({ group }) => group);
      if (wanted.length === 0) continue;
      const wantedSet = new Set<Element>(wanted);
      const present = Array.from(slotContainers[slot].children).filter(
        (child) => wantedSet.has(child),
      );
      if (
        present.length !== wanted.length ||
        present.some((child, i) => child !== wanted[i])
      ) {
        for (const group of wanted) {
          slotContainers[slot].appendChild(group);
        }
      }
    }

    for (const { layer, group: layerGroup } of layerTargets) {
      const res = layer.render({
        group: layerGroup,
        svgDefs,
        instanceId,
        scopeSelector,
        layout,
        prevLayout,
        animate: shouldAnimate,
        theme,
        schemes,
        viewState,
        measurer,
        animation,
      });
      if (res) {
        const p = Promise.resolve(res);
        // Prevent unhandledRejection if this update is superseded before `p` rejects;
        // `Promise.all(layerPromises)` still surfaces the rejection on `finished`.
        p.catch(noop);
        layerPromises.push(p);
      }
    }

    // The default link layer draws straight into the slot, next to the
    // groups of the other link layers. It is painted in the order of the
    // config as well: the groups of the layers before it come before all of
    // its paths, those of the layers after it come after them (it adds new
    // paths at the end).
    const linkTargets = layerTargets.filter(
      ({ layer }) => layer.slot === 'links',
    );
    const defaultAt = linkTargets.findIndex(({ layer }) =>
      isDefaultLinks(layer),
    );
    if (defaultAt !== -1 && linkTargets.length > 1) {
      const under = linkTargets.slice(0, defaultAt).map(({ group }) => group);
      const over = linkTargets
        .slice(defaultAt + 1)
        .filter(({ layer }) => !isDefaultLinks(layer))
        .map(({ group }) => group);
      let first: Element | null = linksG.firstElementChild;
      for (const group of under) {
        if (first !== group) {
          linksG.insertBefore(group, first);
        } else {
          first = first.nextElementSibling;
        }
      }
      let last: Element | null = linksG.lastElementChild;
      for (const group of [...over].reverse()) {
        if (last !== group) {
          linksG.insertBefore(group, last ? last.nextSibling : null);
        } else {
          last = last.previousElementSibling;
        }
      }
    }

    // Render directional [+] / [-] expanders
    const expPromise = renderExpanders({
      container: expandersG,
      nodes: layout.nodes,
      direction: layout.direction,
      enabled: Boolean(currentConfig.expanders),
      animate: shouldAnimate,
      onExpanderClick: forwardExpanderClick,
      keyboard: Boolean(currentConfig.keyboard),
      label: currentConfig.expanderLabel,
    });
    if (expPromise) {
      transitionPromises.push(expPromise);
    }

    // An element whose helper animation the update cut short, and that
    // nobody has animated again, would stay as invisible as it was: it
    // becomes visible along with the rest. Its attributes are left alone;
    // only its owner knows where they belong now.
    for (const element of cutShort) {
      if (
        !touchedByHelpers.has(element) &&
        !exitingElements.has(element) &&
        element.isConnected
      ) {
        animation.move(element, {});
      }
    }

    prevLayout = layout;
    currentConfig.onLayout?.(layout, { animated: shouldAnimate });

    // Layers first: a layer that draws after waiting for something adds
    // transitions until its promise settles (or the update is superseded).
    // Async rejections from `Layer.render()` are surfaced via `finished`.
    const waitForLayers =
      layerPromises.length > 0
        ? Promise.race([
            Promise.all(layerPromises).then(noop),
            cancelledPromise,
          ])
        : Promise.resolve();
    const finished = waitForLayers.then(
      () => Promise.allSettled(transitionPromises).then(noop),
      (err) =>
        Promise.allSettled(transitionPromises).then(() => {
          throw err;
        }),
    );

    if (disposeErrors.length > 0) {
      throw disposeErrors[0];
    }

    return { layout, finished };
  }

  function patchConfig(
    patch: Partial<ChartConfig<TTheme>>,
    viewState?: ViewState,
    options?: ChartUpdateOptions,
  ): ChartUpdateResult | undefined {
    if (disposed) return undefined;
    checkConfig({ ...currentConfig, ...patch });
    if (viewState !== undefined) checkViewState(viewState);
    if ('graph' in patch && patch.graph !== currentConfig.graph) {
      dataVersion++;
    }
    // A field that is mentioned changes the look, also when it is mentioned
    // as `undefined` to put it back to its default.
    if (
      'nodePlugin' in patch ||
      'layers' in patch ||
      'theme' in patch ||
      'direction' in patch
    ) {
      configVersion++;
    }
    const prevSchemes = currentConfig.schemes ?? [];
    currentConfig = { ...currentConfig, ...patch };
    refreshStylesheet();

    const patchKeys = Object.keys(patch);
    const isNonDrawingKey = (k: string): boolean =>
      k === 'animate' ||
      k === 'onPersonClick' ||
      k === 'onFamilyClick' ||
      k === 'onExpanderClick' ||
      k === 'onLayout' ||
      k === 'overrideCss' ||
      k === 'personLabel' ||
      k === 'familyLabel';

    const nextSchemes = currentConfig.schemes ?? [];
    const usesBuiltinDefaultLinks =
      layerGroups.links.size === 0 &&
      (directLinkLayer === null || isBuiltinDefaultLinkLayer(directLinkLayer));
    const prevLinkSchemes = prevSchemes.filter(
      (s) => s.classifyLink !== undefined,
    );
    const nextLinkSchemes = nextSchemes.filter(
      (s) => s.classifyLink !== undefined,
    );
    const linkSchemesChanged =
      prevLinkSchemes.length !== nextLinkSchemes.length ||
      prevLinkSchemes.some((s, i) => s !== nextLinkSchemes[i]);

    // Lightweight fast path for `schemes`-only patches (plus non-drawing keys):
    // stylesheet is already refreshed; re-apply scheme classes on retained
    // nodes (and default links when active) without recomputing layout or
    // interrupting transitions. Custom link layers (e.g. Fancy Tree branches)
    // also use this fast path whenever link-classifying schemes did not change.
    const isSchemesOnlyFastPath =
      viewState === undefined &&
      lastViewState !== null &&
      prevLayout !== null &&
      'schemes' in patch &&
      patchKeys.every((k) => k === 'schemes' || isNonDrawingKey(k)) &&
      (usesBuiltinDefaultLinks || !linkSchemesChanged);

    if (isSchemesOnlyFastPath) {
      for (const [nodeId, state] of retainedNodes.entries()) {
        refreshMarkedElements(nodeId, state, nextSchemes, lastViewState!);
      }
      if (usesBuiltinDefaultLinks) {
        refreshDefaultLinkClasses(
          linksG,
          prevLayout!.links,
          nextSchemes,
          lastViewState!,
        );
      }
      return { layout: prevLayout!, finished: Promise.resolve() };
    }

    // Callbacks, `overrideCss`, labels, and the animation switch do not
    // require recomputing layout or redrawing nodes.
    const changesDrawing = patchKeys.some((k) => !isNonDrawingKey(k));
    const nextViewState = viewState ?? lastViewState;
    if (nextViewState && (viewState || changesDrawing)) {
      return update(nextViewState, options);
    }
    // The chart is not drawn; bring keyboard/aria attributes up to date.
    if (
      'onPersonClick' in patch ||
      'onFamilyClick' in patch ||
      'personLabel' in patch ||
      'familyLabel' in patch
    ) {
      for (const state of retainedNodes.values()) {
        for (const item of state.marked) {
          refreshKeyboardAccess(item, state.node);
        }
      }
    }
    return undefined;
  }

  function setConfig(
    config: ChartConfig<TTheme>,
    viewState?: ViewState,
    options?: ChartUpdateOptions,
  ): ChartUpdateResult | undefined {
    if (disposed) return undefined;
    checkConfig(config);
    if (viewState !== undefined) checkViewState(viewState);
    if (config.graph !== currentConfig.graph) {
      dataVersion++;
    }
    configVersion++;
    currentConfig = { ...config };
    refreshStylesheet();
    const nextViewState = viewState ?? lastViewState;
    return nextViewState ? update(nextViewState, options) : undefined;
  }

  function remeasure(): void {
    if (disposed) return;
    getMeasurer().invalidate?.();
    configVersion++;
    if (lastViewState) {
      // Text changes its size in place (e.g. when a font has loaded), so the
      // chart follows at once instead of gliding to the new sizes.
      draw(lastViewState, true);
    }
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    cancelCurrentHelpers?.();
    cancelCurrentHelpers = null;
    interruptAllTransitions();
    for (const element of [...exitingElements.keys()]) {
      interrupt(element);
    }
    select(rootG).selectAll('*').interrupt();
    if (fontsObj?.removeEventListener) {
      fontsObj.removeEventListener('loadingdone', fontLoadHandler);
    }
    // A layer whose `dispose` throws must not keep the chart in the SVG:
    // everything is taken down first, and the first error is thrown then.
    const errors: unknown[] = [];
    const disposeLayer = (layer: Layer<TTheme>, group: SVGGElement): void => {
      try {
        layer.dispose?.({ group, svgDefs, instanceId });
      } catch (error) {
        errors.push(error);
      }
    };
    for (const groups of Object.values(layerGroups)) {
      for (const { layer, group } of groups.values()) {
        disposeLayer(layer, group);
      }
      groups.clear();
    }
    if (directLinkLayer) {
      disposeLayer(directLinkLayer, linksG);
      directLinkLayer = null;
    }
    retainedNodes.clear();
    exitingElements.clear();
    helperAnimated.clear();
    styleEl.remove();
    rootG.remove();
    if (errors.length > 0) {
      throw errors[0];
    }
  }

  return {
    update,
    patchConfig,
    setConfig,
    remeasure,
    dispose,
  };
}
