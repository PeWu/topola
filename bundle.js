"use strict";
var topola = (() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // node_modules/tree-crawl/dist/tree-crawl.js
  var require_tree_crawl = __commonJS({
    "node_modules/tree-crawl/dist/tree-crawl.js"(exports, module) {
      (function(global, factory) {
        typeof exports === "object" && typeof module !== "undefined" ? module.exports = factory() : typeof define === "function" && define.amd ? define(factory) : global.crawl = factory();
      })(exports, (function() {
        "use strict";
        function Context(flags, cursor) {
          this.flags = flags;
          this.cursor = cursor;
        }
        Context.prototype = {
          skip: function skip() {
            this.flags.skip = true;
          },
          break: function _break() {
            this.flags.break = true;
          },
          remove: function remove2() {
            this.flags.remove = true;
          },
          replace: function replace(node) {
            this.flags.replace = node;
          },
          get parent() {
            return this.cursor.parent;
          },
          get depth() {
            return this.cursor.depth;
          },
          get level() {
            return this.cursor.depth + 1;
          },
          get index() {
            return this.cursor.index;
          }
        };
        function ContextFactory(flags, cursor) {
          return new Context(flags, cursor);
        }
        function Stack(initial) {
          this.xs = [initial];
          this.top = 0;
        }
        Stack.prototype = {
          push: function push(x) {
            this.top++;
            if (this.top < this.xs.length) {
              this.xs[this.top] = x;
            } else {
              this.xs.push(x);
            }
          },
          pushArrayReverse: function pushArrayReverse(xs) {
            for (var i = xs.length - 1; i >= 0; i--) {
              this.push(xs[i]);
            }
          },
          pop: function pop() {
            var x = this.peek();
            this.top--;
            return x;
          },
          peek: function peek() {
            return this.xs[this.top];
          },
          isEmpty: function isEmpty() {
            return -1 === this.top;
          }
        };
        function QueueFactory(initial) {
          return new Stack(initial);
        }
        function DfsCursor() {
          this.depth = 0;
          this.stack = QueueFactory({ node: null, index: -1 });
        }
        DfsCursor.prototype = {
          moveDown: function moveDown(node) {
            this.depth++;
            this.stack.push({ node, index: 0 });
          },
          moveUp: function moveUp() {
            this.depth--;
            this.stack.pop();
          },
          moveNext: function moveNext() {
            this.stack.peek().index++;
          },
          get parent() {
            return this.stack.peek().node;
          },
          get index() {
            return this.stack.peek().index;
          }
        };
        function CursorFactory() {
          return new DfsCursor();
        }
        function Flags() {
          this.break = false;
          this.skip = false;
          this.remove = false;
          this.replace = null;
        }
        Flags.prototype = {
          reset: function reset() {
            this.break = false;
            this.skip = false;
            this.remove = false;
            this.replace = null;
          }
        };
        function FlagsFactory() {
          return new Flags();
        }
        function isNotEmpty(xs) {
          return xs && 0 !== xs.length;
        }
        function dfsPre(root2, iteratee, getChildren) {
          var flags = FlagsFactory();
          var cursor = CursorFactory();
          var context = ContextFactory(flags, cursor);
          var stack = QueueFactory(root2);
          var dummy = Object.assign({}, root2);
          while (!stack.isEmpty()) {
            var node = stack.pop();
            if (node === dummy) {
              cursor.moveUp();
              continue;
            }
            flags.reset();
            iteratee(node, context);
            if (flags.break) break;
            if (flags.remove) continue;
            cursor.moveNext();
            if (!flags.skip) {
              if (flags.replace) {
                node = flags.replace;
              }
              var children2 = getChildren(node);
              if (isNotEmpty(children2)) {
                stack.push(dummy);
                stack.pushArrayReverse(children2);
                cursor.moveDown(node);
              }
            }
          }
        }
        function dfsPost(root2, iteratee, getChildren) {
          var flags = FlagsFactory();
          var cursor = CursorFactory();
          var context = ContextFactory(flags, cursor);
          var stack = QueueFactory(root2);
          var ancestors = QueueFactory(null);
          while (!stack.isEmpty()) {
            var node = stack.peek();
            var parent = ancestors.peek();
            var children2 = getChildren(node);
            flags.reset();
            if (node === parent || !isNotEmpty(children2)) {
              if (node === parent) {
                ancestors.pop();
                cursor.moveUp();
              }
              stack.pop();
              iteratee(node, context);
              if (flags.break) break;
              if (flags.remove) continue;
              cursor.moveNext();
            } else {
              ancestors.push(node);
              cursor.moveDown(node);
              stack.pushArrayReverse(children2);
            }
          }
        }
        var THRESHOLD = 32768;
        function Queue(initial) {
          this.xs = [initial];
          this.top = 0;
          this.maxLength = 0;
        }
        Queue.prototype = {
          enqueue: function enqueue(x) {
            this.xs.push(x);
          },
          enqueueMultiple: function enqueueMultiple(xs) {
            for (var i = 0, len = xs.length; i < len; i++) {
              this.enqueue(xs[i]);
            }
          },
          dequeue: function dequeue() {
            var x = this.peek();
            this.top++;
            if (this.top === THRESHOLD) {
              this.xs = this.xs.slice(this.top);
              this.top = 0;
            }
            return x;
          },
          peek: function peek() {
            return this.xs[this.top];
          },
          isEmpty: function isEmpty() {
            return this.top === this.xs.length;
          }
        };
        function QueueFactory$1(initial) {
          return new Queue(initial);
        }
        function BfsCursor() {
          this.depth = 0;
          this.index = -1;
          this.queue = QueueFactory$1({ node: null, arity: 1 });
          this.levelNodes = 1;
          this.nextLevelNodes = 0;
        }
        BfsCursor.prototype = {
          store: function store(node, arity) {
            this.queue.enqueue({ node, arity });
            this.nextLevelNodes += arity;
          },
          moveNext: function moveNext() {
            this.index++;
          },
          moveForward: function moveForward() {
            this.queue.peek().arity--;
            this.levelNodes--;
            if (0 === this.queue.peek().arity) {
              this.index = 0;
              this.queue.dequeue();
            }
            if (0 === this.levelNodes) {
              this.depth++;
              this.levelNodes = this.nextLevelNodes;
              this.nextLevelNodes = 0;
            }
          },
          get parent() {
            return this.queue.peek().node;
          }
        };
        function CursorFactory$1() {
          return new BfsCursor();
        }
        function bfs(root2, iteratee, getChildren) {
          var flags = FlagsFactory();
          var cursor = CursorFactory$1();
          var context = ContextFactory(flags, cursor);
          var queue = QueueFactory$1(root2);
          while (!queue.isEmpty()) {
            var node = queue.dequeue();
            flags.reset();
            iteratee(node, context);
            if (flags.break) break;
            if (!flags.remove) {
              cursor.moveNext();
              if (flags.replace) {
                node = flags.replace;
              }
              if (!flags.skip) {
                var children2 = getChildren(node);
                if (isNotEmpty(children2)) {
                  queue.enqueueMultiple(children2);
                  cursor.store(node, children2.length);
                }
              }
            }
            cursor.moveForward();
          }
        }
        var defaultGetChildren = function defaultGetChildren2(node) {
          return node.children;
        };
        function crawl(root2, iteratee, options) {
          if (null == root2) return;
          options = options || {};
          var order = options.order || "pre";
          var getChildren = options.getChildren || defaultGetChildren;
          if ("pre" === order) {
            dfsPre(root2, iteratee, getChildren);
          } else if ("post" === order) {
            dfsPost(root2, iteratee, getChildren);
          } else if ("bfs" === order) {
            bfs(root2, iteratee, getChildren);
          }
        }
        return crawl;
      }));
    }
  });

  // node_modules/parse-gedcom/d3ize.js
  var require_d3ize = __commonJS({
    "node_modules/parse-gedcom/d3ize.js"(exports, module) {
      function hasTag(val) {
        return function(node) {
          return node.tag === val;
        };
      }
      function d3ize(tree) {
        var peopleNodes = tree.filter(hasTag("INDI")).map(toNode);
        var families = tree.filter(hasTag("FAM"));
        var familyNodes = families.map(toNode);
        var links = families.reduce(function(memo, family) {
          return memo.concat(familyLinks(family));
        }, []);
        var allNodes = peopleNodes.concat(familyNodes);
        var indexedNodes = allNodes.reduce(function(memo, node, i) {
          memo[node.id] = i;
          return memo;
        }, {});
        links = links.map(idToIndex(indexedNodes));
        return {
          nodes: allNodes,
          links
        };
      }
      function getName(p) {
        if (p.tag === "INDI") {
          var nameNode = (p.tree.filter(hasTag("NAME")) || [])[0];
          if (nameNode) {
            return nameNode.data.replace(/\//g, "");
          } else {
            return "?";
          }
        } else {
          return "Family";
        }
      }
      function toNode(p) {
        p.id = p.pointer;
        p.name = getName(p);
        return p;
      }
      function idToIndex(indexedNodes) {
        return function(link) {
          function getIndexed(id2) {
            return indexedNodes[id2];
          }
          return {
            source: getIndexed(link.source),
            target: getIndexed(link.target)
          };
        };
      }
      function familyLinks(family) {
        var memberLinks = family.tree.filter(function(member) {
          return member.data && member.data[0] === "@";
        }).map(function(member) {
          return {
            source: family.pointer,
            target: member.data
          };
        });
        return memberLinks;
      }
      module.exports = d3ize;
    }
  });

  // node_modules/parse-gedcom/index.js
  var require_parse_gedcom = __commonJS({
    "node_modules/parse-gedcom/index.js"(exports, module) {
      var crawl = require_tree_crawl();
      var lineRe = /\s*(0|[1-9]+[0-9]*) (@[^@]+@ |)([A-Za-z0-9_]+)( [^\n\r]*|)/;
      function parse(input) {
        var start2 = { root: { tree: [] }, level: 0 };
        start2.pointer = start2.root;
        var data = input.split("\n").map(mapLine).filter(function(_) {
          return _;
        }).reduce(buildTree, start2).root;
        crawl(data, cleanUp, { getChildren });
        return data.tree;
        function buildTree(memo, data2) {
          if (data2.level === memo.level) {
            memo.pointer.tree.push(data2);
          } else if (data2.level > memo.level) {
            var up = memo.pointer;
            memo.pointer = memo.pointer.tree[memo.pointer.tree.length - 1];
            memo.pointer.tree.push(data2);
            memo.pointer.up = up;
            memo.level = data2.level;
          } else if (data2.level < memo.level) {
            while (data2.level <= memo.pointer.level && memo.pointer.up) {
              memo.pointer = memo.pointer.up;
            }
            memo.pointer.tree.push(data2);
            memo.level = data2.level;
          }
          return memo;
        }
        function mapLine(data2) {
          var match = data2.match(lineRe);
          if (!match) return null;
          return {
            level: parseInt(match[1], 10),
            pointer: match[2].trim(),
            tag: match[3].trim(),
            data: match[4].trimLeft(),
            tree: []
          };
        }
        function cleanUp(node) {
          delete node.up;
          delete node.level;
        }
        function getChildren(node) {
          return node.tree;
        }
      }
      module.exports.parse = parse;
      module.exports.d3ize = require_d3ize();
    }
  });

  // src/index.ts
  var index_exports = {};
  __export(index_exports, {
    ANIMATION_FADE_MS: () => ANIMATION_FADE_MS,
    ANIMATION_MOVE_MS: () => ANIMATION_MOVE_MS,
    DEFAULT_FANCY_THEME: () => DEFAULT_FANCY_THEME,
    SLOTS: () => SLOTS,
    computeConfidenceMap: () => computeConfidenceMap,
    computeLayout: () => computeLayout,
    createCanvasTextMeasurer: () => createCanvasTextMeasurer,
    createChart: () => createChart,
    createCircleNodePlugin: () => createCircleNodePlugin,
    createCoupleAssembler: () => createCoupleAssembler,
    createDefaultLinkLayer: () => createDefaultLinkLayer,
    createDetailedNodePlugin: () => createDetailedNodePlugin,
    createFancyConfig: () => createFancyConfig,
    createFixedTextMeasurer: () => createFixedTextMeasurer,
    createLinkRouter: () => createLinkRouter,
    createModelGraph: () => createModelGraph,
    createSimpleNodePlugin: () => createSimpleNodePlugin,
    createTextBox: () => createTextBox,
    drawBoxParts: () => drawBoxParts,
    expanderKey: () => expanderKey,
    formatDate: () => formatDate,
    formatDateOrRange: () => formatDateOrRange,
    gedcomEntriesToModel: () => gedcomEntriesToModel,
    gedcomToModel: () => gedcomToModel,
    generationScheme: () => generationScheme,
    isHorizontalDirection: () => isHorizontalDirection,
    normalizeMargin: () => normalizeMargin,
    paletteCss: () => paletteCss,
    parseGedcomDate: () => parseGedcomDate,
    quayScheme: () => quayScheme,
    resizeBoxParts: () => resizeBoxParts,
    sexScheme: () => sexScheme
  });

  // src/core/types.ts
  var ANIMATION_FADE_MS = 200;
  var ANIMATION_MOVE_MS = 500;
  var SLOTS = [
    "indiParents",
    "spouseParents",
    "children"
  ];
  function expanderKey(nodeId, slot) {
    return `${nodeId}:${slot}`;
  }

  // src/core/axes.ts
  function cleanZero(n) {
    return Object.is(n, -0) ? 0 : n;
  }
  function isHorizontalDirection(direction) {
    return direction === "right" || direction === "left";
  }
  function getAlongSign(direction) {
    return direction === "up" || direction === "left" ? -1 : 1;
  }
  function screenSizeToAbstract(width, height, direction) {
    if (isHorizontalDirection(direction)) {
      return { along: width, across: height };
    }
    return { along: height, across: width };
  }
  function projectPoint(pt, direction) {
    const sign = getAlongSign(direction);
    if (isHorizontalDirection(direction)) {
      return {
        x: cleanZero(pt.along * sign),
        y: cleanZero(pt.across)
      };
    }
    return {
      x: cleanZero(pt.across),
      y: cleanZero(pt.along * sign)
    };
  }
  function projectIntervals(alongMin, alongMax, acrossMin, acrossMax, direction) {
    const sign = getAlongSign(direction);
    const projAlongMin = sign === 1 ? alongMin : -alongMax;
    const projAlongMax = sign === 1 ? alongMax : -alongMin;
    const alongSpan = Math.max(0, projAlongMax - projAlongMin);
    const acrossSpan = Math.max(0, acrossMax - acrossMin);
    if (isHorizontalDirection(direction)) {
      return {
        x: cleanZero(projAlongMin),
        y: cleanZero(acrossMin),
        width: cleanZero(alongSpan),
        height: cleanZero(acrossSpan)
      };
    }
    return {
      x: cleanZero(acrossMin),
      y: cleanZero(projAlongMin),
      width: cleanZero(acrossSpan),
      height: cleanZero(alongSpan)
    };
  }
  function projectExtents(extents, direction) {
    return projectIntervals(
      -extents.alongBefore,
      extents.alongAfter,
      -extents.acrossBefore,
      extents.acrossAfter,
      direction
    );
  }
  function projectRegion(region, direction) {
    const box = projectIntervals(
      region.y,
      region.y + region.height,
      region.x,
      region.x + region.width,
      direction
    );
    return {
      kind: region.kind,
      id: region.id,
      ...box
    };
  }

  // src/core/text-measurer.ts
  var MAX_CACHE_ENTRIES = 2e5;
  function toCssFontString(font) {
    const style = font.fontStyle ?? "normal";
    const weight = font.fontWeight ?? "normal";
    return `${style} ${weight} ${font.fontSize}px ${font.fontFamily}`;
  }
  function createFixedTextMeasurer(charWidthFactor = 0.6) {
    return {
      measureWidth(text, font) {
        if (!text) return 0;
        const weightMultiplier = font.fontWeight === "bold" || typeof font.fontWeight === "number" && font.fontWeight >= 600 ? 1.05 : 1;
        return Math.ceil(
          Array.from(text).length * font.fontSize * charWidthFactor * weightMultiplier
        );
      }
    };
  }
  var fallbackMeasurer = createFixedTextMeasurer();
  function createCanvasTextMeasurer(doc = typeof document === "undefined" ? void 0 : document) {
    const cache = /* @__PURE__ */ new Map();
    let ctx2d;
    const getContext = () => {
      if (ctx2d !== void 0) return ctx2d;
      if (!doc) {
        ctx2d = null;
        return null;
      }
      try {
        const canvas = doc.createElement("canvas");
        ctx2d = canvas.getContext("2d");
      } catch {
        ctx2d = null;
      }
      return ctx2d;
    };
    return {
      measureWidth(text, font) {
        if (!text) return 0;
        const cssFont = toCssFontString(font);
        const cacheKey = `${cssFont}\0${text}`;
        const cached = cache.get(cacheKey);
        if (cached !== void 0) {
          return cached;
        }
        const ctx = getContext();
        if (!ctx) {
          return fallbackMeasurer.measureWidth(text, font);
        }
        ctx.font = cssFont;
        const metrics = ctx.measureText(text);
        const bboxSpan = typeof metrics.actualBoundingBoxLeft === "number" && typeof metrics.actualBoundingBoxRight === "number" ? metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight : 0;
        const width = Math.ceil(Math.max(metrics.width, bboxSpan));
        let fontReady = true;
        if (doc?.fonts?.check) {
          try {
            fontReady = doc.fonts.check(cssFont, text);
          } catch {
            fontReady = true;
          }
        }
        if (fontReady) {
          if (cache.size >= MAX_CACHE_ENTRIES) {
            const oldest = cache.keys().next();
            if (!oldest.done) cache.delete(oldest.value);
          }
          cache.set(cacheKey, width);
        }
        return width;
      },
      invalidate() {
        cache.clear();
      }
    };
  }

  // src/core/id-generator.ts
  var IdGenerator = class {
    counts = /* @__PURE__ */ new Map();
    issued;
    /** `reserved` ids are never issued, e.g. the ids of another generator. */
    constructor(reserved) {
      this.issued = new Set(reserved);
    }
    /**
     * Returns an id that was not issued before: `id` itself the first time, then
     * `id:1`, `id:2` and so on.
     */
    getId(id2) {
      let count3 = this.counts.get(id2) ?? 0;
      let candidate = count3 === 0 ? id2 : `${id2}:${count3}`;
      while (this.issued.has(candidate)) {
        count3++;
        candidate = `${id2}:${count3}`;
      }
      this.counts.set(id2, count3 + 1);
      this.issued.add(candidate);
      return candidate;
    }
  };

  // node_modules/d3-flextree/node_modules/d3-hierarchy/src/hierarchy/count.js
  function count(node) {
    var sum = 0, children2 = node.children, i = children2 && children2.length;
    if (!i) sum = 1;
    else while (--i >= 0) sum += children2[i].value;
    node.value = sum;
  }
  function count_default() {
    return this.eachAfter(count);
  }

  // node_modules/d3-flextree/node_modules/d3-hierarchy/src/hierarchy/each.js
  function each_default(callback) {
    var node = this, current, next = [node], children2, i, n;
    do {
      current = next.reverse(), next = [];
      while (node = current.pop()) {
        callback(node), children2 = node.children;
        if (children2) for (i = 0, n = children2.length; i < n; ++i) {
          next.push(children2[i]);
        }
      }
    } while (next.length);
    return this;
  }

  // node_modules/d3-flextree/node_modules/d3-hierarchy/src/hierarchy/eachBefore.js
  function eachBefore_default(callback) {
    var node = this, nodes = [node], children2, i;
    while (node = nodes.pop()) {
      callback(node), children2 = node.children;
      if (children2) for (i = children2.length - 1; i >= 0; --i) {
        nodes.push(children2[i]);
      }
    }
    return this;
  }

  // node_modules/d3-flextree/node_modules/d3-hierarchy/src/hierarchy/eachAfter.js
  function eachAfter_default(callback) {
    var node = this, nodes = [node], next = [], children2, i, n;
    while (node = nodes.pop()) {
      next.push(node), children2 = node.children;
      if (children2) for (i = 0, n = children2.length; i < n; ++i) {
        nodes.push(children2[i]);
      }
    }
    while (node = next.pop()) {
      callback(node);
    }
    return this;
  }

  // node_modules/d3-flextree/node_modules/d3-hierarchy/src/hierarchy/sum.js
  function sum_default(value) {
    return this.eachAfter(function(node) {
      var sum = +value(node.data) || 0, children2 = node.children, i = children2 && children2.length;
      while (--i >= 0) sum += children2[i].value;
      node.value = sum;
    });
  }

  // node_modules/d3-flextree/node_modules/d3-hierarchy/src/hierarchy/sort.js
  function sort_default(compare) {
    return this.eachBefore(function(node) {
      if (node.children) {
        node.children.sort(compare);
      }
    });
  }

  // node_modules/d3-flextree/node_modules/d3-hierarchy/src/hierarchy/path.js
  function path_default(end) {
    var start2 = this, ancestor = leastCommonAncestor(start2, end), nodes = [start2];
    while (start2 !== ancestor) {
      start2 = start2.parent;
      nodes.push(start2);
    }
    var k = nodes.length;
    while (end !== ancestor) {
      nodes.splice(k, 0, end);
      end = end.parent;
    }
    return nodes;
  }
  function leastCommonAncestor(a, b) {
    if (a === b) return a;
    var aNodes = a.ancestors(), bNodes = b.ancestors(), c = null;
    a = aNodes.pop();
    b = bNodes.pop();
    while (a === b) {
      c = a;
      a = aNodes.pop();
      b = bNodes.pop();
    }
    return c;
  }

  // node_modules/d3-flextree/node_modules/d3-hierarchy/src/hierarchy/ancestors.js
  function ancestors_default() {
    var node = this, nodes = [node];
    while (node = node.parent) {
      nodes.push(node);
    }
    return nodes;
  }

  // node_modules/d3-flextree/node_modules/d3-hierarchy/src/hierarchy/descendants.js
  function descendants_default() {
    var nodes = [];
    this.each(function(node) {
      nodes.push(node);
    });
    return nodes;
  }

  // node_modules/d3-flextree/node_modules/d3-hierarchy/src/hierarchy/leaves.js
  function leaves_default() {
    var leaves = [];
    this.eachBefore(function(node) {
      if (!node.children) {
        leaves.push(node);
      }
    });
    return leaves;
  }

  // node_modules/d3-flextree/node_modules/d3-hierarchy/src/hierarchy/links.js
  function links_default() {
    var root2 = this, links = [];
    root2.each(function(node) {
      if (node !== root2) {
        links.push({ source: node.parent, target: node });
      }
    });
    return links;
  }

  // node_modules/d3-flextree/node_modules/d3-hierarchy/src/hierarchy/index.js
  function hierarchy(data, children2) {
    var root2 = new Node(data), valued = +data.value && (root2.value = data.value), node, nodes = [root2], child, childs, i, n;
    if (children2 == null) children2 = defaultChildren;
    while (node = nodes.pop()) {
      if (valued) node.value = +node.data.value;
      if ((childs = children2(node.data)) && (n = childs.length)) {
        node.children = new Array(n);
        for (i = n - 1; i >= 0; --i) {
          nodes.push(child = node.children[i] = new Node(childs[i]));
          child.parent = node;
          child.depth = node.depth + 1;
        }
      }
    }
    return root2.eachBefore(computeHeight);
  }
  function node_copy() {
    return hierarchy(this).eachBefore(copyData);
  }
  function defaultChildren(d) {
    return d.children;
  }
  function copyData(node) {
    node.data = node.data.data;
  }
  function computeHeight(node) {
    var height = 0;
    do
      node.height = height;
    while ((node = node.parent) && node.height < ++height);
  }
  function Node(data) {
    this.data = data;
    this.depth = this.height = 0;
    this.parent = null;
  }
  Node.prototype = hierarchy.prototype = {
    constructor: Node,
    count: count_default,
    each: each_default,
    eachAfter: eachAfter_default,
    eachBefore: eachBefore_default,
    sum: sum_default,
    sort: sort_default,
    path: path_default,
    ancestors: ancestors_default,
    descendants: descendants_default,
    leaves: leaves_default,
    links: links_default,
    copy: node_copy
  };

  // node_modules/d3-flextree/package.json
  var package_default = {
    name: "d3-flextree",
    version: "2.1.2",
    main: "build/d3-flextree.js",
    module: "index",
    "jsnext:main": "index",
    author: {
      name: "Chris Maloney",
      url: "http://chrismaloney.org"
    },
    description: "Flexible tree layout algorithm that allows for variable node sizes.",
    keywords: [
      "d3",
      "d3-module",
      "layout",
      "tree",
      "hierarchy",
      "d3-hierarchy",
      "plugin",
      "d3-plugin",
      "infovis",
      "visualization",
      "2d"
    ],
    homepage: "https://github.com/klortho/d3-flextree",
    license: "WTFPL",
    repository: {
      type: "git",
      url: "https://github.com/klortho/d3-flextree.git"
    },
    scripts: {
      clean: "rm -rf build demo test",
      "build:demo": "rollup -c --environment BUILD:demo",
      "build:dev": "rollup -c --environment BUILD:dev",
      "build:prod": "rollup -c --environment BUILD:prod",
      "build:test": "rollup -c --environment BUILD:test",
      build: "rollup -c",
      lint: "eslint index.js src",
      "test:main": "node test/bundle.js",
      "test:browser": "node test/browser-tests.js",
      test: "npm-run-all test:*",
      prepare: "npm-run-all clean build lint test"
    },
    dependencies: {
      "d3-hierarchy": "^1.1.5"
    },
    devDependencies: {
      "babel-plugin-external-helpers": "^6.22.0",
      "babel-preset-es2015-rollup": "^3.0.0",
      d3: "^4.13.0",
      "d3-selection-multi": "^1.0.1",
      eslint: "^4.19.1",
      jsdom: "^11.6.2",
      "npm-run-all": "^4.1.2",
      rollup: "^0.55.3",
      "rollup-plugin-babel": "^2.7.1",
      "rollup-plugin-commonjs": "^8.0.2",
      "rollup-plugin-copy": "^0.2.3",
      "rollup-plugin-json": "^2.3.0",
      "rollup-plugin-node-resolve": "^3.0.2",
      "rollup-plugin-uglify": "^3.0.0",
      "uglify-es": "^3.3.9"
    }
  };

  // node_modules/d3-flextree/src/flextree.js
  var { version } = package_default;
  var defaults = Object.freeze({
    children: (data) => data.children,
    nodeSize: (node) => node.data.size,
    spacing: 0
  });
  function flextree(options) {
    const opts = Object.assign({}, defaults, options);
    function accessor(name) {
      const opt = opts[name];
      return typeof opt === "function" ? opt : () => opt;
    }
    function layout(tree) {
      const wtree = wrap(getWrapper(), tree, (node) => node.children);
      wtree.update();
      return wtree.data;
    }
    function getFlexNode() {
      const nodeSize = accessor("nodeSize");
      const spacing = accessor("spacing");
      return class FlexNode extends hierarchy.prototype.constructor {
        constructor(data) {
          super(data);
        }
        copy() {
          const c = wrap(this.constructor, this, (node) => node.children);
          c.each((node) => node.data = node.data.data);
          return c;
        }
        get size() {
          return nodeSize(this);
        }
        spacing(oNode) {
          return spacing(this, oNode);
        }
        get nodes() {
          return this.descendants();
        }
        get xSize() {
          return this.size[0];
        }
        get ySize() {
          return this.size[1];
        }
        get top() {
          return this.y;
        }
        get bottom() {
          return this.y + this.ySize;
        }
        get left() {
          return this.x - this.xSize / 2;
        }
        get right() {
          return this.x + this.xSize / 2;
        }
        get root() {
          const ancs = this.ancestors();
          return ancs[ancs.length - 1];
        }
        get numChildren() {
          return this.hasChildren ? this.children.length : 0;
        }
        get hasChildren() {
          return !this.noChildren;
        }
        get noChildren() {
          return this.children === null;
        }
        get firstChild() {
          return this.hasChildren ? this.children[0] : null;
        }
        get lastChild() {
          return this.hasChildren ? this.children[this.numChildren - 1] : null;
        }
        get extents() {
          return (this.children || []).reduce(
            (acc, kid) => FlexNode.maxExtents(acc, kid.extents),
            this.nodeExtents
          );
        }
        get nodeExtents() {
          return {
            top: this.top,
            bottom: this.bottom,
            left: this.left,
            right: this.right
          };
        }
        static maxExtents(e0, e1) {
          return {
            top: Math.min(e0.top, e1.top),
            bottom: Math.max(e0.bottom, e1.bottom),
            left: Math.min(e0.left, e1.left),
            right: Math.max(e0.right, e1.right)
          };
        }
      };
    }
    function getWrapper() {
      const FlexNode = getFlexNode();
      const nodeSize = accessor("nodeSize");
      const spacing = accessor("spacing");
      return class extends FlexNode {
        constructor(data) {
          super(data);
          Object.assign(this, {
            x: 0,
            y: 0,
            relX: 0,
            prelim: 0,
            shift: 0,
            change: 0,
            lExt: this,
            lExtRelX: 0,
            lThr: null,
            rExt: this,
            rExtRelX: 0,
            rThr: null
          });
        }
        get size() {
          return nodeSize(this.data);
        }
        spacing(oNode) {
          return spacing(this.data, oNode.data);
        }
        get x() {
          return this.data.x;
        }
        set x(v) {
          this.data.x = v;
        }
        get y() {
          return this.data.y;
        }
        set y(v) {
          this.data.y = v;
        }
        update() {
          layoutChildren(this);
          resolveX(this);
          return this;
        }
      };
    }
    function wrap(FlexClass, treeData, children2) {
      const _wrap = (data, parent) => {
        const node = new FlexClass(data);
        Object.assign(node, {
          parent,
          depth: parent === null ? 0 : parent.depth + 1,
          height: 0,
          length: 1
        });
        const kidsData = children2(data) || [];
        node.children = kidsData.length === 0 ? null : kidsData.map((kd) => _wrap(kd, node));
        if (node.children) {
          Object.assign(node, node.children.reduce(
            (hl, kid) => ({
              height: Math.max(hl.height, kid.height + 1),
              length: hl.length + kid.length
            }),
            node
          ));
        }
        return node;
      };
      return _wrap(treeData, null);
    }
    Object.assign(layout, {
      nodeSize(arg) {
        return arguments.length ? (opts.nodeSize = arg, layout) : opts.nodeSize;
      },
      spacing(arg) {
        return arguments.length ? (opts.spacing = arg, layout) : opts.spacing;
      },
      children(arg) {
        return arguments.length ? (opts.children = arg, layout) : opts.children;
      },
      hierarchy(treeData, children2) {
        const kids = typeof children2 === "undefined" ? opts.children : children2;
        return wrap(getFlexNode(), treeData, kids);
      },
      dump(tree) {
        const nodeSize = accessor("nodeSize");
        const _dump = (i0) => (node) => {
          const i1 = i0 + "  ";
          const i2 = i0 + "    ";
          const { x, y } = node;
          const size = nodeSize(node);
          const kids = node.children || [];
          const kdumps = kids.length === 0 ? " " : `,${i1}children: [${i2}${kids.map(_dump(i2)).join(i2)}${i1}],${i0}`;
          return `{ size: [${size.join(", ")}],${i1}x: ${x}, y: ${y}${kdumps}},`;
        };
        return _dump("\n")(tree);
      }
    });
    return layout;
  }
  flextree.version = version;
  var layoutChildren = (w, y = 0) => {
    w.y = y;
    (w.children || []).reduce((acc, kid) => {
      const [i, lastLows] = acc;
      layoutChildren(kid, w.y + w.ySize);
      const lowY = (i === 0 ? kid.lExt : kid.rExt).bottom;
      if (i !== 0) separate(w, i, lastLows);
      const lows = updateLows(lowY, i, lastLows);
      return [i + 1, lows];
    }, [0, null]);
    shiftChange(w);
    positionRoot(w);
    return w;
  };
  var resolveX = (w, prevSum, parentX) => {
    if (typeof prevSum === "undefined") {
      prevSum = -w.relX - w.prelim;
      parentX = 0;
    }
    const sum = prevSum + w.relX;
    w.relX = sum + w.prelim - parentX;
    w.prelim = 0;
    w.x = parentX + w.relX;
    (w.children || []).forEach((k) => resolveX(k, sum, w.x));
    return w;
  };
  var shiftChange = (w) => {
    (w.children || []).reduce((acc, child) => {
      const [lastShiftSum, lastChangeSum] = acc;
      const shiftSum = lastShiftSum + child.shift;
      const changeSum = lastChangeSum + shiftSum + child.change;
      child.relX += changeSum;
      return [shiftSum, changeSum];
    }, [0, 0]);
  };
  var separate = (w, i, lows) => {
    const lSib = w.children[i - 1];
    const curSubtree = w.children[i];
    let rContour = lSib;
    let rSumMods = lSib.relX;
    let lContour = curSubtree;
    let lSumMods = curSubtree.relX;
    let isFirst = true;
    while (rContour && lContour) {
      if (rContour.bottom > lows.lowY) lows = lows.next;
      const dist = rSumMods + rContour.prelim - (lSumMods + lContour.prelim) + rContour.xSize / 2 + lContour.xSize / 2 + rContour.spacing(lContour);
      if (dist > 0 || dist < 0 && isFirst) {
        lSumMods += dist;
        moveSubtree(curSubtree, dist);
        distributeExtra(w, i, lows.index, dist);
      }
      isFirst = false;
      const rightBottom = rContour.bottom;
      const leftBottom = lContour.bottom;
      if (rightBottom <= leftBottom) {
        rContour = nextRContour(rContour);
        if (rContour) rSumMods += rContour.relX;
      }
      if (rightBottom >= leftBottom) {
        lContour = nextLContour(lContour);
        if (lContour) lSumMods += lContour.relX;
      }
    }
    if (!rContour && lContour) setLThr(w, i, lContour, lSumMods);
    else if (rContour && !lContour) setRThr(w, i, rContour, rSumMods);
  };
  var moveSubtree = (subtree, distance) => {
    subtree.relX += distance;
    subtree.lExtRelX += distance;
    subtree.rExtRelX += distance;
  };
  var distributeExtra = (w, curSubtreeI, leftSibI, dist) => {
    const curSubtree = w.children[curSubtreeI];
    const n = curSubtreeI - leftSibI;
    if (n > 1) {
      const delta = dist / n;
      w.children[leftSibI + 1].shift += delta;
      curSubtree.shift -= delta;
      curSubtree.change -= dist - delta;
    }
  };
  var nextLContour = (w) => {
    return w.hasChildren ? w.firstChild : w.lThr;
  };
  var nextRContour = (w) => {
    return w.hasChildren ? w.lastChild : w.rThr;
  };
  var setLThr = (w, i, lContour, lSumMods) => {
    const firstChild = w.firstChild;
    const lExt = firstChild.lExt;
    const curSubtree = w.children[i];
    lExt.lThr = lContour;
    const diff = lSumMods - lContour.relX - firstChild.lExtRelX;
    lExt.relX += diff;
    lExt.prelim -= diff;
    firstChild.lExt = curSubtree.lExt;
    firstChild.lExtRelX = curSubtree.lExtRelX;
  };
  var setRThr = (w, i, rContour, rSumMods) => {
    const curSubtree = w.children[i];
    const rExt = curSubtree.rExt;
    const lSib = w.children[i - 1];
    rExt.rThr = rContour;
    const diff = rSumMods - rContour.relX - curSubtree.rExtRelX;
    rExt.relX += diff;
    rExt.prelim -= diff;
    curSubtree.rExt = lSib.rExt;
    curSubtree.rExtRelX = lSib.rExtRelX;
  };
  var positionRoot = (w) => {
    if (w.hasChildren) {
      const k0 = w.firstChild;
      const kf = w.lastChild;
      const prelim = (k0.prelim + k0.relX - k0.xSize / 2 + kf.relX + kf.prelim + kf.xSize / 2) / 2;
      Object.assign(w, {
        prelim,
        lExt: k0.lExt,
        lExtRelX: k0.lExtRelX,
        rExt: kf.rExt,
        rExtRelX: kf.rExtRelX
      });
    }
  };
  var updateLows = (lowY, index, lastLows) => {
    while (lastLows !== null && lowY >= lastLows.lowY)
      lastLows = lastLows.next;
    return {
      lowY,
      index,
      next: lastLows
    };
  };

  // node_modules/d3-hierarchy/src/hierarchy/count.js
  function count2(node) {
    var sum = 0, children2 = node.children, i = children2 && children2.length;
    if (!i) sum = 1;
    else while (--i >= 0) sum += children2[i].value;
    node.value = sum;
  }
  function count_default2() {
    return this.eachAfter(count2);
  }

  // node_modules/d3-hierarchy/src/hierarchy/each.js
  function each_default2(callback, that) {
    let index = -1;
    for (const node of this) {
      callback.call(that, node, ++index, this);
    }
    return this;
  }

  // node_modules/d3-hierarchy/src/hierarchy/eachBefore.js
  function eachBefore_default2(callback, that) {
    var node = this, nodes = [node], children2, i, index = -1;
    while (node = nodes.pop()) {
      callback.call(that, node, ++index, this);
      if (children2 = node.children) {
        for (i = children2.length - 1; i >= 0; --i) {
          nodes.push(children2[i]);
        }
      }
    }
    return this;
  }

  // node_modules/d3-hierarchy/src/hierarchy/eachAfter.js
  function eachAfter_default2(callback, that) {
    var node = this, nodes = [node], next = [], children2, i, n, index = -1;
    while (node = nodes.pop()) {
      next.push(node);
      if (children2 = node.children) {
        for (i = 0, n = children2.length; i < n; ++i) {
          nodes.push(children2[i]);
        }
      }
    }
    while (node = next.pop()) {
      callback.call(that, node, ++index, this);
    }
    return this;
  }

  // node_modules/d3-hierarchy/src/hierarchy/find.js
  function find_default(callback, that) {
    let index = -1;
    for (const node of this) {
      if (callback.call(that, node, ++index, this)) {
        return node;
      }
    }
  }

  // node_modules/d3-hierarchy/src/hierarchy/sum.js
  function sum_default2(value) {
    return this.eachAfter(function(node) {
      var sum = +value(node.data) || 0, children2 = node.children, i = children2 && children2.length;
      while (--i >= 0) sum += children2[i].value;
      node.value = sum;
    });
  }

  // node_modules/d3-hierarchy/src/hierarchy/sort.js
  function sort_default2(compare) {
    return this.eachBefore(function(node) {
      if (node.children) {
        node.children.sort(compare);
      }
    });
  }

  // node_modules/d3-hierarchy/src/hierarchy/path.js
  function path_default2(end) {
    var start2 = this, ancestor = leastCommonAncestor2(start2, end), nodes = [start2];
    while (start2 !== ancestor) {
      start2 = start2.parent;
      nodes.push(start2);
    }
    var k = nodes.length;
    while (end !== ancestor) {
      nodes.splice(k, 0, end);
      end = end.parent;
    }
    return nodes;
  }
  function leastCommonAncestor2(a, b) {
    if (a === b) return a;
    var aNodes = a.ancestors(), bNodes = b.ancestors(), c = null;
    a = aNodes.pop();
    b = bNodes.pop();
    while (a === b) {
      c = a;
      a = aNodes.pop();
      b = bNodes.pop();
    }
    return c;
  }

  // node_modules/d3-hierarchy/src/hierarchy/ancestors.js
  function ancestors_default2() {
    var node = this, nodes = [node];
    while (node = node.parent) {
      nodes.push(node);
    }
    return nodes;
  }

  // node_modules/d3-hierarchy/src/hierarchy/descendants.js
  function descendants_default2() {
    return Array.from(this);
  }

  // node_modules/d3-hierarchy/src/hierarchy/leaves.js
  function leaves_default2() {
    var leaves = [];
    this.eachBefore(function(node) {
      if (!node.children) {
        leaves.push(node);
      }
    });
    return leaves;
  }

  // node_modules/d3-hierarchy/src/hierarchy/links.js
  function links_default2() {
    var root2 = this, links = [];
    root2.each(function(node) {
      if (node !== root2) {
        links.push({ source: node.parent, target: node });
      }
    });
    return links;
  }

  // node_modules/d3-hierarchy/src/hierarchy/iterator.js
  function* iterator_default() {
    var node = this, current, next = [node], children2, i, n;
    do {
      current = next.reverse(), next = [];
      while (node = current.pop()) {
        yield node;
        if (children2 = node.children) {
          for (i = 0, n = children2.length; i < n; ++i) {
            next.push(children2[i]);
          }
        }
      }
    } while (next.length);
  }

  // node_modules/d3-hierarchy/src/hierarchy/index.js
  function hierarchy2(data, children2) {
    if (data instanceof Map) {
      data = [void 0, data];
      if (children2 === void 0) children2 = mapChildren;
    } else if (children2 === void 0) {
      children2 = objectChildren;
    }
    var root2 = new Node2(data), node, nodes = [root2], child, childs, i, n;
    while (node = nodes.pop()) {
      if ((childs = children2(node.data)) && (n = (childs = Array.from(childs)).length)) {
        node.children = childs;
        for (i = n - 1; i >= 0; --i) {
          nodes.push(child = childs[i] = new Node2(childs[i]));
          child.parent = node;
          child.depth = node.depth + 1;
        }
      }
    }
    return root2.eachBefore(computeHeight2);
  }
  function node_copy2() {
    return hierarchy2(this).eachBefore(copyData2);
  }
  function objectChildren(d) {
    return d.children;
  }
  function mapChildren(d) {
    return Array.isArray(d) ? d[1] : null;
  }
  function copyData2(node) {
    if (node.data.value !== void 0) node.value = node.data.value;
    node.data = node.data.data;
  }
  function computeHeight2(node) {
    var height = 0;
    do
      node.height = height;
    while ((node = node.parent) && node.height < ++height);
  }
  function Node2(data) {
    this.data = data;
    this.depth = this.height = 0;
    this.parent = null;
  }
  Node2.prototype = hierarchy2.prototype = {
    constructor: Node2,
    count: count_default2,
    each: each_default2,
    eachAfter: eachAfter_default2,
    eachBefore: eachBefore_default2,
    find: find_default,
    sum: sum_default2,
    sort: sort_default2,
    path: path_default2,
    ancestors: ancestors_default2,
    descendants: descendants_default2,
    leaves: leaves_default2,
    links: links_default2,
    copy: node_copy2,
    [Symbol.iterator]: iterator_default
  };

  // src/core/tidy-tree.ts
  var ZERO_EXTENTS = Object.freeze({
    alongBefore: 0,
    alongAfter: 0,
    acrossBefore: 0,
    acrossAfter: 0
  });
  var EMPTY_MEASURED_NODE = Object.freeze({
    extents: ZERO_EXTENTS,
    anchors: Object.freeze({
      indiParents: Object.freeze({ along: 0, across: 0 }),
      spouseParents: Object.freeze({ along: 0, across: 0 }),
      children: Object.freeze({ along: 0, across: 0 })
    }),
    regions: Object.freeze([])
  });
  function finiteOrZero(n) {
    return Number.isFinite(n) ? n : 0;
  }
  function isFinitePoint(pt) {
    return pt != null && typeof pt === "object" && typeof pt.along === "number" && Number.isFinite(pt.along) && typeof pt.across === "number" && Number.isFinite(pt.across);
  }
  function sanitizeMeasuredNode(m) {
    if (!m || typeof m !== "object") return EMPTY_MEASURED_NODE;
    const rawExt = m.extents;
    const rawAnchors = m.anchors;
    const rawExp = m.expanderAnchors;
    const rawRegions = m.regions;
    const extClean = rawExt != null && typeof rawExt === "object" && Number.isFinite(rawExt.alongBefore) && Number.isFinite(rawExt.alongAfter) && Number.isFinite(rawExt.acrossBefore) && Number.isFinite(rawExt.acrossAfter);
    const anchorsClean = rawAnchors != null && typeof rawAnchors === "object" && SLOTS.every((slot) => isFinitePoint(rawAnchors[slot]));
    const expClean = rawExp === void 0 || rawExp != null && typeof rawExp === "object" && SLOTS.every(
      (slot) => rawExp[slot] === void 0 || isFinitePoint(rawExp[slot])
    );
    const regionsClean = Array.isArray(rawRegions) && rawRegions.every(
      (r) => r != null && typeof r === "object" && Number.isFinite(r.x) && Number.isFinite(r.y) && Number.isFinite(r.width) && r.width >= 0 && Number.isFinite(r.height) && r.height >= 0
    );
    if (extClean && anchorsClean && expClean && regionsClean) {
      return m;
    }
    const extents = extClean ? rawExt : {
      alongBefore: finiteOrZero(rawExt?.alongBefore ?? 0),
      alongAfter: finiteOrZero(rawExt?.alongAfter ?? 0),
      acrossBefore: finiteOrZero(rawExt?.acrossBefore ?? 0),
      acrossAfter: finiteOrZero(rawExt?.acrossAfter ?? 0)
    };
    const anchors = {};
    for (const slot of SLOTS) {
      const a = rawAnchors?.[slot];
      anchors[slot] = a != null && isFinitePoint(a) ? a : {
        along: finiteOrZero(a?.along ?? 0),
        across: finiteOrZero(a?.across ?? 0)
      };
    }
    let expanderAnchors;
    if (rawExp && typeof rawExp === "object") {
      expanderAnchors = {};
      for (const slot of SLOTS) {
        const ea = rawExp[slot];
        if (ea !== void 0 && ea !== null && typeof ea === "object") {
          expanderAnchors[slot] = isFinitePoint(ea) ? ea : {
            along: finiteOrZero(ea.along),
            across: finiteOrZero(ea.across)
          };
        }
      }
    }
    const regions = [];
    if (Array.isArray(rawRegions)) {
      for (const r of rawRegions) {
        if (!r || typeof r !== "object") continue;
        regions.push({
          kind: r.kind,
          id: r.id,
          x: finiteOrZero(r.x),
          y: finiteOrZero(r.y),
          width: Math.max(0, finiteOrZero(r.width)),
          height: Math.max(0, finiteOrZero(r.height))
        });
      }
    }
    return {
      extents,
      anchors,
      ...expanderAnchors !== void 0 ? { expanderAnchors } : {},
      regions
    };
  }
  function sanitizeMeasuredNodes(measured) {
    if (!measured || typeof measured.entries !== "function") {
      return /* @__PURE__ */ new Map();
    }
    let sanitized = null;
    for (const [id2, m] of measured.entries()) {
      const clean = sanitizeMeasuredNode(m);
      if (clean !== m && !sanitized) {
        sanitized = /* @__PURE__ */ new Map();
        for (const [prevId, prevM] of measured.entries()) {
          if (prevId === id2) break;
          sanitized.set(prevId, prevM);
        }
      }
      if (sanitized) {
        sanitized.set(id2, clean);
      }
    }
    return sanitized ?? measured;
  }
  function safeExtents(ext) {
    if (Number.isFinite(ext.alongBefore) && Number.isFinite(ext.alongAfter) && Number.isFinite(ext.acrossBefore) && Number.isFinite(ext.acrossAfter)) {
      return ext;
    }
    return {
      alongBefore: finiteOrZero(ext.alongBefore),
      alongAfter: finiteOrZero(ext.alongAfter),
      acrossBefore: finiteOrZero(ext.acrossBefore),
      acrossAfter: finiteOrZero(ext.acrossAfter)
    };
  }
  function toTidyNode(root2, measured) {
    const convert = (node) => ({
      id: node.id,
      extents: measured.get(node.id)?.extents ?? ZERO_EXTENTS,
      children: [],
      isDummyRoot: node.isDummyRoot
    });
    const result = convert(root2);
    const todo = [[root2, result]];
    while (todo.length > 0) {
      const [source, target] = todo.pop();
      for (const child of source.children) {
        const converted = convert(child);
        target.children.push(converted);
        todo.push([child, converted]);
      }
    }
    return result;
  }
  function layoutTidyTree(root2, options) {
    const {
      siblingSpacing,
      generationSpacing,
      flipAlong = false,
      anchorNodeId
    } = options;
    const safeSiblingSpacing = finiteOrZero(siblingSpacing);
    const safeGenerationSpacing = finiteOrZero(generationSpacing);
    if (root2.children.length === 0 && !root2.isDummyRoot) {
      const ext = safeExtents(root2.extents);
      const along = (Math.max(0, ext.alongBefore) - Math.max(0, ext.alongAfter)) / 2;
      const across = (ext.acrossBefore - ext.acrossAfter) / 2;
      return /* @__PURE__ */ new Map([
        [
          root2.id,
          anchorNodeId === root2.id ? { along: along - along, across: across - across } : { along, across }
        ]
      ]);
    }
    const hRoot = hierarchy2(root2, (d) => d.children);
    const maxAlongBefore = /* @__PURE__ */ new Map();
    const maxAlongAfter = /* @__PURE__ */ new Map();
    const rowAlongSize = /* @__PURE__ */ new Map();
    hRoot.each((n) => {
      const ext = n.data.isDummyRoot ? ZERO_EXTENTS : safeExtents(n.data.extents);
      const prevBefore = maxAlongBefore.get(n.depth) ?? 0;
      const prevAfter = maxAlongAfter.get(n.depth) ?? 0;
      if (ext.alongBefore > prevBefore || !maxAlongBefore.has(n.depth)) {
        maxAlongBefore.set(n.depth, Math.max(prevBefore, ext.alongBefore));
      }
      if (ext.alongAfter > prevAfter || !maxAlongAfter.has(n.depth)) {
        maxAlongAfter.set(n.depth, Math.max(prevAfter, ext.alongAfter));
      }
    });
    for (const [depth, before] of maxAlongBefore.entries()) {
      rowAlongSize.set(depth, before + (maxAlongAfter.get(depth) ?? 0));
    }
    const layout = flextree().nodeSize((n) => {
      const ext = n.data.isDummyRoot ? ZERO_EXTENTS : safeExtents(n.data.extents);
      const acrossSize = Math.max(0, ext.acrossBefore + ext.acrossAfter);
      const thisAlong = rowAlongSize.get(n.depth) ?? 0;
      const childAlong = n.children && n.children.length > 0 ? rowAlongSize.get(n.depth + 1) ?? 0 : 0;
      const alongStep = Math.max(
        0,
        (thisAlong + childAlong) / 2 + safeGenerationSpacing
      );
      return [acrossSize, alongStep];
    }).spacing(() => safeSiblingSpacing);
    const laidOut = layout(hRoot).descendants();
    const rawPositions = /* @__PURE__ */ new Map();
    for (const n of laidOut) {
      if (n.data.isDummyRoot) continue;
      const ext = safeExtents(n.data.extents);
      const bboxAcross = n.x;
      const bboxAlong = flipAlong ? -n.y : n.y;
      const seamAcross = bboxAcross + (ext.acrossBefore - ext.acrossAfter) / 2;
      const seamAlong = bboxAlong + ((maxAlongBefore.get(n.depth) ?? 0) - (maxAlongAfter.get(n.depth) ?? 0)) / 2;
      rawPositions.set(n.data.id, { along: seamAlong, across: seamAcross });
    }
    if (anchorNodeId !== void 0) {
      const anchor = rawPositions.get(anchorNodeId);
      if (anchor) {
        const dAlong = -anchor.along;
        const dAcross = -anchor.across;
        for (const [id2, pt] of rawPositions.entries()) {
          rawPositions.set(id2, {
            along: pt.along + dAlong,
            across: pt.across + dAcross
          });
        }
      }
    }
    return rawPositions;
  }

  // src/core/tree-builder.ts
  function collectBfsNodes(root2) {
    if (!root2) return [];
    const result = [];
    const queue = [root2];
    for (let i = 0; i < queue.length; i++) {
      const cur = queue[i];
      if (!cur.isDummyRoot) {
        result.push(cur);
      }
      for (const child of cur.children) {
        queue.push(child);
      }
    }
    return result;
  }
  function toSizeInput(node) {
    return {
      nodeId: node.id,
      rowId: node.rowId,
      generation: node.generation,
      isRoot: node.isRoot,
      ...node.indiId !== void 0 ? { indiId: node.indiId } : {},
      ...node.spouseId !== void 0 ? { spouseId: node.spouseId } : {},
      ...node.familyId !== void 0 ? { familyId: node.familyId } : {}
    };
  }
  function linkId(fromNodeId, sign, toNodeId) {
    return `${fromNodeId.length}:${fromNodeId}${sign}${toNodeId}`;
  }
  function parentChildLinkId(fromNodeId, toNodeId) {
    return linkId(fromNodeId, ">", toNodeId);
  }
  function additionalMarriageLinkId(fromNodeId, toNodeId) {
    return linkId(fromNodeId, "=", toNodeId);
  }
  function nextStackItem(stack, activePath) {
    for (; ; ) {
      const item = stack.pop();
      if (item === void 0) return void 0;
      if ("exitKeys" in item) {
        for (const key of item.exitKeys) activePath.delete(key);
        continue;
      }
      for (const key of item.pathKeys) activePath.add(key);
      stack.push({ exitKeys: item.pathKeys });
      return item;
    }
  }
  function normalizeMaxGenerations(limit) {
    if (limit === void 0 || Number.isNaN(limit) || limit === Infinity) {
      return void 0;
    }
    return Math.max(0, Math.floor(limit));
  }
  function normalizeBaseGeneration(baseGeneration) {
    if (typeof baseGeneration !== "number" || !Number.isFinite(baseGeneration)) {
      return 0;
    }
    return Object.is(baseGeneration, -0) ? 0 : baseGeneration;
  }
  function getValidPartners(graph, familyId, problems) {
    const [rawFather, rawMother] = graph.getFamilyPartners(familyId);
    let father = rawFather;
    let mother = rawMother;
    if (father && !graph.hasPerson(father)) {
      problems.push({
        code: "MISSING_PERSON",
        message: `Family "${familyId}" references missing partner "${father}".`,
        entityId: father
      });
      father = null;
    }
    if (mother && !graph.hasPerson(mother)) {
      problems.push({
        code: "MISSING_PERSON",
        message: `Family "${familyId}" references missing partner "${mother}".`,
        entityId: mother
      });
      mother = null;
    }
    if (father && mother === father) {
      mother = null;
    }
    return [father, mother];
  }
  function getValidChildren(graph, familyId, problems) {
    const valid = [];
    const seen = /* @__PURE__ */ new Set();
    for (const childId of graph.getFamilyChildren(familyId)) {
      if (seen.has(childId)) continue;
      seen.add(childId);
      if (!graph.hasPerson(childId)) {
        problems.push({
          code: "MISSING_PERSON",
          message: `Family "${familyId}" references missing child "${childId}".`,
          entityId: childId
        });
        continue;
      }
      valid.push(childId);
    }
    return valid;
  }
  function shouldKeepParentFamily(graph, personId, famc, retainParentlessFamilies, problems) {
    if (!graph.hasFamily(famc)) {
      problems.push({
        code: "MISSING_FAMILY",
        message: `Person "${personId}" references missing parent family "${famc}".`,
        entityId: famc
      });
      return false;
    }
    const [father, mother] = getValidPartners(graph, famc, problems);
    if (father || mother) {
      return true;
    }
    if (!retainParentlessFamilies) {
      return false;
    }
    const validChildren = getValidChildren(graph, famc, []);
    return validChildren.length > 1;
  }
  function buildAncestorTree(options) {
    const {
      graph,
      rootSpec,
      collapsed,
      retainParentlessFamilies = false,
      idGenerator,
      rowPrefix,
      problems
    } = options;
    const baseGeneration = normalizeBaseGeneration(options.baseGeneration);
    const maxGenerations = normalizeMaxGenerations(options.maxGenerations);
    const nodes = [];
    const links = [];
    const stack = [];
    const activePath = /* @__PURE__ */ new Set();
    const climb = (node, personId, slot, depth) => {
      const famc = graph.getPersonParentFamily(personId);
      if (!famc || !shouldKeepParentFamily(
        graph,
        personId,
        famc,
        retainParentlessFamilies,
        problems
      )) {
        return void 0;
      }
      if (activePath.has(`f:${famc}`) || activePath.has(`p:${personId}`)) {
        problems.push({
          code: "CYCLE_DETECTED",
          message: `Cycle detected while climbing ancestors of "${personId}" via "${famc}".`,
          entityId: famc
        });
        return void 0;
      }
      if (maxGenerations !== void 0 && !(depth + 1 <= maxGenerations)) {
        return void 0;
      }
      if (collapsed?.has(`${node.id}:${slot}`)) {
        node.expanders[slot] = "plus";
        return void 0;
      }
      const parentNodeId = idGenerator.getId(famc);
      node.expanders[slot] = "minus";
      const parentNode = {
        id: parentNodeId,
        rowId: `${rowPrefix}:${-(depth + 1)}`,
        generation: baseGeneration - (depth + 1),
        isRoot: false,
        familyId: famc,
        expanders: {},
        children: []
      };
      links.push({
        id: parentChildLinkId(parentNodeId, node.id),
        kind: "parentChild",
        fromNodeId: parentNodeId,
        fromSlot: "children",
        toNodeId: node.id,
        toSlot: slot,
        childIndiId: personId
      });
      stack.push({
        node: parentNode,
        familyId: famc,
        depth: depth + 1,
        pathKeys: [`p:${personId}`, `f:${famc}`]
      });
      return parentNode;
    };
    let root2;
    if (rootSpec.kind === "person") {
      const { personId } = rootSpec;
      if (!graph.hasPerson(personId)) {
        problems.push({
          code: "MISSING_START_PERSON",
          message: `Start person "${personId}" was not found in graph.`,
          entityId: personId
        });
        return { root: null, nodes: [], links: [] };
      }
      root2 = {
        id: options.rootNodeId ?? idGenerator.getId(personId),
        rowId: `${rowPrefix}:0`,
        generation: baseGeneration,
        isRoot: true,
        indiId: personId,
        expanders: {},
        children: []
      };
      nodes.push(root2);
      const parentNode = climb(root2, personId, "indiParents", 0);
      if (parentNode) root2.children.push(parentNode);
    } else {
      const { familyId, swapPartners, omitSpouseAncestors } = rootSpec;
      if (!graph.hasFamily(familyId)) {
        problems.push({
          code: "MISSING_FAMILY",
          message: `Root family "${familyId}" was not found in graph.`,
          entityId: familyId
        });
        return { root: null, nodes: [], links: [] };
      }
      root2 = {
        id: options.rootNodeId ?? idGenerator.getId(familyId),
        rowId: `${rowPrefix}:0`,
        generation: baseGeneration,
        isRoot: true,
        familyId,
        expanders: {},
        children: []
      };
      stack.push({
        node: root2,
        familyId,
        depth: 0,
        swapPartners,
        omitSpouseAncestors,
        pathKeys: [`f:${familyId}`]
      });
    }
    for (; ; ) {
      const item = nextStackItem(stack, activePath);
      if (!item) break;
      const { node, familyId, depth, swapPartners, omitSpouseAncestors } = item;
      if (!graph.hasFamily(familyId)) {
        continue;
      }
      const [rawFather, rawMother] = getValidPartners(graph, familyId, problems);
      const [indiPartner, spousePartner] = swapPartners ? [rawMother, rawFather] : [rawFather, rawMother];
      if (!indiPartner && !spousePartner) {
        if (retainParentlessFamilies) {
          const validChildren = getValidChildren(graph, familyId, []);
          if (validChildren.length > 1) {
            nodes.push(node);
          }
        }
        continue;
      }
      if (indiPartner) node.indiId = indiPartner;
      if (spousePartner) node.spouseId = spousePartner;
      nodes.push(node);
      const spouseChildNode = spousePartner && !omitSpouseAncestors ? climb(node, spousePartner, "spouseParents", depth) : void 0;
      const indiChildNode = indiPartner ? climb(node, indiPartner, "indiParents", depth) : void 0;
      if (indiChildNode) node.children.push(indiChildNode);
      if (spouseChildNode) node.children.push(spouseChildNode);
    }
    return { root: root2, nodes, links };
  }
  function getSpouseOfPerson(graph, personId, familyId, problems) {
    const [father, mother] = getValidPartners(graph, familyId, problems);
    if (father === personId) return mother ?? void 0;
    if (mother === personId) return father ?? void 0;
    return void 0;
  }
  function getValidSpouseFamilies(graph, personId, problems) {
    const validFams = [];
    const seen = /* @__PURE__ */ new Set();
    for (const famId of graph.getPersonSpouseFamilies(personId)) {
      if (seen.has(famId)) continue;
      seen.add(famId);
      if (!graph.hasFamily(famId)) {
        problems.push({
          code: "MISSING_FAMILY",
          message: `Person "${personId}" references missing spouse family "${famId}".`,
          entityId: famId
        });
        continue;
      }
      const [father, mother] = graph.getFamilyPartners(famId);
      if (father !== personId && mother !== personId) {
        problems.push({
          code: "ASYMMETRIC_SPOUSE_LINK",
          message: `Person "${personId}" references spouse family "${famId}", which does not have the person as a partner.`,
          entityId: famId
        });
        continue;
      }
      validFams.push(famId);
    }
    return validFams;
  }
  function createPersonMarriageNodes(graph, personId, rowId, generation, isRoot, problems) {
    const validFams = getValidSpouseFamilies(graph, personId, problems);
    if (validFams.length === 0) {
      return [
        {
          id: personId,
          rowId,
          generation,
          isRoot,
          indiId: personId,
          expanders: {},
          children: []
        }
      ];
    }
    return validFams.map((famId) => {
      const spouseId = getSpouseOfPerson(graph, personId, famId, problems);
      return {
        id: famId,
        rowId,
        generation,
        isRoot,
        indiId: personId,
        ...spouseId !== void 0 ? { spouseId } : {},
        familyId: famId,
        expanders: {},
        children: []
      };
    });
  }
  function buildDescendantTree(options) {
    const {
      graph,
      rootSpec,
      collapsed,
      idGenerator,
      rowPrefix,
      markIsRoot,
      problems
    } = options;
    const baseGeneration = normalizeBaseGeneration(options.baseGeneration);
    const maxGenerations = normalizeMaxGenerations(options.maxGenerations);
    const nodes = [];
    const links = [];
    let rootNodes;
    let primaryRootNode = null;
    if (rootSpec.kind === "person") {
      const { personId } = rootSpec;
      if (!graph.hasPerson(personId)) {
        problems.push({
          code: "MISSING_START_PERSON",
          message: `Start person "${personId}" was not found in graph.`,
          entityId: personId
        });
        return {
          hierarchyRoot: null,
          primaryRootNode: null,
          nodes: [],
          links: []
        };
      }
      rootNodes = createPersonMarriageNodes(
        graph,
        personId,
        `${rowPrefix}:0`,
        baseGeneration,
        markIsRoot,
        problems
      );
      for (const rn of rootNodes) {
        rn.id = idGenerator.getId(rn.id);
      }
      primaryRootNode = rootNodes[0] ?? null;
      for (let i = 1; i < rootNodes.length; i++) {
        const curr = rootNodes[i];
        const prev = rootNodes[i - 1];
        links.push({
          id: additionalMarriageLinkId(curr.id, prev.id),
          kind: "additionalMarriage",
          fromNodeId: curr.id,
          fromSlot: "indiParents",
          toNodeId: prev.id,
          toSlot: "indiParents"
        });
      }
    } else {
      if (rootSpec.roots.length === 0) {
        return {
          hierarchyRoot: null,
          primaryRootNode: null,
          nodes: [],
          links: []
        };
      }
      rootNodes = rootSpec.roots.map((seed) => {
        const assignedId = seed.nodeId ?? idGenerator.getId(seed.familyId);
        const n = {
          id: assignedId,
          rowId: `${rowPrefix}:0`,
          generation: baseGeneration,
          isRoot: markIsRoot && !!seed.isPrimary,
          ...seed.indiId !== void 0 ? { indiId: seed.indiId } : {},
          ...seed.spouseId !== void 0 ? { spouseId: seed.spouseId } : {},
          familyId: seed.familyId,
          expanders: {},
          children: []
        };
        if (seed.isPrimary || primaryRootNode === null) {
          primaryRootNode = n;
        }
        return n;
      });
    }
    let hierarchyRoot;
    if (rootNodes.length > 1) {
      hierarchyRoot = {
        id: "__DUMMY_ROOT__",
        rowId: `${rowPrefix}:dummy`,
        generation: baseGeneration - 1,
        isRoot: false,
        expanders: {},
        children: [...rootNodes],
        isDummyRoot: true
      };
    } else {
      hierarchyRoot = rootNodes[0];
    }
    for (const rn of rootNodes) {
      nodes.push(rn);
    }
    const stack = [];
    const activePath = /* @__PURE__ */ new Set();
    for (const rn of rootNodes) {
      if (rn.familyId) {
        const initialActive = [`f:${rn.familyId}`];
        if (rn.indiId) initialActive.push(`p:${rn.indiId}`);
        if (rn.spouseId) initialActive.push(`p:${rn.spouseId}`);
        stack.push({
          node: rn,
          familyId: rn.familyId,
          depth: 0,
          pathKeys: initialActive
        });
      }
    }
    for (; ; ) {
      const item = nextStackItem(stack, activePath);
      if (!item) break;
      const { node, familyId, depth } = item;
      const validChildren = getValidChildren(graph, familyId, problems);
      const nonCyclicChildren = [];
      for (const childId of validChildren) {
        if (activePath.has(`p:${childId}`)) {
          problems.push({
            code: "CYCLE_DETECTED",
            message: `Cycle detected while expanding descendant "${childId}" of family "${familyId}".`,
            entityId: childId
          });
        } else {
          nonCyclicChildren.push(childId);
        }
      }
      if (nonCyclicChildren.length === 0) {
        continue;
      }
      if (maxGenerations !== void 0 && depth + 1 > maxGenerations) {
        continue;
      }
      if (collapsed?.has(`${node.id}:children`)) {
        node.expanders.children = "plus";
        continue;
      }
      const childRowId = `${rowPrefix}:${depth + 1}`;
      const childGen = baseGeneration + depth + 1;
      for (const childId of nonCyclicChildren) {
        const childNodes = createPersonMarriageNodes(
          graph,
          childId,
          childRowId,
          childGen,
          false,
          problems
        );
        const kept = [];
        for (const cn of childNodes) {
          if (cn.familyId) {
            if (activePath.has(`f:${cn.familyId}`)) {
              problems.push({
                code: "CYCLE_DETECTED",
                message: `Cycle detected on spouse family "${cn.familyId}" of "${childId}".`,
                entityId: cn.familyId
              });
              continue;
            }
            cn.id = idGenerator.getId(cn.familyId);
            stack.push({
              node: cn,
              familyId: cn.familyId,
              depth: depth + 1,
              pathKeys: [`p:${childId}`, `f:${cn.familyId}`]
            });
          } else {
            cn.id = idGenerator.getId(childId);
          }
          kept.push(cn);
        }
        if (kept.length === 0) {
          kept.push({
            id: idGenerator.getId(childId),
            rowId: childRowId,
            generation: childGen,
            isRoot: false,
            indiId: childId,
            expanders: {},
            children: []
          });
        }
        for (const cn of kept) {
          node.children.push(cn);
          nodes.push(cn);
        }
        const firstChildNode = kept[0];
        links.push({
          id: parentChildLinkId(node.id, firstChildNode.id),
          kind: "parentChild",
          fromNodeId: node.id,
          fromSlot: "children",
          toNodeId: firstChildNode.id,
          toSlot: "indiParents",
          childIndiId: childId
        });
        for (let i = 1; i < kept.length; i++) {
          const curr = kept[i];
          const prev = kept[i - 1];
          links.push({
            id: additionalMarriageLinkId(curr.id, prev.id),
            kind: "additionalMarriage",
            fromNodeId: curr.id,
            fromSlot: "indiParents",
            toNodeId: prev.id,
            toSlot: "indiParents"
          });
        }
      }
      if (node.children.length > 0) {
        node.expanders.children = "minus";
      }
    }
    return {
      hierarchyRoot,
      primaryRootNode,
      nodes,
      links
    };
  }

  // src/core/hourglass-layout.ts
  function buildHourglassStage1(viewState, options) {
    const { graph, problems } = options;
    const maxAncestorGenerations = normalizeMaxGenerations(
      options.maxAncestorGenerations
    );
    const maxDescendantGenerations = normalizeMaxGenerations(
      options.maxDescendantGenerations
    );
    const { startIndi, collapsed } = viewState;
    const baseGeneration = normalizeBaseGeneration(viewState.baseGeneration);
    if (!graph.hasPerson(startIndi)) {
      problems.push({
        code: "MISSING_START_PERSON",
        message: `Start person "${startIndi}" was not found in graph.`,
        entityId: startIndi
      });
      return {
        ancestorRoot: null,
        descendantHierarchyRoot: null,
        primaryRootId: null,
        orderedNodes: [],
        sizeInputs: [],
        links: []
      };
    }
    if (maxAncestorGenerations === 0) {
      const descIdGen = new IdGenerator();
      const desc = buildDescendantTree({
        graph,
        rootSpec: { kind: "person", personId: startIndi },
        baseGeneration,
        maxGenerations: maxDescendantGenerations,
        collapsed,
        idGenerator: descIdGen,
        rowPrefix: "hourglass",
        markIsRoot: true,
        problems
      });
      const bfsNodes = collectBfsNodes(desc.hierarchyRoot);
      return {
        ancestorRoot: null,
        descendantHierarchyRoot: desc.hierarchyRoot,
        primaryRootId: desc.primaryRootNode?.id ?? null,
        orderedNodes: bfsNodes,
        sizeInputs: bfsNodes.map(toSizeInput),
        links: desc.links
      };
    }
    const descProblems = [];
    const descResult = buildDescendantTree({
      graph,
      rootSpec: { kind: "person", personId: startIndi },
      baseGeneration,
      maxGenerations: maxDescendantGenerations,
      collapsed,
      idGenerator: new IdGenerator(),
      rowPrefix: "hourglass",
      markIsRoot: true,
      problems: descProblems
    });
    const descRoot = descResult.primaryRootNode;
    const validSpouseFamilies = getValidSpouseFamilies(graph, startIndi, []);
    const firstFamId = validSpouseFamilies[0];
    const [firstPartner, secondPartner] = firstFamId !== void 0 ? graph.getFamilyPartners(firstFamId) : [null, null];
    const ancResult = buildAncestorTree({
      graph,
      rootSpec: firstFamId !== void 0 ? {
        kind: "family",
        familyId: firstFamId,
        swapPartners: firstPartner !== startIndi && secondPartner === startIndi,
        omitSpouseAncestors: validSpouseFamilies.length > 1
      } : { kind: "person", personId: startIndi },
      baseGeneration,
      maxGenerations: maxAncestorGenerations,
      collapsed,
      idGenerator: new IdGenerator(descResult.nodes.map((n) => n.id)),
      rootNodeId: descRoot.id,
      rowPrefix: "hourglass",
      problems
    });
    for (const problem of descProblems) {
      problems.push(problem);
    }
    const ancRoot = ancResult.root;
    if (ancRoot.expanders.indiParents !== void 0) {
      descRoot.expanders.indiParents = ancRoot.expanders.indiParents;
    }
    if (ancRoot.expanders.spouseParents !== void 0) {
      descRoot.expanders.spouseParents = ancRoot.expanders.spouseParents;
    }
    const ancBfs = collectBfsNodes(ancRoot);
    const descBfs = collectBfsNodes(descResult.hierarchyRoot);
    const orderedNodes = [...ancBfs.slice(1), ...descBfs];
    const links = [...ancResult.links, ...descResult.links];
    return {
      ancestorRoot: ancRoot,
      descendantHierarchyRoot: descResult.hierarchyRoot,
      primaryRootId: descRoot.id,
      orderedNodes,
      sizeInputs: orderedNodes.map(toSizeInput),
      links
    };
  }
  function positionHourglassStage3(stage1, measured, theme) {
    const positions = /* @__PURE__ */ new Map();
    if (!stage1.primaryRootId) {
      return positions;
    }
    const cleanMeasured = sanitizeMeasuredNodes(measured);
    if (stage1.ancestorRoot) {
      const ancTidy = toTidyNode(stage1.ancestorRoot, cleanMeasured);
      const ancPos = layoutTidyTree(ancTidy, {
        siblingSpacing: theme.siblingSpacing,
        generationSpacing: theme.generationSpacing,
        flipAlong: true,
        anchorNodeId: stage1.primaryRootId
      });
      for (const [id2, pt] of ancPos.entries()) {
        positions.set(id2, pt);
      }
    }
    if (stage1.descendantHierarchyRoot) {
      const descTidy = toTidyNode(stage1.descendantHierarchyRoot, cleanMeasured);
      const descPos = layoutTidyTree(descTidy, {
        siblingSpacing: theme.siblingSpacing,
        generationSpacing: theme.generationSpacing,
        flipAlong: false,
        anchorNodeId: stage1.primaryRootId
      });
      for (const [id2, pt] of descPos.entries()) {
        positions.set(id2, pt);
      }
    }
    return positions;
  }

  // src/core/relatives-layout.ts
  function createFilteredChildGraph(base, hiddenChildId) {
    return {
      hasPerson: (id2) => base.hasPerson(id2),
      hasFamily: (id2) => base.hasFamily(id2),
      getPersonParentFamily: (pid) => base.getPersonParentFamily(pid),
      getPersonSpouseFamilies: (pid) => base.getPersonSpouseFamilies(pid),
      getFamilyPartners: (fid) => base.getFamilyPartners(fid),
      getFamilyChildren: (fid) => base.getFamilyChildren(fid).filter((cid) => cid !== hiddenChildId)
    };
  }
  function buildAncestorBlockSeeds(graph, primaryNodeId, primaryFamId, husbId, wifeId, outerIsLeft, problems) {
    const seenFamIds = /* @__PURE__ */ new Set([primaryFamId]);
    const husbExtras = [];
    const wifeExtras = [];
    if (husbId && graph.hasPerson(husbId)) {
      for (const fid of getValidSpouseFamilies(graph, husbId, problems)) {
        if (seenFamIds.has(fid)) continue;
        seenFamIds.add(fid);
        const other = getSpouseOfPerson(graph, husbId, fid, problems);
        if (outerIsLeft && other !== void 0) {
          husbExtras.push({
            seed: { familyId: fid, indiId: other, spouseId: husbId },
            ownerId: husbId,
            ownerSide: "spouse"
          });
        } else {
          husbExtras.push({
            seed: { familyId: fid, indiId: husbId, spouseId: other },
            ownerId: husbId,
            ownerSide: "indi"
          });
        }
      }
    }
    if (wifeId && graph.hasPerson(wifeId)) {
      for (const fid of getValidSpouseFamilies(graph, wifeId, problems)) {
        if (seenFamIds.has(fid)) continue;
        seenFamIds.add(fid);
        const other = getSpouseOfPerson(graph, wifeId, fid, problems);
        if (!outerIsLeft && other !== void 0) {
          wifeExtras.push({
            seed: { familyId: fid, indiId: wifeId, spouseId: other },
            ownerId: wifeId,
            ownerSide: "indi"
          });
        } else if (other !== void 0) {
          wifeExtras.push({
            seed: { familyId: fid, indiId: other, spouseId: wifeId },
            ownerId: wifeId,
            ownerSide: "spouse"
          });
        } else {
          wifeExtras.push({
            seed: { familyId: fid, indiId: wifeId },
            ownerId: wifeId,
            ownerSide: "indi"
          });
        }
      }
    }
    const primarySeed = {
      familyId: primaryFamId,
      indiId: husbId,
      spouseId: wifeId,
      isPrimary: true,
      nodeId: primaryNodeId
    };
    if (husbExtras.length === 0 && wifeExtras.length === 0) {
      return { seeds: [primarySeed], owners: [null] };
    }
    if (outerIsLeft) {
      const orderedExtras2 = [...wifeExtras, ...husbExtras.reverse()];
      return {
        seeds: [...orderedExtras2.map((e) => e.seed), primarySeed],
        owners: [
          ...orderedExtras2.map((e) => ({
            ownerId: e.ownerId,
            ownerSide: e.ownerSide
          })),
          null
        ]
      };
    }
    const orderedExtras = [...wifeExtras, ...husbExtras];
    return {
      seeds: [primarySeed, ...orderedExtras.map((e) => e.seed)],
      owners: [
        null,
        ...orderedExtras.map((e) => ({
          ownerId: e.ownerId,
          ownerSide: e.ownerSide
        }))
      ]
    };
  }
  function buildRelativesStage1(viewState, options) {
    const { graph, problems } = options;
    const maxAncestorGenerations = normalizeMaxGenerations(
      options.maxAncestorGenerations
    );
    const maxDescendantGenerations = normalizeMaxGenerations(
      options.maxDescendantGenerations
    );
    const { startIndi, collapsed } = viewState;
    const baseGeneration = normalizeBaseGeneration(viewState.baseGeneration);
    if (!graph.hasPerson(startIndi)) {
      problems.push({
        code: "MISSING_START_PERSON",
        message: `Start person "${startIndi}" was not found in graph.`,
        entityId: startIndi
      });
      return {
        focusHierarchyRoot: null,
        focusPrimaryRoot: null,
        postOrderBlocks: [],
        blocksBySkeletonId: /* @__PURE__ */ new Map(),
        orderedNodes: [],
        sizeInputs: [],
        links: []
      };
    }
    const chartIdGen = new IdGenerator();
    const focusDesc = buildDescendantTree({
      graph,
      rootSpec: { kind: "person", personId: startIndi },
      baseGeneration,
      maxGenerations: maxDescendantGenerations,
      collapsed,
      idGenerator: chartIdGen,
      rowPrefix: "rel:focus",
      markIsRoot: true,
      problems
    });
    const focusNodes = collectBfsNodes(focusDesc.hierarchyRoot);
    const allLinks = [...focusDesc.links];
    if (maxAncestorGenerations === 0 || !focusDesc.primaryRootNode) {
      return {
        focusHierarchyRoot: focusDesc.hierarchyRoot,
        focusPrimaryRoot: focusDesc.primaryRootNode,
        postOrderBlocks: [],
        blocksBySkeletonId: /* @__PURE__ */ new Map(),
        orderedNodes: focusNodes,
        sizeInputs: focusNodes.map(toSizeInput),
        links: allLinks
      };
    }
    const validSpouseFamilies = getValidSpouseFamilies(graph, startIndi, []);
    const firstFamId = validSpouseFamilies[0];
    const [firstPartner, secondPartner] = firstFamId !== void 0 ? graph.getFamilyPartners(firstFamId) : [null, null];
    const ancSkeleton = buildAncestorTree({
      graph,
      rootSpec: firstFamId !== void 0 ? {
        kind: "family",
        familyId: firstFamId,
        swapPartners: firstPartner !== startIndi && secondPartner === startIndi,
        omitSpouseAncestors: validSpouseFamilies.length > 1
      } : { kind: "person", personId: startIndi },
      baseGeneration,
      maxGenerations: maxAncestorGenerations,
      collapsed,
      retainParentlessFamilies: true,
      idGenerator: chartIdGen,
      rootNodeId: focusDesc.primaryRootNode.id,
      rowPrefix: "rel:skel",
      problems
    });
    if (!ancSkeleton.root) {
      return {
        focusHierarchyRoot: focusDesc.hierarchyRoot,
        focusPrimaryRoot: focusDesc.primaryRootNode,
        postOrderBlocks: [],
        blocksBySkeletonId: /* @__PURE__ */ new Map(),
        orderedNodes: focusNodes,
        sizeInputs: focusNodes.map(toSizeInput),
        links: allLinks
      };
    }
    if (ancSkeleton.root.expanders.indiParents !== void 0) {
      focusDesc.primaryRootNode.expanders.indiParents = ancSkeleton.root.expanders.indiParents;
    }
    if (ancSkeleton.root.expanders.spouseParents !== void 0) {
      focusDesc.primaryRootNode.expanders.spouseParents = ancSkeleton.root.expanders.spouseParents;
    }
    const slotBySkeletonEdge = /* @__PURE__ */ new Map();
    const indiChildBySkeletonId = /* @__PURE__ */ new Map();
    const spouseChildBySkeletonId = /* @__PURE__ */ new Map();
    for (const l of ancSkeleton.links) {
      if (l.kind === "parentChild" && (l.toSlot === "indiParents" || l.toSlot === "spouseParents")) {
        slotBySkeletonEdge.set(`${l.toNodeId}->${l.fromNodeId}`, l.toSlot);
        if (l.toSlot === "indiParents") {
          indiChildBySkeletonId.set(l.toNodeId, l.fromNodeId);
        } else {
          spouseChildBySkeletonId.set(l.toNodeId, l.fromNodeId);
        }
      }
    }
    const metaMap = /* @__PURE__ */ new Map();
    const topDownTodo = [{ sNode: ancSkeleton.root, parent: null, depth: 0 }];
    while (topDownTodo.length > 0) {
      const { sNode, parent, depth } = topDownTodo.pop();
      if (parent) {
        const slot = slotBySkeletonEdge.get(`${parent.id}->${sNode.id}`) ?? "indiParents";
        const parentMeta = metaMap.get(parent.id);
        const left = parentMeta && !parentMeta.middle ? parentMeta.left : slot === "indiParents";
        const middle = (!parentMeta || parentMeta.middle) && parent.children.length === 1;
        metaMap.set(sNode.id, {
          node: sNode,
          parent,
          parentSlot: slot,
          depth,
          left,
          middle
        });
      }
      for (let i = sNode.children.length - 1; i >= 0; i--) {
        topDownTodo.push({
          sNode: sNode.children[i],
          parent: sNode,
          depth: depth + 1
        });
      }
    }
    const postOrderBlocks = [];
    const blocksBySkeletonId = /* @__PURE__ */ new Map();
    let blockCounter = 0;
    const buildBlock = (sNode) => {
      const meta = metaMap.get(sNode.id);
      if (!meta || !meta.parent || !sNode.familyId) return;
      const directChildId = meta.parentSlot === "spouseParents" ? meta.parent.spouseId : meta.parent.indiId;
      const filteredGraph = createFilteredChildGraph(graph, directChildId);
      const outerIsLeft = meta.left;
      const { seeds, owners } = buildAncestorBlockSeeds(
        graph,
        sNode.id,
        sNode.familyId,
        sNode.indiId,
        sNode.spouseId,
        outerIsLeft,
        problems
      );
      const blockGen = baseGeneration - meta.depth;
      const blockPrefix = `rel:b${blockCounter++}`;
      const descBlock = buildDescendantTree({
        graph: filteredGraph,
        rootSpec: { kind: "customRoots", roots: seeds },
        baseGeneration: blockGen,
        // This subtree starts meta.depth generations above the selected root.
        maxGenerations: maxDescendantGenerations !== void 0 ? maxDescendantGenerations + meta.depth : void 0,
        collapsed,
        idGenerator: chartIdGen,
        rowPrefix: blockPrefix,
        markIsRoot: false,
        problems
      });
      if (!descBlock.hierarchyRoot || !descBlock.primaryRootNode) return;
      if (sNode.expanders.indiParents !== void 0) {
        descBlock.primaryRootNode.expanders.indiParents = sNode.expanders.indiParents;
      }
      if (sNode.expanders.spouseParents !== void 0) {
        descBlock.primaryRootNode.expanders.spouseParents = sNode.expanders.spouseParents;
      }
      const rootRowNodes = descBlock.hierarchyRoot.isDummyRoot ? descBlock.hierarchyRoot.children : [descBlock.hierarchyRoot];
      const primaryIdx = rootRowNodes.indexOf(descBlock.primaryRootNode);
      const extraRootsOuterLeft = primaryIdx > 0 ? rootRowNodes.slice(0, primaryIdx) : [];
      const extraRootsOuterRight = primaryIdx >= 0 && primaryIdx < rootRowNodes.length - 1 ? rootRowNodes.slice(primaryIdx + 1) : [];
      if (rootRowNodes.length > 1 && primaryIdx !== -1) {
        const indicesByOwner = /* @__PURE__ */ new Map();
        for (let idx = 0; idx < rootRowNodes.length; idx++) {
          const info = owners[idx];
          if (!info) continue;
          const list = indicesByOwner.get(info.ownerId) ?? [];
          const slot = info.ownerSide === "spouse" ? "spouseParents" : "indiParents";
          list.push({ idx, slot });
          indicesByOwner.set(info.ownerId, list);
        }
        for (const [ownerId, list] of indicesByOwner.entries()) {
          const primarySlot = ownerId === sNode.spouseId ? "spouseParents" : "indiParents";
          list.push({ idx: primaryIdx, slot: primarySlot });
          list.sort((a, b) => a.idx - b.idx);
        }
        let hopRank = 1;
        for (const [, chain] of indicesByOwner.entries()) {
          for (let k = 1; k < chain.length; k++) {
            const leftItem = chain[k - 1];
            const rightItem = chain[k];
            const leftNode = rootRowNodes[leftItem.idx];
            const rightNode = rootRowNodes[rightItem.idx];
            const adjacent = rightItem.idx === leftItem.idx + 1;
            const leftFacingPartner = leftNode.spouseId ?? leftNode.indiId;
            const rightFacingPartner = rightNode.indiId ?? rightNode.spouseId;
            const directlyFacing = adjacent && leftFacingPartner !== void 0 && leftFacingPartner === rightFacingPartner;
            const needsHop = !directlyFacing;
            const hopOffset = needsHop ? 6 * hopRank++ : void 0;
            allLinks.push({
              id: additionalMarriageLinkId(rightNode.id, leftNode.id),
              kind: "additionalMarriage",
              fromNodeId: rightNode.id,
              fromSlot: rightItem.slot,
              toNodeId: leftNode.id,
              toSlot: leftItem.slot,
              ...hopOffset !== void 0 ? { hopOffset } : {}
            });
          }
        }
      }
      for (const link of descBlock.links) {
        allLinks.push(link);
      }
      const bfsNodes = collectBfsNodes(descBlock.hierarchyRoot);
      const descriptor = {
        skeletonId: sNode.id,
        parentSkeletonId: meta.parent.id === ancSkeleton.root.id ? null : meta.parent.id,
        parentSlot: meta.parentSlot,
        depth: meta.depth,
        left: meta.left,
        middle: meta.middle,
        hierarchyRoot: descBlock.hierarchyRoot,
        primaryRootNode: descBlock.primaryRootNode,
        bfsNodes,
        extraRootsOuterLeft,
        extraRootsOuterRight,
        indiParentSkeletonId: indiChildBySkeletonId.get(sNode.id),
        spouseParentSkeletonId: spouseChildBySkeletonId.get(sNode.id)
      };
      postOrderBlocks.push(descriptor);
      blocksBySkeletonId.set(sNode.id, descriptor);
    };
    const postOrderTodo = [
      { sNode: ancSkeleton.root, next: 0 }
    ];
    while (postOrderTodo.length > 0) {
      const top = postOrderTodo[postOrderTodo.length - 1];
      if (top.next < top.sNode.children.length) {
        postOrderTodo.push({ sNode: top.sNode.children[top.next++], next: 0 });
      } else {
        postOrderTodo.pop();
        buildBlock(top.sNode);
      }
    }
    for (const blk of postOrderBlocks) {
      const childTargetNode = blk.parentSkeletonId === null ? focusDesc.primaryRootNode : blocksBySkeletonId.get(blk.parentSkeletonId)?.primaryRootNode;
      if (!childTargetNode) continue;
      const childPersonId = blk.parentSlot === "spouseParents" ? childTargetNode.spouseId : childTargetNode.indiId;
      allLinks.push({
        id: parentChildLinkId(blk.primaryRootNode.id, childTargetNode.id),
        kind: "parentChild",
        fromNodeId: blk.primaryRootNode.id,
        fromSlot: "children",
        toNodeId: childTargetNode.id,
        toSlot: blk.parentSlot,
        ...childPersonId !== void 0 ? { childIndiId: childPersonId } : {}
      });
    }
    const orderedNodes = [...focusNodes];
    for (const blk of postOrderBlocks) {
      for (const node of blk.bfsNodes) {
        orderedNodes.push(node);
      }
    }
    return {
      focusHierarchyRoot: focusDesc.hierarchyRoot,
      focusPrimaryRoot: focusDesc.primaryRootNode,
      focusIndiParentSkeletonId: indiChildBySkeletonId.get(ancSkeleton.root.id),
      focusSpouseParentSkeletonId: spouseChildBySkeletonId.get(
        ancSkeleton.root.id
      ),
      postOrderBlocks,
      blocksBySkeletonId,
      orderedNodes,
      sizeInputs: orderedNodes.map(toSizeInput),
      links: allLinks
    };
  }
  function computeSubtreeBounds(nodes, positions, measured) {
    let minAcross = Infinity;
    let maxAcross = -Infinity;
    let minAlong = Infinity;
    let maxAlong = -Infinity;
    for (const n of nodes) {
      const pos = positions.get(n.id) ?? { along: 0, across: 0 };
      const ext = measured.get(n.id)?.extents ?? ZERO_EXTENTS;
      if (pos.across - ext.acrossBefore < minAcross) {
        minAcross = pos.across - ext.acrossBefore;
      }
      if (pos.across + ext.acrossAfter > maxAcross) {
        maxAcross = pos.across + ext.acrossAfter;
      }
      if (pos.along - ext.alongBefore < minAlong) {
        minAlong = pos.along - ext.alongBefore;
      }
      if (pos.along + ext.alongAfter > maxAlong) {
        maxAlong = pos.along + ext.alongAfter;
      }
    }
    if (!Number.isFinite(minAcross) || !Number.isFinite(maxAcross) || !Number.isFinite(minAlong) || !Number.isFinite(maxAlong)) {
      return { width: 0, height: 0, originAcross: 0, originAlong: 0 };
    }
    return {
      width: maxAcross - minAcross,
      height: maxAlong - minAlong,
      originAcross: -minAcross,
      originAlong: -minAlong
    };
  }
  function positionRelativesStage3(stage1, rawMeasured, theme) {
    const siblingSpacing = Number.isFinite(theme.siblingSpacing) ? theme.siblingSpacing : 0;
    const generationSpacing = Number.isFinite(theme.generationSpacing) ? theme.generationSpacing : 0;
    const measured = sanitizeMeasuredNodes(rawMeasured);
    const finalPositions = /* @__PURE__ */ new Map();
    if (!stage1.focusHierarchyRoot || !stage1.focusPrimaryRoot) {
      return finalPositions;
    }
    const focusPos = layoutTidyTree(
      toTidyNode(stage1.focusHierarchyRoot, measured),
      {
        siblingSpacing,
        generationSpacing,
        flipAlong: false,
        anchorNodeId: stage1.focusPrimaryRoot.id
      }
    );
    for (const [id2, pt] of focusPos.entries()) {
      finalPositions.set(id2, pt);
    }
    if (stage1.postOrderBlocks.length === 0) {
      return finalPositions;
    }
    const focusMeasured = measured.get(stage1.focusPrimaryRoot.id);
    const focusExt = focusMeasured?.extents ?? ZERO_EXTENTS;
    const focusBboxCenterAcross = (focusExt.acrossAfter - focusExt.acrossBefore) / 2;
    const metricsBySkeletonId = /* @__PURE__ */ new Map();
    for (const blk of stage1.postOrderBlocks) {
      const pos = layoutTidyTree(toTidyNode(blk.hierarchyRoot, measured), {
        siblingSpacing,
        generationSpacing,
        flipAlong: false,
        anchorNodeId: blk.primaryRootNode.id
      });
      const bounds = computeSubtreeBounds(blk.bfsNodes, pos, measured);
      let parentAlongHeight = 0;
      for (const childSkelId of [
        blk.indiParentSkeletonId,
        blk.spouseParentSkeletonId
      ]) {
        if (!childSkelId) continue;
        const childMetrics = metricsBySkeletonId.get(childSkelId);
        if (childMetrics) {
          parentAlongHeight += childMetrics.totalAlongHeight + generationSpacing;
        }
      }
      metricsBySkeletonId.set(blk.skeletonId, {
        positions: pos,
        width: bounds.width,
        totalAlongHeight: bounds.height + parentAlongHeight,
        anchorAcrossInBox: bounds.originAcross,
        anchorAlongInBox: bounds.originAlong + parentAlongHeight
      });
    }
    const placeTodo = [
      {
        thisNodeId: stage1.focusPrimaryRoot.id,
        isFocusOrMiddle: true,
        indiSkelId: stage1.focusIndiParentSkeletonId,
        spouseSkelId: stage1.focusSpouseParentSkeletonId
      }
    ];
    while (placeTodo.length > 0) {
      const { thisNodeId, isFocusOrMiddle, indiSkelId, spouseSkelId } = placeTodo.pop();
      const thisPos = finalPositions.get(thisNodeId) ?? { along: 0, across: 0 };
      const thisM = measured.get(thisNodeId);
      const thisExt = thisM?.extents ?? ZERO_EXTENTS;
      const indiAnchorAcross = thisM?.anchors.indiParents.across ?? 0;
      const spouseAnchorAcross = thisM?.anchors.spouseParents.across ?? 0;
      const indiBlk = indiSkelId ? stage1.blocksBySkeletonId.get(indiSkelId) : void 0;
      const spouseBlk = spouseSkelId ? stage1.blocksBySkeletonId.get(spouseSkelId) : void 0;
      const indiMetrics = indiSkelId ? metricsBySkeletonId.get(indiSkelId) : void 0;
      const spouseMetrics = spouseSkelId ? metricsBySkeletonId.get(spouseSkelId) : void 0;
      const clampAgainstOuterExtras = (blk, candidateSeamAcross, pExt) => {
        let clamped = candidateSeamAcross;
        if (blk.extraRootsOuterLeft.length > 0) {
          const adjLeft = blk.extraRootsOuterLeft[blk.extraRootsOuterLeft.length - 1];
          const adjPos = finalPositions.get(adjLeft.id);
          const adjExt = measured.get(adjLeft.id)?.extents ?? ZERO_EXTENTS;
          if (adjPos) {
            const minAllowed = adjPos.across + adjExt.acrossAfter + siblingSpacing + pExt.acrossBefore;
            clamped = Math.max(clamped, minAllowed);
          }
        }
        if (blk.extraRootsOuterRight.length > 0) {
          const adjRight = blk.extraRootsOuterRight[0];
          const adjPos = finalPositions.get(adjRight.id);
          const adjExt = measured.get(adjRight.id)?.extents ?? ZERO_EXTENTS;
          if (adjPos) {
            const maxAllowed = adjPos.across - adjExt.acrossBefore - siblingSpacing - pExt.acrossAfter;
            clamped = Math.min(clamped, maxAllowed);
          }
        }
        return clamped;
      };
      if (indiBlk && indiMetrics) {
        const spouseTreeAlong = spouseMetrics ? spouseMetrics.totalAlongHeight + generationSpacing : 0;
        const dAcross = thisPos.across + indiAnchorAcross + indiMetrics.anchorAcrossInBox + (indiBlk.left ? -indiMetrics.width - siblingSpacing : siblingSpacing);
        const dAlong = thisPos.along - thisExt.alongBefore - indiMetrics.totalAlongHeight - (indiBlk.left ? generationSpacing : spouseTreeAlong + generationSpacing) + indiMetrics.anchorAlongInBox;
        for (const [id2, pt] of indiMetrics.positions.entries()) {
          finalPositions.set(id2, {
            along: pt.along + dAlong,
            across: pt.across + dAcross
          });
        }
        const pId = indiBlk.primaryRootNode.id;
        const pM = measured.get(pId);
        const pExt = pM?.extents ?? ZERO_EXTENTS;
        const pChildAnchorAcross = pM?.anchors.children.across ?? 0;
        const idealSeam = thisPos.across + indiAnchorAcross - pChildAnchorAcross;
        let newPSeam;
        if (indiBlk.middle) {
          newPSeam = focusBboxCenterAcross + (pExt.acrossBefore - pExt.acrossAfter) / 2;
        } else if (isFocusOrMiddle) {
          newPSeam = thisPos.across - siblingSpacing / 2 - pExt.acrossAfter;
        } else if (indiBlk.left) {
          const maxAllowed = thisPos.across + spouseAnchorAcross - siblingSpacing - pExt.acrossAfter;
          newPSeam = Math.min(maxAllowed, idealSeam);
        } else {
          const minAllowed = thisPos.across - thisExt.acrossBefore + pExt.acrossBefore;
          newPSeam = Math.max(minAllowed, idealSeam);
        }
        newPSeam = clampAgainstOuterExtras(indiBlk, newPSeam, pExt);
        const curP = finalPositions.get(pId);
        finalPositions.set(pId, { along: curP.along, across: newPSeam });
      }
      if (spouseBlk && spouseMetrics) {
        const indiTreeAlong = indiMetrics ? indiMetrics.totalAlongHeight + generationSpacing : 0;
        const dAcross = thisPos.across + spouseAnchorAcross + spouseMetrics.anchorAcrossInBox + (spouseBlk.left ? -spouseMetrics.width - siblingSpacing : siblingSpacing);
        const dAlong = thisPos.along - thisExt.alongBefore - spouseMetrics.totalAlongHeight - (spouseBlk.left ? indiTreeAlong + generationSpacing : generationSpacing) + spouseMetrics.anchorAlongInBox;
        for (const [id2, pt] of spouseMetrics.positions.entries()) {
          finalPositions.set(id2, {
            along: pt.along + dAlong,
            across: pt.across + dAcross
          });
        }
        const pId = spouseBlk.primaryRootNode.id;
        const pM = measured.get(pId);
        const pExt = pM?.extents ?? ZERO_EXTENTS;
        const pChildAnchorAcross = pM?.anchors.children.across ?? 0;
        const idealSeam = thisPos.across + spouseAnchorAcross - pChildAnchorAcross;
        let newPSeam;
        if (spouseBlk.middle) {
          newPSeam = focusBboxCenterAcross + (pExt.acrossBefore - pExt.acrossAfter) / 2;
        } else if (isFocusOrMiddle) {
          newPSeam = thisPos.across + siblingSpacing / 2 + pExt.acrossBefore;
        } else if (spouseBlk.left) {
          const maxAllowed = thisPos.across + thisExt.acrossAfter - pExt.acrossAfter;
          newPSeam = Math.min(maxAllowed, idealSeam);
        } else {
          const minAllowed = thisPos.across + indiAnchorAcross + siblingSpacing + pExt.acrossBefore;
          newPSeam = Math.max(minAllowed, idealSeam);
        }
        newPSeam = clampAgainstOuterExtras(spouseBlk, newPSeam, pExt);
        const curP = finalPositions.get(pId);
        finalPositions.set(pId, { along: curP.along, across: newPSeam });
      }
      if (spouseBlk) {
        placeTodo.push({
          thisNodeId: spouseBlk.primaryRootNode.id,
          isFocusOrMiddle: spouseBlk.middle,
          indiSkelId: spouseBlk.indiParentSkeletonId,
          spouseSkelId: spouseBlk.spouseParentSkeletonId
        });
      }
      if (indiBlk) {
        placeTodo.push({
          thisNodeId: indiBlk.primaryRootNode.id,
          isFocusOrMiddle: indiBlk.middle,
          indiSkelId: indiBlk.indiParentSkeletonId,
          spouseSkelId: indiBlk.spouseParentSkeletonId
        });
      }
    }
    return finalPositions;
  }

  // src/core/layout.ts
  var DEFAULT_CORE_THEME = {
    fontFamily: "Montserrat, verdana, arial, sans-serif",
    siblingSpacing: 15,
    generationSpacing: 34,
    margin: 15,
    linkColor: "#000000",
    linkStrokeWidth: 1,
    additionalMarriageDash: "2"
  };
  function assignDefined(target, source) {
    if (!source || typeof source !== "object" || Array.isArray(source)) {
      return target;
    }
    for (const [key, value] of Object.entries(source)) {
      if (value !== void 0 && key !== "__proto__") {
        target[key] = value;
      }
    }
    return target;
  }
  function sanitizeMargin(margin, fallback) {
    const cloneFallback = () => typeof fallback === "object" && fallback !== null ? { ...fallback } : fallback;
    if (typeof margin === "number") {
      return Number.isFinite(margin) ? margin : cloneFallback();
    }
    if (!margin || typeof margin !== "object" || Array.isArray(margin)) {
      return cloneFallback();
    }
    const fb = normalizeMargin(fallback);
    const raw = margin;
    const side = (v, f) => typeof v === "number" && Number.isFinite(v) ? v : f;
    return {
      top: side(raw.top, fb.top),
      right: side(raw.right, fb.right),
      bottom: side(raw.bottom, fb.bottom),
      left: side(raw.left, fb.left)
    };
  }
  function sanitizeCoreSpacing(theme, fallback) {
    if (!Number.isFinite(theme.siblingSpacing)) {
      theme.siblingSpacing = fallback.siblingSpacing;
    }
    if (!Number.isFinite(theme.generationSpacing)) {
      theme.generationSpacing = fallback.generationSpacing;
    }
    if (!Number.isFinite(theme.linkStrokeWidth) || theme.linkStrokeWidth < 0) {
      theme.linkStrokeWidth = fallback.linkStrokeWidth;
    }
    theme.margin = sanitizeMargin(theme.margin, fallback.margin);
  }
  function normalizeMargin(margin) {
    const fallback = DEFAULT_CORE_THEME.margin;
    if (typeof margin === "number") {
      const m = Number.isFinite(margin) ? margin : fallback;
      return { top: m, right: m, bottom: m, left: m };
    }
    if (!margin || typeof margin !== "object") {
      return {
        top: fallback,
        right: fallback,
        bottom: fallback,
        left: fallback
      };
    }
    const side = (v) => typeof v === "number" && Number.isFinite(v) ? v : fallback;
    return {
      top: side(margin.top),
      right: side(margin.right),
      bottom: side(margin.bottom),
      left: side(margin.left)
    };
  }
  function resolveChartTheme(config) {
    const theme = { ...DEFAULT_CORE_THEME };
    assignDefined(theme, config.nodePlugin.defaultTheme);
    for (const layer of config.layers ?? []) {
      assignDefined(theme, layer.defaultTheme);
    }
    sanitizeCoreSpacing(theme, DEFAULT_CORE_THEME);
    const defaults2 = { ...theme };
    assignDefined(theme, config.theme);
    sanitizeCoreSpacing(theme, defaults2);
    return theme;
  }
  function cleanZero2(n) {
    return Object.is(n, -0) ? 0 : n;
  }
  function buildLayoutNodes(builtNodes, measured, positions, direction) {
    return builtNodes.map((bNode) => {
      const m = sanitizeMeasuredNode(measured.get(bNode.id));
      const ext = m.extents;
      const rawPos = positions.get(bNode.id);
      const pos = rawPos && Number.isFinite(rawPos.along) && Number.isFinite(rawPos.across) ? rawPos : { along: 0, across: 0 };
      const screenOrigin = projectPoint(pos, direction);
      const bounds = projectExtents(ext, direction);
      const anchors = {};
      const expanderAnchors = {};
      for (const slot of SLOTS) {
        const a = m.anchors[slot];
        anchors[slot] = projectPoint(a, direction);
        const expA = m.expanderAnchors?.[slot] ?? a;
        expanderAnchors[slot] = projectPoint(expA, direction);
      }
      const regions = m.regions.map((r) => projectRegion(r, direction));
      const layoutNode = {
        id: bNode.id,
        generation: bNode.generation,
        isRoot: bNode.isRoot,
        ...bNode.indiId !== void 0 ? { indiId: bNode.indiId } : {},
        ...bNode.spouseId !== void 0 ? { spouseId: bNode.spouseId } : {},
        ...bNode.familyId !== void 0 ? { familyId: bNode.familyId } : {},
        x: screenOrigin.x,
        y: screenOrigin.y,
        bounds,
        extents: { ...ext },
        anchors,
        expanderAnchors,
        expanders: { ...bNode.expanders },
        regions
      };
      return layoutNode;
    });
  }
  function uniqueProblems(problems) {
    const seen = /* @__PURE__ */ new Set();
    return problems.filter((problem) => {
      const key = JSON.stringify([
        problem.code,
        problem.entityId ?? null,
        problem.message
      ]);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  function checkConfig(config) {
    if (!config || typeof config !== "object") {
      throw new Error(
        "A chart needs a config: { graph, chart, nodePlugin, ... }."
      );
    }
    const { graph, nodePlugin } = config;
    if (!graph || typeof graph.hasPerson !== "function") {
      throw new Error(
        "ChartConfig.graph has to implement FamilyGraph. Wrap plain { indis, fams } data with createModelGraph()."
      );
    }
    if (!nodePlugin || typeof nodePlugin.sizeNodes !== "function") {
      throw new Error(
        "ChartConfig.nodePlugin is missing. Pass a node plug-in, e.g. createSimpleNodePlugin({ model })."
      );
    }
  }
  function checkViewState(viewState) {
    if (!viewState || typeof viewState !== "object" || typeof viewState.startIndi !== "string") {
      throw new Error(
        "A layout needs a viewState with a start person id: { startIndi }."
      );
    }
    const { collapsed } = viewState;
    if (collapsed !== void 0 && (!collapsed || typeof collapsed.has !== "function")) {
      throw new Error(
        "ViewState.collapsed has to be a Set of expander keys (see expanderKey())."
      );
    }
  }
  function computeLayout(viewState, config) {
    checkConfig(config);
    checkViewState(viewState);
    const direction = config.direction ?? "down";
    const theme = resolveChartTheme(config);
    const measurer = config.textMeasurer ?? createCanvasTextMeasurer();
    const allProblems = [];
    let orderedNodes = [];
    let links = [];
    let measured = /* @__PURE__ */ new Map();
    let positions = /* @__PURE__ */ new Map();
    if (config.chart === "hourglass") {
      const stage1 = buildHourglassStage1(viewState, {
        graph: config.graph,
        maxAncestorGenerations: config.maxAncestorGenerations,
        maxDescendantGenerations: config.maxDescendantGenerations,
        problems: allProblems
      });
      orderedNodes = stage1.orderedNodes;
      links = stage1.links;
      if (stage1.sizeInputs.length > 0) {
        measured = sanitizeMeasuredNodes(
          config.nodePlugin.sizeNodes(stage1.sizeInputs, {
            direction,
            theme,
            measurer,
            problems: allProblems
          })
        );
        positions = positionHourglassStage3(stage1, measured, theme);
      }
    } else {
      const stage1 = buildRelativesStage1(viewState, {
        graph: config.graph,
        maxAncestorGenerations: config.maxAncestorGenerations,
        maxDescendantGenerations: config.maxDescendantGenerations,
        problems: allProblems
      });
      orderedNodes = stage1.orderedNodes;
      links = stage1.links;
      if (stage1.sizeInputs.length > 0) {
        measured = sanitizeMeasuredNodes(
          config.nodePlugin.sizeNodes(stage1.sizeInputs, {
            direction,
            theme,
            measurer,
            problems: allProblems
          })
        );
        positions = positionRelativesStage3(stage1, measured, theme);
      }
    }
    const problems = uniqueProblems(allProblems);
    if (orderedNodes.length === 0) {
      return {
        direction,
        size: [0, 0],
        origin: [0, 0],
        nodes: [],
        links: [],
        problems
      };
    }
    const nodes = buildLayoutNodes(orderedNodes, measured, positions, direction);
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const n of nodes) {
      const x0 = n.x + n.bounds.x;
      const y0 = n.y + n.bounds.y;
      const x1 = x0 + n.bounds.width;
      const y1 = y0 + n.bounds.height;
      if (x0 < minX) minX = x0;
      if (y0 < minY) minY = y0;
      if (x1 > maxX) maxX = x1;
      if (y1 > maxY) maxY = y1;
    }
    let nodeMap;
    const horizontal = isHorizontalDirection(direction);
    const sign = getAlongSign(direction);
    const halfStroke = theme.linkStrokeWidth / 2;
    for (const link of links) {
      if (link.kind !== "additionalMarriage" || !link.hopOffset || link.hopOffset <= 0 || !Number.isFinite(link.hopOffset)) {
        continue;
      }
      if (!nodeMap) {
        nodeMap = new Map(nodes.map((n) => [n.id, n]));
      }
      const fromNode = nodeMap.get(link.fromNodeId);
      const toNode = nodeMap.get(link.toNodeId);
      if (!fromNode || !toNode) continue;
      if (horizontal) {
        const hopX = fromNode.x + fromNode.anchors[link.fromSlot].x - sign * link.hopOffset;
        if (hopX - halfStroke < minX) minX = hopX - halfStroke;
        if (hopX + halfStroke > maxX) maxX = hopX + halfStroke;
      } else {
        const hopY = fromNode.y + fromNode.anchors[link.fromSlot].y - sign * link.hopOffset;
        if (hopY - halfStroke < minY) minY = hopY - halfStroke;
        if (hopY + halfStroke > maxY) maxY = hopY + halfStroke;
      }
    }
    if (config.layers) {
      const layerInput = { nodes, links, direction };
      for (const layer of config.layers) {
        const lb = layer.getBounds?.(layerInput, { theme, measurer });
        if (lb && Number.isFinite(lb.x) && Number.isFinite(lb.y) && Number.isFinite(lb.width) && Number.isFinite(lb.height)) {
          const w = Math.max(0, lb.width);
          const h = Math.max(0, lb.height);
          if (lb.x < minX) minX = lb.x;
          if (lb.y < minY) minY = lb.y;
          if (lb.x + w > maxX) maxX = lb.x + w;
          if (lb.y + h > maxY) maxY = lb.y + h;
        }
      }
    }
    if (!Number.isFinite(minX) || !Number.isFinite(minY) || !Number.isFinite(maxX) || !Number.isFinite(maxY)) {
      return {
        direction,
        size: [0, 0],
        origin: [0, 0],
        nodes,
        links,
        problems
      };
    }
    const margin = normalizeMargin(theme.margin);
    const finalMinX = minX - margin.left;
    const finalMinY = minY - margin.top;
    const finalMaxX = maxX + margin.right;
    const finalMaxY = maxY + margin.bottom;
    return {
      direction,
      size: [
        cleanZero2(Math.max(0, finalMaxX - finalMinX)),
        cleanZero2(Math.max(0, finalMaxY - finalMinY))
      ],
      origin: [cleanZero2(-finalMinX), cleanZero2(-finalMinY)],
      nodes,
      links,
      problems
    };
  }

  // node_modules/d3-selection/src/namespaces.js
  var xhtml = "http://www.w3.org/1999/xhtml";
  var namespaces_default = {
    svg: "http://www.w3.org/2000/svg",
    xhtml,
    xlink: "http://www.w3.org/1999/xlink",
    xml: "http://www.w3.org/XML/1998/namespace",
    xmlns: "http://www.w3.org/2000/xmlns/"
  };

  // node_modules/d3-selection/src/namespace.js
  function namespace_default(name) {
    var prefix = name += "", i = prefix.indexOf(":");
    if (i >= 0 && (prefix = name.slice(0, i)) !== "xmlns") name = name.slice(i + 1);
    return namespaces_default.hasOwnProperty(prefix) ? { space: namespaces_default[prefix], local: name } : name;
  }

  // node_modules/d3-selection/src/creator.js
  function creatorInherit(name) {
    return function() {
      var document2 = this.ownerDocument, uri = this.namespaceURI;
      return uri === xhtml && document2.documentElement.namespaceURI === xhtml ? document2.createElement(name) : document2.createElementNS(uri, name);
    };
  }
  function creatorFixed(fullname) {
    return function() {
      return this.ownerDocument.createElementNS(fullname.space, fullname.local);
    };
  }
  function creator_default(name) {
    var fullname = namespace_default(name);
    return (fullname.local ? creatorFixed : creatorInherit)(fullname);
  }

  // node_modules/d3-selection/src/selector.js
  function none() {
  }
  function selector_default(selector) {
    return selector == null ? none : function() {
      return this.querySelector(selector);
    };
  }

  // node_modules/d3-selection/src/selection/select.js
  function select_default(select) {
    if (typeof select !== "function") select = selector_default(select);
    for (var groups = this._groups, m = groups.length, subgroups = new Array(m), j = 0; j < m; ++j) {
      for (var group = groups[j], n = group.length, subgroup = subgroups[j] = new Array(n), node, subnode, i = 0; i < n; ++i) {
        if ((node = group[i]) && (subnode = select.call(node, node.__data__, i, group))) {
          if ("__data__" in node) subnode.__data__ = node.__data__;
          subgroup[i] = subnode;
        }
      }
    }
    return new Selection(subgroups, this._parents);
  }

  // node_modules/d3-selection/src/array.js
  function array(x) {
    return x == null ? [] : Array.isArray(x) ? x : Array.from(x);
  }

  // node_modules/d3-selection/src/selectorAll.js
  function empty() {
    return [];
  }
  function selectorAll_default(selector) {
    return selector == null ? empty : function() {
      return this.querySelectorAll(selector);
    };
  }

  // node_modules/d3-selection/src/selection/selectAll.js
  function arrayAll(select) {
    return function() {
      return array(select.apply(this, arguments));
    };
  }
  function selectAll_default(select) {
    if (typeof select === "function") select = arrayAll(select);
    else select = selectorAll_default(select);
    for (var groups = this._groups, m = groups.length, subgroups = [], parents = [], j = 0; j < m; ++j) {
      for (var group = groups[j], n = group.length, node, i = 0; i < n; ++i) {
        if (node = group[i]) {
          subgroups.push(select.call(node, node.__data__, i, group));
          parents.push(node);
        }
      }
    }
    return new Selection(subgroups, parents);
  }

  // node_modules/d3-selection/src/matcher.js
  function matcher_default(selector) {
    return function() {
      return this.matches(selector);
    };
  }
  function childMatcher(selector) {
    return function(node) {
      return node.matches(selector);
    };
  }

  // node_modules/d3-selection/src/selection/selectChild.js
  var find = Array.prototype.find;
  function childFind(match) {
    return function() {
      return find.call(this.children, match);
    };
  }
  function childFirst() {
    return this.firstElementChild;
  }
  function selectChild_default(match) {
    return this.select(match == null ? childFirst : childFind(typeof match === "function" ? match : childMatcher(match)));
  }

  // node_modules/d3-selection/src/selection/selectChildren.js
  var filter = Array.prototype.filter;
  function children() {
    return Array.from(this.children);
  }
  function childrenFilter(match) {
    return function() {
      return filter.call(this.children, match);
    };
  }
  function selectChildren_default(match) {
    return this.selectAll(match == null ? children : childrenFilter(typeof match === "function" ? match : childMatcher(match)));
  }

  // node_modules/d3-selection/src/selection/filter.js
  function filter_default(match) {
    if (typeof match !== "function") match = matcher_default(match);
    for (var groups = this._groups, m = groups.length, subgroups = new Array(m), j = 0; j < m; ++j) {
      for (var group = groups[j], n = group.length, subgroup = subgroups[j] = [], node, i = 0; i < n; ++i) {
        if ((node = group[i]) && match.call(node, node.__data__, i, group)) {
          subgroup.push(node);
        }
      }
    }
    return new Selection(subgroups, this._parents);
  }

  // node_modules/d3-selection/src/selection/sparse.js
  function sparse_default(update) {
    return new Array(update.length);
  }

  // node_modules/d3-selection/src/selection/enter.js
  function enter_default() {
    return new Selection(this._enter || this._groups.map(sparse_default), this._parents);
  }
  function EnterNode(parent, datum2) {
    this.ownerDocument = parent.ownerDocument;
    this.namespaceURI = parent.namespaceURI;
    this._next = null;
    this._parent = parent;
    this.__data__ = datum2;
  }
  EnterNode.prototype = {
    constructor: EnterNode,
    appendChild: function(child) {
      return this._parent.insertBefore(child, this._next);
    },
    insertBefore: function(child, next) {
      return this._parent.insertBefore(child, next);
    },
    querySelector: function(selector) {
      return this._parent.querySelector(selector);
    },
    querySelectorAll: function(selector) {
      return this._parent.querySelectorAll(selector);
    }
  };

  // node_modules/d3-selection/src/constant.js
  function constant_default(x) {
    return function() {
      return x;
    };
  }

  // node_modules/d3-selection/src/selection/data.js
  function bindIndex(parent, group, enter, update, exit, data) {
    var i = 0, node, groupLength = group.length, dataLength = data.length;
    for (; i < dataLength; ++i) {
      if (node = group[i]) {
        node.__data__ = data[i];
        update[i] = node;
      } else {
        enter[i] = new EnterNode(parent, data[i]);
      }
    }
    for (; i < groupLength; ++i) {
      if (node = group[i]) {
        exit[i] = node;
      }
    }
  }
  function bindKey(parent, group, enter, update, exit, data, key) {
    var i, node, nodeByKeyValue = /* @__PURE__ */ new Map(), groupLength = group.length, dataLength = data.length, keyValues = new Array(groupLength), keyValue;
    for (i = 0; i < groupLength; ++i) {
      if (node = group[i]) {
        keyValues[i] = keyValue = key.call(node, node.__data__, i, group) + "";
        if (nodeByKeyValue.has(keyValue)) {
          exit[i] = node;
        } else {
          nodeByKeyValue.set(keyValue, node);
        }
      }
    }
    for (i = 0; i < dataLength; ++i) {
      keyValue = key.call(parent, data[i], i, data) + "";
      if (node = nodeByKeyValue.get(keyValue)) {
        update[i] = node;
        node.__data__ = data[i];
        nodeByKeyValue.delete(keyValue);
      } else {
        enter[i] = new EnterNode(parent, data[i]);
      }
    }
    for (i = 0; i < groupLength; ++i) {
      if ((node = group[i]) && nodeByKeyValue.get(keyValues[i]) === node) {
        exit[i] = node;
      }
    }
  }
  function datum(node) {
    return node.__data__;
  }
  function data_default(value, key) {
    if (!arguments.length) return Array.from(this, datum);
    var bind = key ? bindKey : bindIndex, parents = this._parents, groups = this._groups;
    if (typeof value !== "function") value = constant_default(value);
    for (var m = groups.length, update = new Array(m), enter = new Array(m), exit = new Array(m), j = 0; j < m; ++j) {
      var parent = parents[j], group = groups[j], groupLength = group.length, data = arraylike(value.call(parent, parent && parent.__data__, j, parents)), dataLength = data.length, enterGroup = enter[j] = new Array(dataLength), updateGroup = update[j] = new Array(dataLength), exitGroup = exit[j] = new Array(groupLength);
      bind(parent, group, enterGroup, updateGroup, exitGroup, data, key);
      for (var i0 = 0, i1 = 0, previous, next; i0 < dataLength; ++i0) {
        if (previous = enterGroup[i0]) {
          if (i0 >= i1) i1 = i0 + 1;
          while (!(next = updateGroup[i1]) && ++i1 < dataLength) ;
          previous._next = next || null;
        }
      }
    }
    update = new Selection(update, parents);
    update._enter = enter;
    update._exit = exit;
    return update;
  }
  function arraylike(data) {
    return typeof data === "object" && "length" in data ? data : Array.from(data);
  }

  // node_modules/d3-selection/src/selection/exit.js
  function exit_default() {
    return new Selection(this._exit || this._groups.map(sparse_default), this._parents);
  }

  // node_modules/d3-selection/src/selection/join.js
  function join_default(onenter, onupdate, onexit) {
    var enter = this.enter(), update = this, exit = this.exit();
    if (typeof onenter === "function") {
      enter = onenter(enter);
      if (enter) enter = enter.selection();
    } else {
      enter = enter.append(onenter + "");
    }
    if (onupdate != null) {
      update = onupdate(update);
      if (update) update = update.selection();
    }
    if (onexit == null) exit.remove();
    else onexit(exit);
    return enter && update ? enter.merge(update).order() : update;
  }

  // node_modules/d3-selection/src/selection/merge.js
  function merge_default(context) {
    var selection2 = context.selection ? context.selection() : context;
    for (var groups0 = this._groups, groups1 = selection2._groups, m0 = groups0.length, m1 = groups1.length, m = Math.min(m0, m1), merges = new Array(m0), j = 0; j < m; ++j) {
      for (var group0 = groups0[j], group1 = groups1[j], n = group0.length, merge = merges[j] = new Array(n), node, i = 0; i < n; ++i) {
        if (node = group0[i] || group1[i]) {
          merge[i] = node;
        }
      }
    }
    for (; j < m0; ++j) {
      merges[j] = groups0[j];
    }
    return new Selection(merges, this._parents);
  }

  // node_modules/d3-selection/src/selection/order.js
  function order_default() {
    for (var groups = this._groups, j = -1, m = groups.length; ++j < m; ) {
      for (var group = groups[j], i = group.length - 1, next = group[i], node; --i >= 0; ) {
        if (node = group[i]) {
          if (next && node.compareDocumentPosition(next) ^ 4) next.parentNode.insertBefore(node, next);
          next = node;
        }
      }
    }
    return this;
  }

  // node_modules/d3-selection/src/selection/sort.js
  function sort_default3(compare) {
    if (!compare) compare = ascending;
    function compareNode(a, b) {
      return a && b ? compare(a.__data__, b.__data__) : !a - !b;
    }
    for (var groups = this._groups, m = groups.length, sortgroups = new Array(m), j = 0; j < m; ++j) {
      for (var group = groups[j], n = group.length, sortgroup = sortgroups[j] = new Array(n), node, i = 0; i < n; ++i) {
        if (node = group[i]) {
          sortgroup[i] = node;
        }
      }
      sortgroup.sort(compareNode);
    }
    return new Selection(sortgroups, this._parents).order();
  }
  function ascending(a, b) {
    return a < b ? -1 : a > b ? 1 : a >= b ? 0 : NaN;
  }

  // node_modules/d3-selection/src/selection/call.js
  function call_default() {
    var callback = arguments[0];
    arguments[0] = this;
    callback.apply(null, arguments);
    return this;
  }

  // node_modules/d3-selection/src/selection/nodes.js
  function nodes_default() {
    return Array.from(this);
  }

  // node_modules/d3-selection/src/selection/node.js
  function node_default() {
    for (var groups = this._groups, j = 0, m = groups.length; j < m; ++j) {
      for (var group = groups[j], i = 0, n = group.length; i < n; ++i) {
        var node = group[i];
        if (node) return node;
      }
    }
    return null;
  }

  // node_modules/d3-selection/src/selection/size.js
  function size_default() {
    let size = 0;
    for (const node of this) ++size;
    return size;
  }

  // node_modules/d3-selection/src/selection/empty.js
  function empty_default() {
    return !this.node();
  }

  // node_modules/d3-selection/src/selection/each.js
  function each_default3(callback) {
    for (var groups = this._groups, j = 0, m = groups.length; j < m; ++j) {
      for (var group = groups[j], i = 0, n = group.length, node; i < n; ++i) {
        if (node = group[i]) callback.call(node, node.__data__, i, group);
      }
    }
    return this;
  }

  // node_modules/d3-selection/src/selection/attr.js
  function attrRemove(name) {
    return function() {
      this.removeAttribute(name);
    };
  }
  function attrRemoveNS(fullname) {
    return function() {
      this.removeAttributeNS(fullname.space, fullname.local);
    };
  }
  function attrConstant(name, value) {
    return function() {
      this.setAttribute(name, value);
    };
  }
  function attrConstantNS(fullname, value) {
    return function() {
      this.setAttributeNS(fullname.space, fullname.local, value);
    };
  }
  function attrFunction(name, value) {
    return function() {
      var v = value.apply(this, arguments);
      if (v == null) this.removeAttribute(name);
      else this.setAttribute(name, v);
    };
  }
  function attrFunctionNS(fullname, value) {
    return function() {
      var v = value.apply(this, arguments);
      if (v == null) this.removeAttributeNS(fullname.space, fullname.local);
      else this.setAttributeNS(fullname.space, fullname.local, v);
    };
  }
  function attr_default(name, value) {
    var fullname = namespace_default(name);
    if (arguments.length < 2) {
      var node = this.node();
      return fullname.local ? node.getAttributeNS(fullname.space, fullname.local) : node.getAttribute(fullname);
    }
    return this.each((value == null ? fullname.local ? attrRemoveNS : attrRemove : typeof value === "function" ? fullname.local ? attrFunctionNS : attrFunction : fullname.local ? attrConstantNS : attrConstant)(fullname, value));
  }

  // node_modules/d3-selection/src/window.js
  function window_default(node) {
    return node.ownerDocument && node.ownerDocument.defaultView || node.document && node || node.defaultView;
  }

  // node_modules/d3-selection/src/selection/style.js
  function styleRemove(name) {
    return function() {
      this.style.removeProperty(name);
    };
  }
  function styleConstant(name, value, priority) {
    return function() {
      this.style.setProperty(name, value, priority);
    };
  }
  function styleFunction(name, value, priority) {
    return function() {
      var v = value.apply(this, arguments);
      if (v == null) this.style.removeProperty(name);
      else this.style.setProperty(name, v, priority);
    };
  }
  function style_default(name, value, priority) {
    return arguments.length > 1 ? this.each((value == null ? styleRemove : typeof value === "function" ? styleFunction : styleConstant)(name, value, priority == null ? "" : priority)) : styleValue(this.node(), name);
  }
  function styleValue(node, name) {
    return node.style.getPropertyValue(name) || window_default(node).getComputedStyle(node, null).getPropertyValue(name);
  }

  // node_modules/d3-selection/src/selection/property.js
  function propertyRemove(name) {
    return function() {
      delete this[name];
    };
  }
  function propertyConstant(name, value) {
    return function() {
      this[name] = value;
    };
  }
  function propertyFunction(name, value) {
    return function() {
      var v = value.apply(this, arguments);
      if (v == null) delete this[name];
      else this[name] = v;
    };
  }
  function property_default(name, value) {
    return arguments.length > 1 ? this.each((value == null ? propertyRemove : typeof value === "function" ? propertyFunction : propertyConstant)(name, value)) : this.node()[name];
  }

  // node_modules/d3-selection/src/selection/classed.js
  function classArray(string) {
    return string.trim().split(/^|\s+/);
  }
  function classList(node) {
    return node.classList || new ClassList(node);
  }
  function ClassList(node) {
    this._node = node;
    this._names = classArray(node.getAttribute("class") || "");
  }
  ClassList.prototype = {
    add: function(name) {
      var i = this._names.indexOf(name);
      if (i < 0) {
        this._names.push(name);
        this._node.setAttribute("class", this._names.join(" "));
      }
    },
    remove: function(name) {
      var i = this._names.indexOf(name);
      if (i >= 0) {
        this._names.splice(i, 1);
        this._node.setAttribute("class", this._names.join(" "));
      }
    },
    contains: function(name) {
      return this._names.indexOf(name) >= 0;
    }
  };
  function classedAdd(node, names) {
    var list = classList(node), i = -1, n = names.length;
    while (++i < n) list.add(names[i]);
  }
  function classedRemove(node, names) {
    var list = classList(node), i = -1, n = names.length;
    while (++i < n) list.remove(names[i]);
  }
  function classedTrue(names) {
    return function() {
      classedAdd(this, names);
    };
  }
  function classedFalse(names) {
    return function() {
      classedRemove(this, names);
    };
  }
  function classedFunction(names, value) {
    return function() {
      (value.apply(this, arguments) ? classedAdd : classedRemove)(this, names);
    };
  }
  function classed_default(name, value) {
    var names = classArray(name + "");
    if (arguments.length < 2) {
      var list = classList(this.node()), i = -1, n = names.length;
      while (++i < n) if (!list.contains(names[i])) return false;
      return true;
    }
    return this.each((typeof value === "function" ? classedFunction : value ? classedTrue : classedFalse)(names, value));
  }

  // node_modules/d3-selection/src/selection/text.js
  function textRemove() {
    this.textContent = "";
  }
  function textConstant(value) {
    return function() {
      this.textContent = value;
    };
  }
  function textFunction(value) {
    return function() {
      var v = value.apply(this, arguments);
      this.textContent = v == null ? "" : v;
    };
  }
  function text_default(value) {
    return arguments.length ? this.each(value == null ? textRemove : (typeof value === "function" ? textFunction : textConstant)(value)) : this.node().textContent;
  }

  // node_modules/d3-selection/src/selection/html.js
  function htmlRemove() {
    this.innerHTML = "";
  }
  function htmlConstant(value) {
    return function() {
      this.innerHTML = value;
    };
  }
  function htmlFunction(value) {
    return function() {
      var v = value.apply(this, arguments);
      this.innerHTML = v == null ? "" : v;
    };
  }
  function html_default(value) {
    return arguments.length ? this.each(value == null ? htmlRemove : (typeof value === "function" ? htmlFunction : htmlConstant)(value)) : this.node().innerHTML;
  }

  // node_modules/d3-selection/src/selection/raise.js
  function raise() {
    if (this.nextSibling) this.parentNode.appendChild(this);
  }
  function raise_default() {
    return this.each(raise);
  }

  // node_modules/d3-selection/src/selection/lower.js
  function lower() {
    if (this.previousSibling) this.parentNode.insertBefore(this, this.parentNode.firstChild);
  }
  function lower_default() {
    return this.each(lower);
  }

  // node_modules/d3-selection/src/selection/append.js
  function append_default(name) {
    var create2 = typeof name === "function" ? name : creator_default(name);
    return this.select(function() {
      return this.appendChild(create2.apply(this, arguments));
    });
  }

  // node_modules/d3-selection/src/selection/insert.js
  function constantNull() {
    return null;
  }
  function insert_default(name, before) {
    var create2 = typeof name === "function" ? name : creator_default(name), select = before == null ? constantNull : typeof before === "function" ? before : selector_default(before);
    return this.select(function() {
      return this.insertBefore(create2.apply(this, arguments), select.apply(this, arguments) || null);
    });
  }

  // node_modules/d3-selection/src/selection/remove.js
  function remove() {
    var parent = this.parentNode;
    if (parent) parent.removeChild(this);
  }
  function remove_default() {
    return this.each(remove);
  }

  // node_modules/d3-selection/src/selection/clone.js
  function selection_cloneShallow() {
    var clone = this.cloneNode(false), parent = this.parentNode;
    return parent ? parent.insertBefore(clone, this.nextSibling) : clone;
  }
  function selection_cloneDeep() {
    var clone = this.cloneNode(true), parent = this.parentNode;
    return parent ? parent.insertBefore(clone, this.nextSibling) : clone;
  }
  function clone_default(deep) {
    return this.select(deep ? selection_cloneDeep : selection_cloneShallow);
  }

  // node_modules/d3-selection/src/selection/datum.js
  function datum_default(value) {
    return arguments.length ? this.property("__data__", value) : this.node().__data__;
  }

  // node_modules/d3-selection/src/selection/on.js
  function contextListener(listener) {
    return function(event) {
      listener.call(this, event, this.__data__);
    };
  }
  function parseTypenames(typenames) {
    return typenames.trim().split(/^|\s+/).map(function(t) {
      var name = "", i = t.indexOf(".");
      if (i >= 0) name = t.slice(i + 1), t = t.slice(0, i);
      return { type: t, name };
    });
  }
  function onRemove(typename) {
    return function() {
      var on = this.__on;
      if (!on) return;
      for (var j = 0, i = -1, m = on.length, o; j < m; ++j) {
        if (o = on[j], (!typename.type || o.type === typename.type) && o.name === typename.name) {
          this.removeEventListener(o.type, o.listener, o.options);
        } else {
          on[++i] = o;
        }
      }
      if (++i) on.length = i;
      else delete this.__on;
    };
  }
  function onAdd(typename, value, options) {
    return function() {
      var on = this.__on, o, listener = contextListener(value);
      if (on) for (var j = 0, m = on.length; j < m; ++j) {
        if ((o = on[j]).type === typename.type && o.name === typename.name) {
          this.removeEventListener(o.type, o.listener, o.options);
          this.addEventListener(o.type, o.listener = listener, o.options = options);
          o.value = value;
          return;
        }
      }
      this.addEventListener(typename.type, listener, options);
      o = { type: typename.type, name: typename.name, value, listener, options };
      if (!on) this.__on = [o];
      else on.push(o);
    };
  }
  function on_default(typename, value, options) {
    var typenames = parseTypenames(typename + ""), i, n = typenames.length, t;
    if (arguments.length < 2) {
      var on = this.node().__on;
      if (on) for (var j = 0, m = on.length, o; j < m; ++j) {
        for (i = 0, o = on[j]; i < n; ++i) {
          if ((t = typenames[i]).type === o.type && t.name === o.name) {
            return o.value;
          }
        }
      }
      return;
    }
    on = value ? onAdd : onRemove;
    for (i = 0; i < n; ++i) this.each(on(typenames[i], value, options));
    return this;
  }

  // node_modules/d3-selection/src/selection/dispatch.js
  function dispatchEvent(node, type, params) {
    var window2 = window_default(node), event = window2.CustomEvent;
    if (typeof event === "function") {
      event = new event(type, params);
    } else {
      event = window2.document.createEvent("Event");
      if (params) event.initEvent(type, params.bubbles, params.cancelable), event.detail = params.detail;
      else event.initEvent(type, false, false);
    }
    node.dispatchEvent(event);
  }
  function dispatchConstant(type, params) {
    return function() {
      return dispatchEvent(this, type, params);
    };
  }
  function dispatchFunction(type, params) {
    return function() {
      return dispatchEvent(this, type, params.apply(this, arguments));
    };
  }
  function dispatch_default(type, params) {
    return this.each((typeof params === "function" ? dispatchFunction : dispatchConstant)(type, params));
  }

  // node_modules/d3-selection/src/selection/iterator.js
  function* iterator_default2() {
    for (var groups = this._groups, j = 0, m = groups.length; j < m; ++j) {
      for (var group = groups[j], i = 0, n = group.length, node; i < n; ++i) {
        if (node = group[i]) yield node;
      }
    }
  }

  // node_modules/d3-selection/src/selection/index.js
  var root = [null];
  function Selection(groups, parents) {
    this._groups = groups;
    this._parents = parents;
  }
  function selection() {
    return new Selection([[document.documentElement]], root);
  }
  function selection_selection() {
    return this;
  }
  Selection.prototype = selection.prototype = {
    constructor: Selection,
    select: select_default,
    selectAll: selectAll_default,
    selectChild: selectChild_default,
    selectChildren: selectChildren_default,
    filter: filter_default,
    data: data_default,
    enter: enter_default,
    exit: exit_default,
    join: join_default,
    merge: merge_default,
    selection: selection_selection,
    order: order_default,
    sort: sort_default3,
    call: call_default,
    nodes: nodes_default,
    node: node_default,
    size: size_default,
    empty: empty_default,
    each: each_default3,
    attr: attr_default,
    style: style_default,
    property: property_default,
    classed: classed_default,
    text: text_default,
    html: html_default,
    raise: raise_default,
    lower: lower_default,
    append: append_default,
    insert: insert_default,
    remove: remove_default,
    clone: clone_default,
    datum: datum_default,
    on: on_default,
    dispatch: dispatch_default,
    [Symbol.iterator]: iterator_default2
  };
  var selection_default = selection;

  // node_modules/d3-selection/src/select.js
  function select_default2(selector) {
    return typeof selector === "string" ? new Selection([[document.querySelector(selector)]], [document.documentElement]) : new Selection([[selector]], root);
  }

  // node_modules/d3-dispatch/src/dispatch.js
  var noop = { value: () => {
  } };
  function dispatch() {
    for (var i = 0, n = arguments.length, _ = {}, t; i < n; ++i) {
      if (!(t = arguments[i] + "") || t in _ || /[\s.]/.test(t)) throw new Error("illegal type: " + t);
      _[t] = [];
    }
    return new Dispatch(_);
  }
  function Dispatch(_) {
    this._ = _;
  }
  function parseTypenames2(typenames, types) {
    return typenames.trim().split(/^|\s+/).map(function(t) {
      var name = "", i = t.indexOf(".");
      if (i >= 0) name = t.slice(i + 1), t = t.slice(0, i);
      if (t && !types.hasOwnProperty(t)) throw new Error("unknown type: " + t);
      return { type: t, name };
    });
  }
  Dispatch.prototype = dispatch.prototype = {
    constructor: Dispatch,
    on: function(typename, callback) {
      var _ = this._, T = parseTypenames2(typename + "", _), t, i = -1, n = T.length;
      if (arguments.length < 2) {
        while (++i < n) if ((t = (typename = T[i]).type) && (t = get(_[t], typename.name))) return t;
        return;
      }
      if (callback != null && typeof callback !== "function") throw new Error("invalid callback: " + callback);
      while (++i < n) {
        if (t = (typename = T[i]).type) _[t] = set(_[t], typename.name, callback);
        else if (callback == null) for (t in _) _[t] = set(_[t], typename.name, null);
      }
      return this;
    },
    copy: function() {
      var copy = {}, _ = this._;
      for (var t in _) copy[t] = _[t].slice();
      return new Dispatch(copy);
    },
    call: function(type, that) {
      if ((n = arguments.length - 2) > 0) for (var args = new Array(n), i = 0, n, t; i < n; ++i) args[i] = arguments[i + 2];
      if (!this._.hasOwnProperty(type)) throw new Error("unknown type: " + type);
      for (t = this._[type], i = 0, n = t.length; i < n; ++i) t[i].value.apply(that, args);
    },
    apply: function(type, that, args) {
      if (!this._.hasOwnProperty(type)) throw new Error("unknown type: " + type);
      for (var t = this._[type], i = 0, n = t.length; i < n; ++i) t[i].value.apply(that, args);
    }
  };
  function get(type, name) {
    for (var i = 0, n = type.length, c; i < n; ++i) {
      if ((c = type[i]).name === name) {
        return c.value;
      }
    }
  }
  function set(type, name, callback) {
    for (var i = 0, n = type.length; i < n; ++i) {
      if (type[i].name === name) {
        type[i] = noop, type = type.slice(0, i).concat(type.slice(i + 1));
        break;
      }
    }
    if (callback != null) type.push({ name, value: callback });
    return type;
  }
  var dispatch_default2 = dispatch;

  // node_modules/d3-timer/src/timer.js
  var frame = 0;
  var timeout = 0;
  var interval = 0;
  var pokeDelay = 1e3;
  var taskHead;
  var taskTail;
  var clockLast = 0;
  var clockNow = 0;
  var clockSkew = 0;
  var clock = typeof performance === "object" && performance.now ? performance : Date;
  var setFrame = typeof window === "object" && window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : function(f) {
    setTimeout(f, 17);
  };
  function now() {
    return clockNow || (setFrame(clearNow), clockNow = clock.now() + clockSkew);
  }
  function clearNow() {
    clockNow = 0;
  }
  function Timer() {
    this._call = this._time = this._next = null;
  }
  Timer.prototype = timer.prototype = {
    constructor: Timer,
    restart: function(callback, delay, time) {
      if (typeof callback !== "function") throw new TypeError("callback is not a function");
      time = (time == null ? now() : +time) + (delay == null ? 0 : +delay);
      if (!this._next && taskTail !== this) {
        if (taskTail) taskTail._next = this;
        else taskHead = this;
        taskTail = this;
      }
      this._call = callback;
      this._time = time;
      sleep();
    },
    stop: function() {
      if (this._call) {
        this._call = null;
        this._time = Infinity;
        sleep();
      }
    }
  };
  function timer(callback, delay, time) {
    var t = new Timer();
    t.restart(callback, delay, time);
    return t;
  }
  function timerFlush() {
    now();
    ++frame;
    var t = taskHead, e;
    while (t) {
      if ((e = clockNow - t._time) >= 0) t._call.call(null, e);
      t = t._next;
    }
    --frame;
  }
  function wake() {
    clockNow = (clockLast = clock.now()) + clockSkew;
    frame = timeout = 0;
    try {
      timerFlush();
    } finally {
      frame = 0;
      nap();
      clockNow = 0;
    }
  }
  function poke() {
    var now2 = clock.now(), delay = now2 - clockLast;
    if (delay > pokeDelay) clockSkew -= delay, clockLast = now2;
  }
  function nap() {
    var t0, t1 = taskHead, t2, time = Infinity;
    while (t1) {
      if (t1._call) {
        if (time > t1._time) time = t1._time;
        t0 = t1, t1 = t1._next;
      } else {
        t2 = t1._next, t1._next = null;
        t1 = t0 ? t0._next = t2 : taskHead = t2;
      }
    }
    taskTail = t0;
    sleep(time);
  }
  function sleep(time) {
    if (frame) return;
    if (timeout) timeout = clearTimeout(timeout);
    var delay = time - clockNow;
    if (delay > 24) {
      if (time < Infinity) timeout = setTimeout(wake, time - clock.now() - clockSkew);
      if (interval) interval = clearInterval(interval);
    } else {
      if (!interval) clockLast = clock.now(), interval = setInterval(poke, pokeDelay);
      frame = 1, setFrame(wake);
    }
  }

  // node_modules/d3-timer/src/timeout.js
  function timeout_default(callback, delay, time) {
    var t = new Timer();
    delay = delay == null ? 0 : +delay;
    t.restart((elapsed) => {
      t.stop();
      callback(elapsed + delay);
    }, delay, time);
    return t;
  }

  // node_modules/d3-transition/src/transition/schedule.js
  var emptyOn = dispatch_default2("start", "end", "cancel", "interrupt");
  var emptyTween = [];
  var CREATED = 0;
  var SCHEDULED = 1;
  var STARTING = 2;
  var STARTED = 3;
  var RUNNING = 4;
  var ENDING = 5;
  var ENDED = 6;
  function schedule_default(node, name, id2, index, group, timing) {
    var schedules = node.__transition;
    if (!schedules) node.__transition = {};
    else if (id2 in schedules) return;
    create(node, id2, {
      name,
      index,
      // For context during callback.
      group,
      // For context during callback.
      on: emptyOn,
      tween: emptyTween,
      time: timing.time,
      delay: timing.delay,
      duration: timing.duration,
      ease: timing.ease,
      timer: null,
      state: CREATED
    });
  }
  function init(node, id2) {
    var schedule = get2(node, id2);
    if (schedule.state > CREATED) throw new Error("too late; already scheduled");
    return schedule;
  }
  function set2(node, id2) {
    var schedule = get2(node, id2);
    if (schedule.state > STARTED) throw new Error("too late; already running");
    return schedule;
  }
  function get2(node, id2) {
    var schedule = node.__transition;
    if (!schedule || !(schedule = schedule[id2])) throw new Error("transition not found");
    return schedule;
  }
  function create(node, id2, self) {
    var schedules = node.__transition, tween;
    schedules[id2] = self;
    self.timer = timer(schedule, 0, self.time);
    function schedule(elapsed) {
      self.state = SCHEDULED;
      self.timer.restart(start2, self.delay, self.time);
      if (self.delay <= elapsed) start2(elapsed - self.delay);
    }
    function start2(elapsed) {
      var i, j, n, o;
      if (self.state !== SCHEDULED) return stop();
      for (i in schedules) {
        o = schedules[i];
        if (o.name !== self.name) continue;
        if (o.state === STARTED) return timeout_default(start2);
        if (o.state === RUNNING) {
          o.state = ENDED;
          o.timer.stop();
          o.on.call("interrupt", node, node.__data__, o.index, o.group);
          delete schedules[i];
        } else if (+i < id2) {
          o.state = ENDED;
          o.timer.stop();
          o.on.call("cancel", node, node.__data__, o.index, o.group);
          delete schedules[i];
        }
      }
      timeout_default(function() {
        if (self.state === STARTED) {
          self.state = RUNNING;
          self.timer.restart(tick, self.delay, self.time);
          tick(elapsed);
        }
      });
      self.state = STARTING;
      self.on.call("start", node, node.__data__, self.index, self.group);
      if (self.state !== STARTING) return;
      self.state = STARTED;
      tween = new Array(n = self.tween.length);
      for (i = 0, j = -1; i < n; ++i) {
        if (o = self.tween[i].value.call(node, node.__data__, self.index, self.group)) {
          tween[++j] = o;
        }
      }
      tween.length = j + 1;
    }
    function tick(elapsed) {
      var t = elapsed < self.duration ? self.ease.call(null, elapsed / self.duration) : (self.timer.restart(stop), self.state = ENDING, 1), i = -1, n = tween.length;
      while (++i < n) {
        tween[i].call(node, t);
      }
      if (self.state === ENDING) {
        self.on.call("end", node, node.__data__, self.index, self.group);
        stop();
      }
    }
    function stop() {
      self.state = ENDED;
      self.timer.stop();
      delete schedules[id2];
      for (var i in schedules) return;
      delete node.__transition;
    }
  }

  // node_modules/d3-transition/src/interrupt.js
  function interrupt_default(node, name) {
    var schedules = node.__transition, schedule, active, empty2 = true, i;
    if (!schedules) return;
    name = name == null ? null : name + "";
    for (i in schedules) {
      if ((schedule = schedules[i]).name !== name) {
        empty2 = false;
        continue;
      }
      active = schedule.state > STARTING && schedule.state < ENDING;
      schedule.state = ENDED;
      schedule.timer.stop();
      schedule.on.call(active ? "interrupt" : "cancel", node, node.__data__, schedule.index, schedule.group);
      delete schedules[i];
    }
    if (empty2) delete node.__transition;
  }

  // node_modules/d3-transition/src/selection/interrupt.js
  function interrupt_default2(name) {
    return this.each(function() {
      interrupt_default(this, name);
    });
  }

  // node_modules/d3-color/src/define.js
  function define_default(constructor, factory, prototype) {
    constructor.prototype = factory.prototype = prototype;
    prototype.constructor = constructor;
  }
  function extend(parent, definition) {
    var prototype = Object.create(parent.prototype);
    for (var key in definition) prototype[key] = definition[key];
    return prototype;
  }

  // node_modules/d3-color/src/color.js
  function Color() {
  }
  var darker = 0.7;
  var brighter = 1 / darker;
  var reI = "\\s*([+-]?\\d+)\\s*";
  var reN = "\\s*([+-]?(?:\\d*\\.)?\\d+(?:[eE][+-]?\\d+)?)\\s*";
  var reP = "\\s*([+-]?(?:\\d*\\.)?\\d+(?:[eE][+-]?\\d+)?)%\\s*";
  var reHex = /^#([0-9a-f]{3,8})$/;
  var reRgbInteger = new RegExp(`^rgb\\(${reI},${reI},${reI}\\)$`);
  var reRgbPercent = new RegExp(`^rgb\\(${reP},${reP},${reP}\\)$`);
  var reRgbaInteger = new RegExp(`^rgba\\(${reI},${reI},${reI},${reN}\\)$`);
  var reRgbaPercent = new RegExp(`^rgba\\(${reP},${reP},${reP},${reN}\\)$`);
  var reHslPercent = new RegExp(`^hsl\\(${reN},${reP},${reP}\\)$`);
  var reHslaPercent = new RegExp(`^hsla\\(${reN},${reP},${reP},${reN}\\)$`);
  var named = {
    aliceblue: 15792383,
    antiquewhite: 16444375,
    aqua: 65535,
    aquamarine: 8388564,
    azure: 15794175,
    beige: 16119260,
    bisque: 16770244,
    black: 0,
    blanchedalmond: 16772045,
    blue: 255,
    blueviolet: 9055202,
    brown: 10824234,
    burlywood: 14596231,
    cadetblue: 6266528,
    chartreuse: 8388352,
    chocolate: 13789470,
    coral: 16744272,
    cornflowerblue: 6591981,
    cornsilk: 16775388,
    crimson: 14423100,
    cyan: 65535,
    darkblue: 139,
    darkcyan: 35723,
    darkgoldenrod: 12092939,
    darkgray: 11119017,
    darkgreen: 25600,
    darkgrey: 11119017,
    darkkhaki: 12433259,
    darkmagenta: 9109643,
    darkolivegreen: 5597999,
    darkorange: 16747520,
    darkorchid: 10040012,
    darkred: 9109504,
    darksalmon: 15308410,
    darkseagreen: 9419919,
    darkslateblue: 4734347,
    darkslategray: 3100495,
    darkslategrey: 3100495,
    darkturquoise: 52945,
    darkviolet: 9699539,
    deeppink: 16716947,
    deepskyblue: 49151,
    dimgray: 6908265,
    dimgrey: 6908265,
    dodgerblue: 2003199,
    firebrick: 11674146,
    floralwhite: 16775920,
    forestgreen: 2263842,
    fuchsia: 16711935,
    gainsboro: 14474460,
    ghostwhite: 16316671,
    gold: 16766720,
    goldenrod: 14329120,
    gray: 8421504,
    green: 32768,
    greenyellow: 11403055,
    grey: 8421504,
    honeydew: 15794160,
    hotpink: 16738740,
    indianred: 13458524,
    indigo: 4915330,
    ivory: 16777200,
    khaki: 15787660,
    lavender: 15132410,
    lavenderblush: 16773365,
    lawngreen: 8190976,
    lemonchiffon: 16775885,
    lightblue: 11393254,
    lightcoral: 15761536,
    lightcyan: 14745599,
    lightgoldenrodyellow: 16448210,
    lightgray: 13882323,
    lightgreen: 9498256,
    lightgrey: 13882323,
    lightpink: 16758465,
    lightsalmon: 16752762,
    lightseagreen: 2142890,
    lightskyblue: 8900346,
    lightslategray: 7833753,
    lightslategrey: 7833753,
    lightsteelblue: 11584734,
    lightyellow: 16777184,
    lime: 65280,
    limegreen: 3329330,
    linen: 16445670,
    magenta: 16711935,
    maroon: 8388608,
    mediumaquamarine: 6737322,
    mediumblue: 205,
    mediumorchid: 12211667,
    mediumpurple: 9662683,
    mediumseagreen: 3978097,
    mediumslateblue: 8087790,
    mediumspringgreen: 64154,
    mediumturquoise: 4772300,
    mediumvioletred: 13047173,
    midnightblue: 1644912,
    mintcream: 16121850,
    mistyrose: 16770273,
    moccasin: 16770229,
    navajowhite: 16768685,
    navy: 128,
    oldlace: 16643558,
    olive: 8421376,
    olivedrab: 7048739,
    orange: 16753920,
    orangered: 16729344,
    orchid: 14315734,
    palegoldenrod: 15657130,
    palegreen: 10025880,
    paleturquoise: 11529966,
    palevioletred: 14381203,
    papayawhip: 16773077,
    peachpuff: 16767673,
    peru: 13468991,
    pink: 16761035,
    plum: 14524637,
    powderblue: 11591910,
    purple: 8388736,
    rebeccapurple: 6697881,
    red: 16711680,
    rosybrown: 12357519,
    royalblue: 4286945,
    saddlebrown: 9127187,
    salmon: 16416882,
    sandybrown: 16032864,
    seagreen: 3050327,
    seashell: 16774638,
    sienna: 10506797,
    silver: 12632256,
    skyblue: 8900331,
    slateblue: 6970061,
    slategray: 7372944,
    slategrey: 7372944,
    snow: 16775930,
    springgreen: 65407,
    steelblue: 4620980,
    tan: 13808780,
    teal: 32896,
    thistle: 14204888,
    tomato: 16737095,
    turquoise: 4251856,
    violet: 15631086,
    wheat: 16113331,
    white: 16777215,
    whitesmoke: 16119285,
    yellow: 16776960,
    yellowgreen: 10145074
  };
  define_default(Color, color, {
    copy(channels) {
      return Object.assign(new this.constructor(), this, channels);
    },
    displayable() {
      return this.rgb().displayable();
    },
    hex: color_formatHex,
    // Deprecated! Use color.formatHex.
    formatHex: color_formatHex,
    formatHex8: color_formatHex8,
    formatHsl: color_formatHsl,
    formatRgb: color_formatRgb,
    toString: color_formatRgb
  });
  function color_formatHex() {
    return this.rgb().formatHex();
  }
  function color_formatHex8() {
    return this.rgb().formatHex8();
  }
  function color_formatHsl() {
    return hslConvert(this).formatHsl();
  }
  function color_formatRgb() {
    return this.rgb().formatRgb();
  }
  function color(format) {
    var m, l;
    format = (format + "").trim().toLowerCase();
    return (m = reHex.exec(format)) ? (l = m[1].length, m = parseInt(m[1], 16), l === 6 ? rgbn(m) : l === 3 ? new Rgb(m >> 8 & 15 | m >> 4 & 240, m >> 4 & 15 | m & 240, (m & 15) << 4 | m & 15, 1) : l === 8 ? rgba(m >> 24 & 255, m >> 16 & 255, m >> 8 & 255, (m & 255) / 255) : l === 4 ? rgba(m >> 12 & 15 | m >> 8 & 240, m >> 8 & 15 | m >> 4 & 240, m >> 4 & 15 | m & 240, ((m & 15) << 4 | m & 15) / 255) : null) : (m = reRgbInteger.exec(format)) ? new Rgb(m[1], m[2], m[3], 1) : (m = reRgbPercent.exec(format)) ? new Rgb(m[1] * 255 / 100, m[2] * 255 / 100, m[3] * 255 / 100, 1) : (m = reRgbaInteger.exec(format)) ? rgba(m[1], m[2], m[3], m[4]) : (m = reRgbaPercent.exec(format)) ? rgba(m[1] * 255 / 100, m[2] * 255 / 100, m[3] * 255 / 100, m[4]) : (m = reHslPercent.exec(format)) ? hsla(m[1], m[2] / 100, m[3] / 100, 1) : (m = reHslaPercent.exec(format)) ? hsla(m[1], m[2] / 100, m[3] / 100, m[4]) : named.hasOwnProperty(format) ? rgbn(named[format]) : format === "transparent" ? new Rgb(NaN, NaN, NaN, 0) : null;
  }
  function rgbn(n) {
    return new Rgb(n >> 16 & 255, n >> 8 & 255, n & 255, 1);
  }
  function rgba(r, g, b, a) {
    if (a <= 0) r = g = b = NaN;
    return new Rgb(r, g, b, a);
  }
  function rgbConvert(o) {
    if (!(o instanceof Color)) o = color(o);
    if (!o) return new Rgb();
    o = o.rgb();
    return new Rgb(o.r, o.g, o.b, o.opacity);
  }
  function rgb(r, g, b, opacity) {
    return arguments.length === 1 ? rgbConvert(r) : new Rgb(r, g, b, opacity == null ? 1 : opacity);
  }
  function Rgb(r, g, b, opacity) {
    this.r = +r;
    this.g = +g;
    this.b = +b;
    this.opacity = +opacity;
  }
  define_default(Rgb, rgb, extend(Color, {
    brighter(k) {
      k = k == null ? brighter : Math.pow(brighter, k);
      return new Rgb(this.r * k, this.g * k, this.b * k, this.opacity);
    },
    darker(k) {
      k = k == null ? darker : Math.pow(darker, k);
      return new Rgb(this.r * k, this.g * k, this.b * k, this.opacity);
    },
    rgb() {
      return this;
    },
    clamp() {
      return new Rgb(clampi(this.r), clampi(this.g), clampi(this.b), clampa(this.opacity));
    },
    displayable() {
      return -0.5 <= this.r && this.r < 255.5 && (-0.5 <= this.g && this.g < 255.5) && (-0.5 <= this.b && this.b < 255.5) && (0 <= this.opacity && this.opacity <= 1);
    },
    hex: rgb_formatHex,
    // Deprecated! Use color.formatHex.
    formatHex: rgb_formatHex,
    formatHex8: rgb_formatHex8,
    formatRgb: rgb_formatRgb,
    toString: rgb_formatRgb
  }));
  function rgb_formatHex() {
    return `#${hex(this.r)}${hex(this.g)}${hex(this.b)}`;
  }
  function rgb_formatHex8() {
    return `#${hex(this.r)}${hex(this.g)}${hex(this.b)}${hex((isNaN(this.opacity) ? 1 : this.opacity) * 255)}`;
  }
  function rgb_formatRgb() {
    const a = clampa(this.opacity);
    return `${a === 1 ? "rgb(" : "rgba("}${clampi(this.r)}, ${clampi(this.g)}, ${clampi(this.b)}${a === 1 ? ")" : `, ${a})`}`;
  }
  function clampa(opacity) {
    return isNaN(opacity) ? 1 : Math.max(0, Math.min(1, opacity));
  }
  function clampi(value) {
    return Math.max(0, Math.min(255, Math.round(value) || 0));
  }
  function hex(value) {
    value = clampi(value);
    return (value < 16 ? "0" : "") + value.toString(16);
  }
  function hsla(h, s, l, a) {
    if (a <= 0) h = s = l = NaN;
    else if (l <= 0 || l >= 1) h = s = NaN;
    else if (s <= 0) h = NaN;
    return new Hsl(h, s, l, a);
  }
  function hslConvert(o) {
    if (o instanceof Hsl) return new Hsl(o.h, o.s, o.l, o.opacity);
    if (!(o instanceof Color)) o = color(o);
    if (!o) return new Hsl();
    if (o instanceof Hsl) return o;
    o = o.rgb();
    var r = o.r / 255, g = o.g / 255, b = o.b / 255, min = Math.min(r, g, b), max = Math.max(r, g, b), h = NaN, s = max - min, l = (max + min) / 2;
    if (s) {
      if (r === max) h = (g - b) / s + (g < b) * 6;
      else if (g === max) h = (b - r) / s + 2;
      else h = (r - g) / s + 4;
      s /= l < 0.5 ? max + min : 2 - max - min;
      h *= 60;
    } else {
      s = l > 0 && l < 1 ? 0 : h;
    }
    return new Hsl(h, s, l, o.opacity);
  }
  function hsl(h, s, l, opacity) {
    return arguments.length === 1 ? hslConvert(h) : new Hsl(h, s, l, opacity == null ? 1 : opacity);
  }
  function Hsl(h, s, l, opacity) {
    this.h = +h;
    this.s = +s;
    this.l = +l;
    this.opacity = +opacity;
  }
  define_default(Hsl, hsl, extend(Color, {
    brighter(k) {
      k = k == null ? brighter : Math.pow(brighter, k);
      return new Hsl(this.h, this.s, this.l * k, this.opacity);
    },
    darker(k) {
      k = k == null ? darker : Math.pow(darker, k);
      return new Hsl(this.h, this.s, this.l * k, this.opacity);
    },
    rgb() {
      var h = this.h % 360 + (this.h < 0) * 360, s = isNaN(h) || isNaN(this.s) ? 0 : this.s, l = this.l, m2 = l + (l < 0.5 ? l : 1 - l) * s, m1 = 2 * l - m2;
      return new Rgb(
        hsl2rgb(h >= 240 ? h - 240 : h + 120, m1, m2),
        hsl2rgb(h, m1, m2),
        hsl2rgb(h < 120 ? h + 240 : h - 120, m1, m2),
        this.opacity
      );
    },
    clamp() {
      return new Hsl(clamph(this.h), clampt(this.s), clampt(this.l), clampa(this.opacity));
    },
    displayable() {
      return (0 <= this.s && this.s <= 1 || isNaN(this.s)) && (0 <= this.l && this.l <= 1) && (0 <= this.opacity && this.opacity <= 1);
    },
    formatHsl() {
      const a = clampa(this.opacity);
      return `${a === 1 ? "hsl(" : "hsla("}${clamph(this.h)}, ${clampt(this.s) * 100}%, ${clampt(this.l) * 100}%${a === 1 ? ")" : `, ${a})`}`;
    }
  }));
  function clamph(value) {
    value = (value || 0) % 360;
    return value < 0 ? value + 360 : value;
  }
  function clampt(value) {
    return Math.max(0, Math.min(1, value || 0));
  }
  function hsl2rgb(h, m1, m2) {
    return (h < 60 ? m1 + (m2 - m1) * h / 60 : h < 180 ? m2 : h < 240 ? m1 + (m2 - m1) * (240 - h) / 60 : m1) * 255;
  }

  // node_modules/d3-interpolate/src/basis.js
  function basis(t1, v0, v1, v2, v3) {
    var t2 = t1 * t1, t3 = t2 * t1;
    return ((1 - 3 * t1 + 3 * t2 - t3) * v0 + (4 - 6 * t2 + 3 * t3) * v1 + (1 + 3 * t1 + 3 * t2 - 3 * t3) * v2 + t3 * v3) / 6;
  }
  function basis_default(values) {
    var n = values.length - 1;
    return function(t) {
      var i = t <= 0 ? t = 0 : t >= 1 ? (t = 1, n - 1) : Math.floor(t * n), v1 = values[i], v2 = values[i + 1], v0 = i > 0 ? values[i - 1] : 2 * v1 - v2, v3 = i < n - 1 ? values[i + 2] : 2 * v2 - v1;
      return basis((t - i / n) * n, v0, v1, v2, v3);
    };
  }

  // node_modules/d3-interpolate/src/basisClosed.js
  function basisClosed_default(values) {
    var n = values.length;
    return function(t) {
      var i = Math.floor(((t %= 1) < 0 ? ++t : t) * n), v0 = values[(i + n - 1) % n], v1 = values[i % n], v2 = values[(i + 1) % n], v3 = values[(i + 2) % n];
      return basis((t - i / n) * n, v0, v1, v2, v3);
    };
  }

  // node_modules/d3-interpolate/src/constant.js
  var constant_default2 = (x) => () => x;

  // node_modules/d3-interpolate/src/color.js
  function linear(a, d) {
    return function(t) {
      return a + t * d;
    };
  }
  function exponential(a, b, y) {
    return a = Math.pow(a, y), b = Math.pow(b, y) - a, y = 1 / y, function(t) {
      return Math.pow(a + t * b, y);
    };
  }
  function gamma(y) {
    return (y = +y) === 1 ? nogamma : function(a, b) {
      return b - a ? exponential(a, b, y) : constant_default2(isNaN(a) ? b : a);
    };
  }
  function nogamma(a, b) {
    var d = b - a;
    return d ? linear(a, d) : constant_default2(isNaN(a) ? b : a);
  }

  // node_modules/d3-interpolate/src/rgb.js
  var rgb_default = (function rgbGamma(y) {
    var color2 = gamma(y);
    function rgb2(start2, end) {
      var r = color2((start2 = rgb(start2)).r, (end = rgb(end)).r), g = color2(start2.g, end.g), b = color2(start2.b, end.b), opacity = nogamma(start2.opacity, end.opacity);
      return function(t) {
        start2.r = r(t);
        start2.g = g(t);
        start2.b = b(t);
        start2.opacity = opacity(t);
        return start2 + "";
      };
    }
    rgb2.gamma = rgbGamma;
    return rgb2;
  })(1);
  function rgbSpline(spline) {
    return function(colors) {
      var n = colors.length, r = new Array(n), g = new Array(n), b = new Array(n), i, color2;
      for (i = 0; i < n; ++i) {
        color2 = rgb(colors[i]);
        r[i] = color2.r || 0;
        g[i] = color2.g || 0;
        b[i] = color2.b || 0;
      }
      r = spline(r);
      g = spline(g);
      b = spline(b);
      color2.opacity = 1;
      return function(t) {
        color2.r = r(t);
        color2.g = g(t);
        color2.b = b(t);
        return color2 + "";
      };
    };
  }
  var rgbBasis = rgbSpline(basis_default);
  var rgbBasisClosed = rgbSpline(basisClosed_default);

  // node_modules/d3-interpolate/src/number.js
  function number_default(a, b) {
    return a = +a, b = +b, function(t) {
      return a * (1 - t) + b * t;
    };
  }

  // node_modules/d3-interpolate/src/string.js
  var reA = /[-+]?(?:\d+\.?\d*|\.?\d+)(?:[eE][-+]?\d+)?/g;
  var reB = new RegExp(reA.source, "g");
  function zero(b) {
    return function() {
      return b;
    };
  }
  function one(b) {
    return function(t) {
      return b(t) + "";
    };
  }
  function string_default(a, b) {
    var bi = reA.lastIndex = reB.lastIndex = 0, am, bm, bs, i = -1, s = [], q = [];
    a = a + "", b = b + "";
    while ((am = reA.exec(a)) && (bm = reB.exec(b))) {
      if ((bs = bm.index) > bi) {
        bs = b.slice(bi, bs);
        if (s[i]) s[i] += bs;
        else s[++i] = bs;
      }
      if ((am = am[0]) === (bm = bm[0])) {
        if (s[i]) s[i] += bm;
        else s[++i] = bm;
      } else {
        s[++i] = null;
        q.push({ i, x: number_default(am, bm) });
      }
      bi = reB.lastIndex;
    }
    if (bi < b.length) {
      bs = b.slice(bi);
      if (s[i]) s[i] += bs;
      else s[++i] = bs;
    }
    return s.length < 2 ? q[0] ? one(q[0].x) : zero(b) : (b = q.length, function(t) {
      for (var i2 = 0, o; i2 < b; ++i2) s[(o = q[i2]).i] = o.x(t);
      return s.join("");
    });
  }

  // node_modules/d3-interpolate/src/transform/decompose.js
  var degrees = 180 / Math.PI;
  var identity = {
    translateX: 0,
    translateY: 0,
    rotate: 0,
    skewX: 0,
    scaleX: 1,
    scaleY: 1
  };
  function decompose_default(a, b, c, d, e, f) {
    var scaleX, scaleY, skewX;
    if (scaleX = Math.sqrt(a * a + b * b)) a /= scaleX, b /= scaleX;
    if (skewX = a * c + b * d) c -= a * skewX, d -= b * skewX;
    if (scaleY = Math.sqrt(c * c + d * d)) c /= scaleY, d /= scaleY, skewX /= scaleY;
    if (a * d < b * c) a = -a, b = -b, skewX = -skewX, scaleX = -scaleX;
    return {
      translateX: e,
      translateY: f,
      rotate: Math.atan2(b, a) * degrees,
      skewX: Math.atan(skewX) * degrees,
      scaleX,
      scaleY
    };
  }

  // node_modules/d3-interpolate/src/transform/parse.js
  var svgNode;
  function parseCss(value) {
    const m = new (typeof DOMMatrix === "function" ? DOMMatrix : WebKitCSSMatrix)(value + "");
    return m.isIdentity ? identity : decompose_default(m.a, m.b, m.c, m.d, m.e, m.f);
  }
  function parseSvg(value) {
    if (value == null) return identity;
    if (!svgNode) svgNode = document.createElementNS("http://www.w3.org/2000/svg", "g");
    svgNode.setAttribute("transform", value);
    if (!(value = svgNode.transform.baseVal.consolidate())) return identity;
    value = value.matrix;
    return decompose_default(value.a, value.b, value.c, value.d, value.e, value.f);
  }

  // node_modules/d3-interpolate/src/transform/index.js
  function interpolateTransform(parse, pxComma, pxParen, degParen) {
    function pop(s) {
      return s.length ? s.pop() + " " : "";
    }
    function translate(xa, ya, xb, yb, s, q) {
      if (xa !== xb || ya !== yb) {
        var i = s.push("translate(", null, pxComma, null, pxParen);
        q.push({ i: i - 4, x: number_default(xa, xb) }, { i: i - 2, x: number_default(ya, yb) });
      } else if (xb || yb) {
        s.push("translate(" + xb + pxComma + yb + pxParen);
      }
    }
    function rotate(a, b, s, q) {
      if (a !== b) {
        if (a - b > 180) b += 360;
        else if (b - a > 180) a += 360;
        q.push({ i: s.push(pop(s) + "rotate(", null, degParen) - 2, x: number_default(a, b) });
      } else if (b) {
        s.push(pop(s) + "rotate(" + b + degParen);
      }
    }
    function skewX(a, b, s, q) {
      if (a !== b) {
        q.push({ i: s.push(pop(s) + "skewX(", null, degParen) - 2, x: number_default(a, b) });
      } else if (b) {
        s.push(pop(s) + "skewX(" + b + degParen);
      }
    }
    function scale(xa, ya, xb, yb, s, q) {
      if (xa !== xb || ya !== yb) {
        var i = s.push(pop(s) + "scale(", null, ",", null, ")");
        q.push({ i: i - 4, x: number_default(xa, xb) }, { i: i - 2, x: number_default(ya, yb) });
      } else if (xb !== 1 || yb !== 1) {
        s.push(pop(s) + "scale(" + xb + "," + yb + ")");
      }
    }
    return function(a, b) {
      var s = [], q = [];
      a = parse(a), b = parse(b);
      translate(a.translateX, a.translateY, b.translateX, b.translateY, s, q);
      rotate(a.rotate, b.rotate, s, q);
      skewX(a.skewX, b.skewX, s, q);
      scale(a.scaleX, a.scaleY, b.scaleX, b.scaleY, s, q);
      a = b = null;
      return function(t) {
        var i = -1, n = q.length, o;
        while (++i < n) s[(o = q[i]).i] = o.x(t);
        return s.join("");
      };
    };
  }
  var interpolateTransformCss = interpolateTransform(parseCss, "px, ", "px)", "deg)");
  var interpolateTransformSvg = interpolateTransform(parseSvg, ", ", ")", ")");

  // node_modules/d3-transition/src/transition/tween.js
  function tweenRemove(id2, name) {
    var tween0, tween1;
    return function() {
      var schedule = set2(this, id2), tween = schedule.tween;
      if (tween !== tween0) {
        tween1 = tween0 = tween;
        for (var i = 0, n = tween1.length; i < n; ++i) {
          if (tween1[i].name === name) {
            tween1 = tween1.slice();
            tween1.splice(i, 1);
            break;
          }
        }
      }
      schedule.tween = tween1;
    };
  }
  function tweenFunction(id2, name, value) {
    var tween0, tween1;
    if (typeof value !== "function") throw new Error();
    return function() {
      var schedule = set2(this, id2), tween = schedule.tween;
      if (tween !== tween0) {
        tween1 = (tween0 = tween).slice();
        for (var t = { name, value }, i = 0, n = tween1.length; i < n; ++i) {
          if (tween1[i].name === name) {
            tween1[i] = t;
            break;
          }
        }
        if (i === n) tween1.push(t);
      }
      schedule.tween = tween1;
    };
  }
  function tween_default(name, value) {
    var id2 = this._id;
    name += "";
    if (arguments.length < 2) {
      var tween = get2(this.node(), id2).tween;
      for (var i = 0, n = tween.length, t; i < n; ++i) {
        if ((t = tween[i]).name === name) {
          return t.value;
        }
      }
      return null;
    }
    return this.each((value == null ? tweenRemove : tweenFunction)(id2, name, value));
  }
  function tweenValue(transition2, name, value) {
    var id2 = transition2._id;
    transition2.each(function() {
      var schedule = set2(this, id2);
      (schedule.value || (schedule.value = {}))[name] = value.apply(this, arguments);
    });
    return function(node) {
      return get2(node, id2).value[name];
    };
  }

  // node_modules/d3-transition/src/transition/interpolate.js
  function interpolate_default(a, b) {
    var c;
    return (typeof b === "number" ? number_default : b instanceof color ? rgb_default : (c = color(b)) ? (b = c, rgb_default) : string_default)(a, b);
  }

  // node_modules/d3-transition/src/transition/attr.js
  function attrRemove2(name) {
    return function() {
      this.removeAttribute(name);
    };
  }
  function attrRemoveNS2(fullname) {
    return function() {
      this.removeAttributeNS(fullname.space, fullname.local);
    };
  }
  function attrConstant2(name, interpolate, value1) {
    var string00, string1 = value1 + "", interpolate0;
    return function() {
      var string0 = this.getAttribute(name);
      return string0 === string1 ? null : string0 === string00 ? interpolate0 : interpolate0 = interpolate(string00 = string0, value1);
    };
  }
  function attrConstantNS2(fullname, interpolate, value1) {
    var string00, string1 = value1 + "", interpolate0;
    return function() {
      var string0 = this.getAttributeNS(fullname.space, fullname.local);
      return string0 === string1 ? null : string0 === string00 ? interpolate0 : interpolate0 = interpolate(string00 = string0, value1);
    };
  }
  function attrFunction2(name, interpolate, value) {
    var string00, string10, interpolate0;
    return function() {
      var string0, value1 = value(this), string1;
      if (value1 == null) return void this.removeAttribute(name);
      string0 = this.getAttribute(name);
      string1 = value1 + "";
      return string0 === string1 ? null : string0 === string00 && string1 === string10 ? interpolate0 : (string10 = string1, interpolate0 = interpolate(string00 = string0, value1));
    };
  }
  function attrFunctionNS2(fullname, interpolate, value) {
    var string00, string10, interpolate0;
    return function() {
      var string0, value1 = value(this), string1;
      if (value1 == null) return void this.removeAttributeNS(fullname.space, fullname.local);
      string0 = this.getAttributeNS(fullname.space, fullname.local);
      string1 = value1 + "";
      return string0 === string1 ? null : string0 === string00 && string1 === string10 ? interpolate0 : (string10 = string1, interpolate0 = interpolate(string00 = string0, value1));
    };
  }
  function attr_default2(name, value) {
    var fullname = namespace_default(name), i = fullname === "transform" ? interpolateTransformSvg : interpolate_default;
    return this.attrTween(name, typeof value === "function" ? (fullname.local ? attrFunctionNS2 : attrFunction2)(fullname, i, tweenValue(this, "attr." + name, value)) : value == null ? (fullname.local ? attrRemoveNS2 : attrRemove2)(fullname) : (fullname.local ? attrConstantNS2 : attrConstant2)(fullname, i, value));
  }

  // node_modules/d3-transition/src/transition/attrTween.js
  function attrInterpolate(name, i) {
    return function(t) {
      this.setAttribute(name, i.call(this, t));
    };
  }
  function attrInterpolateNS(fullname, i) {
    return function(t) {
      this.setAttributeNS(fullname.space, fullname.local, i.call(this, t));
    };
  }
  function attrTweenNS(fullname, value) {
    var t0, i0;
    function tween() {
      var i = value.apply(this, arguments);
      if (i !== i0) t0 = (i0 = i) && attrInterpolateNS(fullname, i);
      return t0;
    }
    tween._value = value;
    return tween;
  }
  function attrTween(name, value) {
    var t0, i0;
    function tween() {
      var i = value.apply(this, arguments);
      if (i !== i0) t0 = (i0 = i) && attrInterpolate(name, i);
      return t0;
    }
    tween._value = value;
    return tween;
  }
  function attrTween_default(name, value) {
    var key = "attr." + name;
    if (arguments.length < 2) return (key = this.tween(key)) && key._value;
    if (value == null) return this.tween(key, null);
    if (typeof value !== "function") throw new Error();
    var fullname = namespace_default(name);
    return this.tween(key, (fullname.local ? attrTweenNS : attrTween)(fullname, value));
  }

  // node_modules/d3-transition/src/transition/delay.js
  function delayFunction(id2, value) {
    return function() {
      init(this, id2).delay = +value.apply(this, arguments);
    };
  }
  function delayConstant(id2, value) {
    return value = +value, function() {
      init(this, id2).delay = value;
    };
  }
  function delay_default(value) {
    var id2 = this._id;
    return arguments.length ? this.each((typeof value === "function" ? delayFunction : delayConstant)(id2, value)) : get2(this.node(), id2).delay;
  }

  // node_modules/d3-transition/src/transition/duration.js
  function durationFunction(id2, value) {
    return function() {
      set2(this, id2).duration = +value.apply(this, arguments);
    };
  }
  function durationConstant(id2, value) {
    return value = +value, function() {
      set2(this, id2).duration = value;
    };
  }
  function duration_default(value) {
    var id2 = this._id;
    return arguments.length ? this.each((typeof value === "function" ? durationFunction : durationConstant)(id2, value)) : get2(this.node(), id2).duration;
  }

  // node_modules/d3-transition/src/transition/ease.js
  function easeConstant(id2, value) {
    if (typeof value !== "function") throw new Error();
    return function() {
      set2(this, id2).ease = value;
    };
  }
  function ease_default(value) {
    var id2 = this._id;
    return arguments.length ? this.each(easeConstant(id2, value)) : get2(this.node(), id2).ease;
  }

  // node_modules/d3-transition/src/transition/easeVarying.js
  function easeVarying(id2, value) {
    return function() {
      var v = value.apply(this, arguments);
      if (typeof v !== "function") throw new Error();
      set2(this, id2).ease = v;
    };
  }
  function easeVarying_default(value) {
    if (typeof value !== "function") throw new Error();
    return this.each(easeVarying(this._id, value));
  }

  // node_modules/d3-transition/src/transition/filter.js
  function filter_default2(match) {
    if (typeof match !== "function") match = matcher_default(match);
    for (var groups = this._groups, m = groups.length, subgroups = new Array(m), j = 0; j < m; ++j) {
      for (var group = groups[j], n = group.length, subgroup = subgroups[j] = [], node, i = 0; i < n; ++i) {
        if ((node = group[i]) && match.call(node, node.__data__, i, group)) {
          subgroup.push(node);
        }
      }
    }
    return new Transition(subgroups, this._parents, this._name, this._id);
  }

  // node_modules/d3-transition/src/transition/merge.js
  function merge_default2(transition2) {
    if (transition2._id !== this._id) throw new Error();
    for (var groups0 = this._groups, groups1 = transition2._groups, m0 = groups0.length, m1 = groups1.length, m = Math.min(m0, m1), merges = new Array(m0), j = 0; j < m; ++j) {
      for (var group0 = groups0[j], group1 = groups1[j], n = group0.length, merge = merges[j] = new Array(n), node, i = 0; i < n; ++i) {
        if (node = group0[i] || group1[i]) {
          merge[i] = node;
        }
      }
    }
    for (; j < m0; ++j) {
      merges[j] = groups0[j];
    }
    return new Transition(merges, this._parents, this._name, this._id);
  }

  // node_modules/d3-transition/src/transition/on.js
  function start(name) {
    return (name + "").trim().split(/^|\s+/).every(function(t) {
      var i = t.indexOf(".");
      if (i >= 0) t = t.slice(0, i);
      return !t || t === "start";
    });
  }
  function onFunction(id2, name, listener) {
    var on0, on1, sit = start(name) ? init : set2;
    return function() {
      var schedule = sit(this, id2), on = schedule.on;
      if (on !== on0) (on1 = (on0 = on).copy()).on(name, listener);
      schedule.on = on1;
    };
  }
  function on_default2(name, listener) {
    var id2 = this._id;
    return arguments.length < 2 ? get2(this.node(), id2).on.on(name) : this.each(onFunction(id2, name, listener));
  }

  // node_modules/d3-transition/src/transition/remove.js
  function removeFunction(id2) {
    return function() {
      var parent = this.parentNode;
      for (var i in this.__transition) if (+i !== id2) return;
      if (parent) parent.removeChild(this);
    };
  }
  function remove_default2() {
    return this.on("end.remove", removeFunction(this._id));
  }

  // node_modules/d3-transition/src/transition/select.js
  function select_default3(select) {
    var name = this._name, id2 = this._id;
    if (typeof select !== "function") select = selector_default(select);
    for (var groups = this._groups, m = groups.length, subgroups = new Array(m), j = 0; j < m; ++j) {
      for (var group = groups[j], n = group.length, subgroup = subgroups[j] = new Array(n), node, subnode, i = 0; i < n; ++i) {
        if ((node = group[i]) && (subnode = select.call(node, node.__data__, i, group))) {
          if ("__data__" in node) subnode.__data__ = node.__data__;
          subgroup[i] = subnode;
          schedule_default(subgroup[i], name, id2, i, subgroup, get2(node, id2));
        }
      }
    }
    return new Transition(subgroups, this._parents, name, id2);
  }

  // node_modules/d3-transition/src/transition/selectAll.js
  function selectAll_default2(select) {
    var name = this._name, id2 = this._id;
    if (typeof select !== "function") select = selectorAll_default(select);
    for (var groups = this._groups, m = groups.length, subgroups = [], parents = [], j = 0; j < m; ++j) {
      for (var group = groups[j], n = group.length, node, i = 0; i < n; ++i) {
        if (node = group[i]) {
          for (var children2 = select.call(node, node.__data__, i, group), child, inherit2 = get2(node, id2), k = 0, l = children2.length; k < l; ++k) {
            if (child = children2[k]) {
              schedule_default(child, name, id2, k, children2, inherit2);
            }
          }
          subgroups.push(children2);
          parents.push(node);
        }
      }
    }
    return new Transition(subgroups, parents, name, id2);
  }

  // node_modules/d3-transition/src/transition/selection.js
  var Selection2 = selection_default.prototype.constructor;
  function selection_default2() {
    return new Selection2(this._groups, this._parents);
  }

  // node_modules/d3-transition/src/transition/style.js
  function styleNull(name, interpolate) {
    var string00, string10, interpolate0;
    return function() {
      var string0 = styleValue(this, name), string1 = (this.style.removeProperty(name), styleValue(this, name));
      return string0 === string1 ? null : string0 === string00 && string1 === string10 ? interpolate0 : interpolate0 = interpolate(string00 = string0, string10 = string1);
    };
  }
  function styleRemove2(name) {
    return function() {
      this.style.removeProperty(name);
    };
  }
  function styleConstant2(name, interpolate, value1) {
    var string00, string1 = value1 + "", interpolate0;
    return function() {
      var string0 = styleValue(this, name);
      return string0 === string1 ? null : string0 === string00 ? interpolate0 : interpolate0 = interpolate(string00 = string0, value1);
    };
  }
  function styleFunction2(name, interpolate, value) {
    var string00, string10, interpolate0;
    return function() {
      var string0 = styleValue(this, name), value1 = value(this), string1 = value1 + "";
      if (value1 == null) string1 = value1 = (this.style.removeProperty(name), styleValue(this, name));
      return string0 === string1 ? null : string0 === string00 && string1 === string10 ? interpolate0 : (string10 = string1, interpolate0 = interpolate(string00 = string0, value1));
    };
  }
  function styleMaybeRemove(id2, name) {
    var on0, on1, listener0, key = "style." + name, event = "end." + key, remove2;
    return function() {
      var schedule = set2(this, id2), on = schedule.on, listener = schedule.value[key] == null ? remove2 || (remove2 = styleRemove2(name)) : void 0;
      if (on !== on0 || listener0 !== listener) (on1 = (on0 = on).copy()).on(event, listener0 = listener);
      schedule.on = on1;
    };
  }
  function style_default2(name, value, priority) {
    var i = (name += "") === "transform" ? interpolateTransformCss : interpolate_default;
    return value == null ? this.styleTween(name, styleNull(name, i)).on("end.style." + name, styleRemove2(name)) : typeof value === "function" ? this.styleTween(name, styleFunction2(name, i, tweenValue(this, "style." + name, value))).each(styleMaybeRemove(this._id, name)) : this.styleTween(name, styleConstant2(name, i, value), priority).on("end.style." + name, null);
  }

  // node_modules/d3-transition/src/transition/styleTween.js
  function styleInterpolate(name, i, priority) {
    return function(t) {
      this.style.setProperty(name, i.call(this, t), priority);
    };
  }
  function styleTween(name, value, priority) {
    var t, i0;
    function tween() {
      var i = value.apply(this, arguments);
      if (i !== i0) t = (i0 = i) && styleInterpolate(name, i, priority);
      return t;
    }
    tween._value = value;
    return tween;
  }
  function styleTween_default(name, value, priority) {
    var key = "style." + (name += "");
    if (arguments.length < 2) return (key = this.tween(key)) && key._value;
    if (value == null) return this.tween(key, null);
    if (typeof value !== "function") throw new Error();
    return this.tween(key, styleTween(name, value, priority == null ? "" : priority));
  }

  // node_modules/d3-transition/src/transition/text.js
  function textConstant2(value) {
    return function() {
      this.textContent = value;
    };
  }
  function textFunction2(value) {
    return function() {
      var value1 = value(this);
      this.textContent = value1 == null ? "" : value1;
    };
  }
  function text_default2(value) {
    return this.tween("text", typeof value === "function" ? textFunction2(tweenValue(this, "text", value)) : textConstant2(value == null ? "" : value + ""));
  }

  // node_modules/d3-transition/src/transition/textTween.js
  function textInterpolate(i) {
    return function(t) {
      this.textContent = i.call(this, t);
    };
  }
  function textTween(value) {
    var t0, i0;
    function tween() {
      var i = value.apply(this, arguments);
      if (i !== i0) t0 = (i0 = i) && textInterpolate(i);
      return t0;
    }
    tween._value = value;
    return tween;
  }
  function textTween_default(value) {
    var key = "text";
    if (arguments.length < 1) return (key = this.tween(key)) && key._value;
    if (value == null) return this.tween(key, null);
    if (typeof value !== "function") throw new Error();
    return this.tween(key, textTween(value));
  }

  // node_modules/d3-transition/src/transition/transition.js
  function transition_default() {
    var name = this._name, id0 = this._id, id1 = newId();
    for (var groups = this._groups, m = groups.length, j = 0; j < m; ++j) {
      for (var group = groups[j], n = group.length, node, i = 0; i < n; ++i) {
        if (node = group[i]) {
          var inherit2 = get2(node, id0);
          schedule_default(node, name, id1, i, group, {
            time: inherit2.time + inherit2.delay + inherit2.duration,
            delay: 0,
            duration: inherit2.duration,
            ease: inherit2.ease
          });
        }
      }
    }
    return new Transition(groups, this._parents, name, id1);
  }

  // node_modules/d3-transition/src/transition/end.js
  function end_default() {
    var on0, on1, that = this, id2 = that._id, size = that.size();
    return new Promise(function(resolve, reject) {
      var cancel = { value: reject }, end = { value: function() {
        if (--size === 0) resolve();
      } };
      that.each(function() {
        var schedule = set2(this, id2), on = schedule.on;
        if (on !== on0) {
          on1 = (on0 = on).copy();
          on1._.cancel.push(cancel);
          on1._.interrupt.push(cancel);
          on1._.end.push(end);
        }
        schedule.on = on1;
      });
      if (size === 0) resolve();
    });
  }

  // node_modules/d3-transition/src/transition/index.js
  var id = 0;
  function Transition(groups, parents, name, id2) {
    this._groups = groups;
    this._parents = parents;
    this._name = name;
    this._id = id2;
  }
  function transition(name) {
    return selection_default().transition(name);
  }
  function newId() {
    return ++id;
  }
  var selection_prototype = selection_default.prototype;
  Transition.prototype = transition.prototype = {
    constructor: Transition,
    select: select_default3,
    selectAll: selectAll_default2,
    selectChild: selection_prototype.selectChild,
    selectChildren: selection_prototype.selectChildren,
    filter: filter_default2,
    merge: merge_default2,
    selection: selection_default2,
    transition: transition_default,
    call: selection_prototype.call,
    nodes: selection_prototype.nodes,
    node: selection_prototype.node,
    size: selection_prototype.size,
    empty: selection_prototype.empty,
    each: selection_prototype.each,
    on: on_default2,
    attr: attr_default2,
    attrTween: attrTween_default,
    style: style_default2,
    styleTween: styleTween_default,
    text: text_default2,
    textTween: textTween_default,
    remove: remove_default2,
    tween: tween_default,
    delay: delay_default,
    duration: duration_default,
    ease: ease_default,
    easeVarying: easeVarying_default,
    end: end_default,
    [Symbol.iterator]: selection_prototype[Symbol.iterator]
  };

  // node_modules/d3-ease/src/cubic.js
  function cubicInOut(t) {
    return ((t *= 2) <= 1 ? t * t * t : (t -= 2) * t * t + 2) / 2;
  }

  // node_modules/d3-transition/src/selection/transition.js
  var defaultTiming = {
    time: null,
    // Set on use.
    delay: 0,
    duration: 250,
    ease: cubicInOut
  };
  function inherit(node, id2) {
    var timing;
    while (!(timing = node.__transition) || !(timing = timing[id2])) {
      if (!(node = node.parentNode)) {
        throw new Error(`transition ${id2} not found`);
      }
    }
    return timing;
  }
  function transition_default2(name) {
    var id2, timing;
    if (name instanceof Transition) {
      id2 = name._id, name = name._name;
    } else {
      id2 = newId(), (timing = defaultTiming).time = now(), name = name == null ? null : name + "";
    }
    for (var groups = this._groups, m = groups.length, j = 0; j < m; ++j) {
      for (var group = groups[j], n = group.length, node, i = 0; i < n; ++i) {
        if (node = group[i]) {
          schedule_default(node, name, id2, i, group, timing || inherit(node, id2));
        }
      }
    }
    return new Transition(groups, this._parents, name, id2);
  }

  // node_modules/d3-transition/src/selection/index.js
  selection_default.prototype.interrupt = interrupt_default2;
  selection_default.prototype.transition = transition_default2;

  // src/core/class-token.ts
  function toClassToken(token) {
    const clean = token.replace(/[^a-zA-Z0-9_-]/g, "");
    return /^(\d|-\d|-$)/.test(clean) ? `_${clean}` : clean;
  }

  // src/core/default-link-layer.ts
  function computeLinkRoute(link, nodeMap, rowDownstreamEdge, direction, generationSpacing) {
    const fromNode = nodeMap.get(link.fromNodeId);
    const toNode = nodeMap.get(link.toNodeId);
    if (!fromNode || !toNode) return [];
    const horizontal = isHorizontalDirection(direction);
    const sign = getAlongSign(direction);
    const fromAnchor = fromNode.anchors[link.fromSlot];
    const toAnchor = toNode.anchors[link.toSlot];
    const sx = fromNode.x + fromAnchor.x;
    const sy = fromNode.y + fromAnchor.y;
    const dx = toNode.x + toAnchor.x;
    const dy = toNode.y + toAnchor.y;
    if (link.kind === "additionalMarriage") {
      if (link.hopOffset && link.hopOffset > 0 && Number.isFinite(link.hopOffset)) {
        if (horizontal) {
          const hopX = sx - sign * link.hopOffset;
          return [
            { x: sx, y: sy },
            { x: hopX, y: sy },
            { x: hopX, y: dy },
            { x: dx, y: dy }
          ];
        }
        const hopY = sy - sign * link.hopOffset;
        return [
          { x: sx, y: sy },
          { x: sx, y: hopY },
          { x: dx, y: hopY },
          { x: dx, y: dy }
        ];
      }
      if (horizontal) {
        const midX = fromNode.x + (sign === 1 ? -fromNode.extents.alongBefore / 2 : fromNode.extents.alongBefore / 2);
        return [
          { x: midX, y: sy },
          { x: midX, y: dy }
        ];
      }
      const midY2 = fromNode.y + (sign === 1 ? -fromNode.extents.alongBefore / 2 : fromNode.extents.alongBefore / 2);
      return [
        { x: sx, y: midY2 },
        { x: dx, y: midY2 }
      ];
    }
    if (horizontal) {
      const seamKey2 = Math.round(fromNode.x * 100);
      const edge2 = rowDownstreamEdge.get(seamKey2) ?? fromNode.x + (sign === 1 ? fromNode.extents.alongAfter : -fromNode.extents.alongAfter);
      const midX = edge2 + sign * (generationSpacing / 2);
      return [
        { x: sx, y: sy },
        { x: midX, y: sy },
        { x: midX, y: dy },
        { x: dx, y: dy }
      ];
    }
    const seamKey = Math.round(fromNode.y * 100);
    const edge = rowDownstreamEdge.get(seamKey) ?? fromNode.y + (sign === 1 ? fromNode.extents.alongAfter : -fromNode.extents.alongAfter);
    const midY = edge + sign * (generationSpacing / 2);
    return [
      { x: sx, y: sy },
      { x: sx, y: midY },
      { x: dx, y: midY },
      { x: dx, y: dy }
    ];
  }
  function routeToPath(route) {
    const points = route.length === 2 ? [route[0], route[0], route[1], route[1]] : route;
    return points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
  }
  function createLinkRouter(layout, theme) {
    const nodeMap = /* @__PURE__ */ new Map();
    for (const n of layout.nodes) {
      nodeMap.set(n.id, n);
    }
    const rowEdges = buildRowDownstreamEdgeMap(layout.nodes, layout.direction);
    const generationSpacing = Number.isFinite(theme.generationSpacing) ? theme.generationSpacing : 0;
    return (link) => computeLinkRoute(
      link,
      nodeMap,
      rowEdges,
      layout.direction,
      generationSpacing
    );
  }
  function buildRowDownstreamEdgeMap(nodes, direction) {
    const horizontal = isHorizontalDirection(direction);
    const sign = getAlongSign(direction);
    const map = /* @__PURE__ */ new Map();
    for (const n of nodes) {
      const seamAlongScreen = horizontal ? n.x : n.y;
      const downstreamEdge = seamAlongScreen + sign * n.extents.alongAfter;
      if (!Number.isFinite(seamAlongScreen) || !Number.isFinite(downstreamEdge)) {
        continue;
      }
      const key = Math.round(seamAlongScreen * 100);
      const prev = map.get(key);
      if (prev === void 0) {
        map.set(key, downstreamEdge);
      } else {
        map.set(
          key,
          sign === 1 ? Math.max(prev, downstreamEdge) : Math.min(prev, downstreamEdge)
        );
      }
    }
    return map;
  }
  function createDefaultLinkLayer() {
    return {
      id: "default-links",
      slot: "links",
      render(ctx) {
        const { group, layout, animate, theme, schemes, viewState } = ctx;
        const route = createLinkRouter(layout, theme);
        const getLinkClass = (link) => {
          const classes = ["link"];
          if (link.kind === "additionalMarriage") {
            classes.push("additional-marriage");
          }
          for (const scheme of schemes) {
            const token = scheme.classifyLink?.({ link, viewState });
            if (token) {
              const clean = toClassToken(token);
              if (clean) classes.push(clean);
            }
          }
          return classes.join(" ");
        };
        const getPathD = (link) => routeToPath(route(link));
        const container = select_default2(group);
        const paths = container.selectChildren(
          "path.link"
        );
        paths.interrupt();
        const bound = paths.data(layout.links, (d) => d.id);
        const exitSel = bound.exit();
        const enterSel = bound.enter().append("path").attr("class", getLinkClass).attr("d", getPathD);
        bound.attr("class", getLinkClass);
        if (!animate || ctx.prevLayout === null) {
          exitSel.remove();
          bound.style("opacity", null).attr("d", getPathD);
          enterSel.style("opacity", null);
          return;
        }
        const promises = [];
        if (!exitSel.empty()) {
          const exitT = exitSel.transition().duration(ANIMATION_FADE_MS).style("opacity", "0").remove();
          promises.push(exitT.end());
        }
        if (!bound.empty()) {
          const updateT = bound.transition().delay(ANIMATION_FADE_MS).duration(ANIMATION_MOVE_MS).attr("d", getPathD).style("opacity", "1");
          promises.push(updateT.end());
        }
        if (!enterSel.empty()) {
          const enterT = enterSel.style("opacity", "0").transition().delay(ANIMATION_FADE_MS + ANIMATION_MOVE_MS).duration(ANIMATION_FADE_MS).style("opacity", "1");
          promises.push(enterT.end());
        }
        if (promises.length === 0) return;
        return Promise.allSettled(promises).then(() => void 0);
      }
    };
  }

  // src/core/css-generator.ts
  function escapeStyleCloseTag(css) {
    return css.replace(/<\/style/gi, "<\\/style");
  }
  function generateChartCss(input) {
    const {
      scopeSelector,
      theme,
      nodePlugin,
      layers,
      schemes,
      hasPersonClick,
      hasFamilyClick,
      overrideCss
    } = input;
    const chunks = [
      `${scopeSelector} text { font-family: ${theme.fontFamily}; }`,
      `${scopeSelector} .link { fill: none; stroke: ${theme.linkColor}; stroke-width: ${theme.linkStrokeWidth}px; }`,
      `${scopeSelector} .additional-marriage { stroke-dasharray: ${theme.additionalMarriageDash}; }`,
      `${scopeSelector} .expander { fill: #ffffff; stroke: #000000; stroke-width: 2px; cursor: pointer; }`
    ];
    if (hasPersonClick) {
      chunks.push(`${scopeSelector} .person-region { cursor: pointer; }`);
    }
    if (hasFamilyClick) {
      chunks.push(`${scopeSelector} .family-region { cursor: pointer; }`);
    }
    const pluginCss = nodePlugin.getCss?.(scopeSelector, theme, schemes);
    if (pluginCss) {
      chunks.push(pluginCss.trim());
    }
    for (const layer of layers) {
      const layerCss = layer.getCss?.(scopeSelector, theme);
      if (layerCss) {
        chunks.push(layerCss.trim());
      }
    }
    for (const scheme of schemes) {
      const schemeCss = scheme.getCss?.(scopeSelector);
      if (schemeCss) {
        chunks.push(schemeCss.trim());
      }
    }
    if (overrideCss && overrideCss.trim().length > 0) {
      chunks.push(overrideCss.trim().replaceAll("{scope}", scopeSelector));
    }
    return escapeStyleCloseTag(chunks.join("\n\n"));
  }

  // src/core/expander-renderer.ts
  var SVG_NS = "http://www.w3.org/2000/svg";
  var EXPANDER_SIZE = 12;
  var containerStates = /* @__PURE__ */ new WeakMap();
  function isActivationKey(event) {
    return !event.defaultPrevented && !event.repeat && (event.key === "Enter" || event.key === " ");
  }
  function clickFromKeyboard(element, event) {
    const Click = element.ownerDocument.defaultView?.MouseEvent ?? MouseEvent;
    element.dispatchEvent(
      new Click("click", {
        bubbles: true,
        cancelable: true,
        shiftKey: event.shiftKey,
        ctrlKey: event.ctrlKey,
        altKey: event.altKey,
        metaKey: event.metaKey
      })
    );
  }
  function computeExpanderPosition(nodeOrigin, expanderAnchor, slot, direction) {
    const ax = nodeOrigin.x + expanderAnchor.x;
    const ay = nodeOrigin.y + expanderAnchor.y;
    const alongSign = getAlongSign(direction);
    const outwardSign = slot === "children" ? alongSign : -alongSign;
    if (isHorizontalDirection(direction)) {
      const x2 = outwardSign === 1 ? ax : ax - EXPANDER_SIZE;
      const y2 = ay - EXPANDER_SIZE / 2;
      return { x: x2, y: y2 };
    }
    const x = ax - EXPANDER_SIZE / 2;
    const y = outwardSign === 1 ? ay : ay - EXPANDER_SIZE;
    return { x, y };
  }
  function collectExpanders(nodes, direction) {
    const list = [];
    for (const node of nodes) {
      for (const slot of SLOTS) {
        const state = node.expanders[slot];
        if (!state) continue;
        const pos = computeExpanderPosition(
          { x: node.x, y: node.y },
          node.expanderAnchors[slot],
          slot,
          direction
        );
        list.push({
          key: `${node.id}:${slot}`,
          nodeId: node.id,
          slot,
          state,
          node,
          x: pos.x,
          y: pos.y
        });
      }
    }
    return list;
  }
  function renderExpanders(options) {
    const { container, nodes, direction, enabled, animate, onExpanderClick } = options;
    const keyboard = Boolean(options.keyboard);
    const doc = container.ownerDocument;
    const rootSel = select_default2(container);
    rootSel.selectAll("g.expander").interrupt();
    containerStates.set(container, { onClick: onExpanderClick, keyboard });
    if (!enabled) {
      while (container.firstChild) {
        container.removeChild(container.firstChild);
      }
      return void 0;
    }
    const descriptors = collectExpanders(nodes, direction);
    const bound = rootSel.selectAll("g.expander").data(descriptors, (d) => d.key);
    const exitSel = bound.exit();
    const enterSel = bound.enter().append("g").attr("class", "expander");
    enterSel.on("click", function(event, d) {
      if (this.hasAttribute("data-exiting")) return;
      event.stopPropagation();
      containerStates.get(container)?.onClick?.({
        nodeId: d.nodeId,
        slot: d.slot,
        event
      });
    });
    enterSel.on("keydown", function(event) {
      if (this.hasAttribute("data-exiting")) return;
      if (containerStates.get(container)?.keyboard && isActivationKey(event)) {
        event.preventDefault();
        clickFromKeyboard(this, event);
      }
    });
    enterSel.each(function(d) {
      const g = this;
      g.setAttribute("data-expander-key", d.key);
      g.setAttribute("data-node-id", d.nodeId);
      g.setAttribute("data-slot", d.slot);
      g.setAttribute("transform", `translate(${d.x}, ${d.y})`);
      const rect = doc.createElementNS(SVG_NS, "rect");
      rect.setAttribute("width", String(EXPANDER_SIZE));
      rect.setAttribute("height", String(EXPANDER_SIZE));
      g.appendChild(rect);
      const hLine = doc.createElementNS(SVG_NS, "line");
      hLine.setAttribute("class", "expander-h");
      hLine.setAttribute("x1", "3");
      hLine.setAttribute("y1", "6");
      hLine.setAttribute("x2", "9");
      hLine.setAttribute("y2", "6");
      g.appendChild(hLine);
      const vLine = doc.createElementNS(SVG_NS, "line");
      vLine.setAttribute("class", "expander-v");
      vLine.setAttribute("x1", "6");
      vLine.setAttribute("y1", "3");
      vLine.setAttribute("x2", "6");
      vLine.setAttribute("y2", "9");
      g.appendChild(vLine);
    });
    const merged = enterSel.merge(bound);
    merged.each(function(d) {
      const g = this;
      if (g.hasAttribute("data-exiting")) {
        g.removeAttribute("data-exiting");
        g.style.removeProperty("pointer-events");
      }
      g.setAttribute("data-state", d.state);
      const vLine = g.querySelector("line.expander-v");
      if (vLine) {
        vLine.style.display = d.state === "plus" ? "" : "none";
      }
      if (keyboard) {
        g.setAttribute("tabindex", "0");
        g.setAttribute("role", "button");
        g.setAttribute("aria-expanded", String(d.state === "minus"));
        g.setAttribute(
          "aria-label",
          options.label ? options.label({
            nodeId: d.nodeId,
            slot: d.slot,
            state: d.state,
            node: d.node
          }) : d.slot === "children" ? "Children" : "Parents"
        );
      } else if (g.hasAttribute("tabindex")) {
        for (const name of ["tabindex", "role", "aria-expanded", "aria-label"]) {
          g.removeAttribute(name);
        }
      }
    });
    if (!animate) {
      exitSel.remove();
      bound.style("opacity", null).attr("transform", (d) => `translate(${d.x}, ${d.y})`);
      enterSel.style("opacity", null);
      return void 0;
    }
    const promises = [];
    if (!exitSel.empty()) {
      exitSel.each(function() {
        const g = this;
        g.setAttribute("data-exiting", "true");
        g.style.pointerEvents = "none";
        for (const name of ["tabindex", "role", "aria-expanded", "aria-label"]) {
          g.removeAttribute(name);
        }
      });
      const exitT = exitSel.transition().duration(ANIMATION_FADE_MS).style("opacity", "0").remove();
      promises.push(exitT.end());
    }
    if (!bound.empty()) {
      const moveT = bound.transition().delay(ANIMATION_FADE_MS).duration(ANIMATION_MOVE_MS).attr("transform", (d) => `translate(${d.x}, ${d.y})`).style("opacity", "1");
      promises.push(moveT.end());
    }
    if (!enterSel.empty()) {
      const enterT = enterSel.style("opacity", "0").transition().delay(ANIMATION_FADE_MS + ANIMATION_MOVE_MS).duration(ANIMATION_FADE_MS).style("opacity", "1");
      promises.push(enterT.end());
    }
    if (promises.length === 0) return void 0;
    return Promise.allSettled(promises).then(() => void 0);
  }

  // src/core/chart.ts
  var SVG_NS2 = "http://www.w3.org/2000/svg";
  var PROGRESS_ATTRIBUTE = "data-topola-progress";
  var nextInstanceNumber = 1;
  function nodeContentSignature(node, dataVersion, configVersion) {
    return [
      node.indiId ?? "",
      node.spouseId ?? "",
      node.familyId ?? "",
      node.generation,
      node.isRoot,
      dataVersion,
      configVersion
    ].join("|");
  }
  var noop2 = () => {
  };
  var regionKey = (region) => `${region.kind}:${region.id}`;
  function geometryOf(node) {
    const { bounds, extents, anchors, expanderAnchors, regions } = node;
    return { bounds, extents, anchors, expanderAnchors, regions };
  }
  function sameGeometry(a, b) {
    const same = (p, q) => p === q || p !== p && q !== q;
    const sameBox = (p, q) => same(p.x, q.x) && same(p.y, q.y) && same(p.width, q.width) && same(p.height, q.height);
    const sameSlots = (p, q) => SLOTS.every(
      (slot) => same(p[slot].x, q[slot].x) && same(p[slot].y, q[slot].y)
    );
    return sameBox(a.bounds, b.bounds) && same(a.extents.alongBefore, b.extents.alongBefore) && same(a.extents.alongAfter, b.extents.alongAfter) && same(a.extents.acrossBefore, b.extents.acrossBefore) && same(a.extents.acrossAfter, b.extents.acrossAfter) && sameSlots(a.anchors, b.anchors) && sameSlots(a.expanderAnchors, b.expanderAnchors) && a.regions.length === b.regions.length && a.regions.every((region, i) => {
      const other = b.regions[i];
      return region.kind === other.kind && region.id === other.id && sameBox(region, other);
    });
  }
  function mixGeometry(from, to, progress) {
    const mix = (a, b) => a + (b - a) * progress;
    const mixPoint = (a, b) => ({
      x: mix(a.x, b.x),
      y: mix(a.y, b.y)
    });
    const mixBox = (a, b) => ({
      ...b,
      x: mix(a.x, b.x),
      y: mix(a.y, b.y),
      width: mix(a.width, b.width),
      height: mix(a.height, b.height)
    });
    const mixSlots = (a, b) => Object.fromEntries(
      SLOTS.map((slot) => [slot, mixPoint(a[slot], b[slot])])
    );
    const fromRegions = new Map(from.regions.map((r) => [regionKey(r), r]));
    return {
      bounds: mixBox(from.bounds, to.bounds),
      extents: {
        alongBefore: mix(from.extents.alongBefore, to.extents.alongBefore),
        alongAfter: mix(from.extents.alongAfter, to.extents.alongAfter),
        acrossBefore: mix(from.extents.acrossBefore, to.extents.acrossBefore),
        acrossAfter: mix(from.extents.acrossAfter, to.extents.acrossAfter)
      },
      anchors: mixSlots(from.anchors, to.anchors),
      expanderAnchors: mixSlots(from.expanderAnchors, to.expanderAnchors),
      regions: to.regions.map((region) => {
        const start2 = fromRegions.get(regionKey(region));
        return start2 ? mixBox(start2, region) : region;
      })
    };
  }
  function fontFamilyNames(fontFamily) {
    return fontFamily.split(",").map(
      (name) => name.trim().replace(/^['"]|['"]$/g, "").toLowerCase()
    ).filter((name) => name.length > 0);
  }
  function resolveTargetContainer(svg) {
    let el;
    let what;
    if (typeof svg !== "string") {
      if (!svg) {
        throw new Error(
          "The chart container is missing: pass an <svg> or <g> element, or a selector for one."
        );
      }
      el = svg;
      what = "The chart container";
    } else {
      if (typeof document === "undefined") {
        throw new Error(
          `Cannot resolve selector "${svg}" without a DOM document.`
        );
      }
      el = document.querySelector(svg);
      if (!el) {
        throw new Error(`No SVG container matched selector "${svg}".`);
      }
      what = `Selector "${svg}"`;
    }
    const tag = el.localName;
    if (el.namespaceURI !== SVG_NS2 || tag !== "svg" && tag !== "g") {
      throw new Error(
        `${what} is <${el.tagName.toLowerCase()}>, expected an SVG <svg> or <g> element.`
      );
    }
    return el;
  }
  function createChart(options) {
    const target = resolveTargetContainer(options.svg);
    checkConfig(options.config);
    const doc = target.ownerDocument;
    let instanceId = (options.scopeId ?? "").replace(/[^a-zA-Z0-9_-]/g, "");
    if (!instanceId) {
      while (doc.querySelector(`.topola-${nextInstanceNumber}`)) {
        nextInstanceNumber++;
      }
      instanceId = String(nextInstanceNumber++);
    }
    const scopeClass = `topola-${instanceId}`;
    const sizeTransitionName = `topola-size-${instanceId}`;
    const scopeSelector = `.${scopeClass}`;
    let currentConfig = { ...options.config };
    let ownedMeasurer = currentConfig.textMeasurer ? null : createCanvasTextMeasurer(doc);
    let lastViewState = null;
    let prevLayout = null;
    let disposed = false;
    let dataVersion = 0;
    let configVersion = 0;
    const retainedNodes = /* @__PURE__ */ new Map();
    const exitingElements = /* @__PURE__ */ new Map();
    const helperAnimated = /* @__PURE__ */ new Map();
    let cancelCurrentHelpers = null;
    const layerGroups = { back: /* @__PURE__ */ new Map(), links: /* @__PURE__ */ new Map(), front: /* @__PURE__ */ new Map() };
    let directLinkLayer = null;
    const styleEl = doc.createElementNS(SVG_NS2, "style");
    styleEl.setAttribute("class", `topola-style-${instanceId}`);
    const rootG = doc.createElementNS(SVG_NS2, "g");
    rootG.setAttribute("class", scopeClass);
    const svgDefs = doc.createElementNS(SVG_NS2, "defs");
    const layersBackG = doc.createElementNS(SVG_NS2, "g");
    layersBackG.setAttribute("class", "layers-back");
    const linksG = doc.createElementNS(SVG_NS2, "g");
    linksG.setAttribute("class", "links");
    const nodesG = doc.createElementNS(SVG_NS2, "g");
    nodesG.setAttribute("class", "nodes");
    const expandersG = doc.createElementNS(SVG_NS2, "g");
    expandersG.setAttribute("class", "expanders");
    const layersFrontG = doc.createElementNS(SVG_NS2, "g");
    layersFrontG.setAttribute("class", "layers-front");
    const progressProbe = doc.createElementNS(SVG_NS2, "g");
    progressProbe.setAttribute(PROGRESS_ATTRIBUTE, "1");
    svgDefs.appendChild(progressProbe);
    rootG.appendChild(svgDefs);
    rootG.appendChild(layersBackG);
    rootG.appendChild(linksG);
    rootG.appendChild(nodesG);
    rootG.appendChild(expandersG);
    rootG.appendChild(layersFrontG);
    target.appendChild(styleEl);
    target.appendChild(rootG);
    const defaultLinkLayer = createDefaultLinkLayer();
    const forwardExpanderClick = (info) => currentConfig.onExpanderClick?.(info);
    const getActiveLayers = () => {
      const userLayers = currentConfig.layers ? [...currentConfig.layers] : [];
      const hasCustomLinksLayer = userLayers.some((l) => l.slot === "links");
      if (!hasCustomLinksLayer) {
        userLayers.push(defaultLinkLayer);
      }
      return userLayers;
    };
    const getMeasurer = () => {
      if (currentConfig.textMeasurer) return currentConfig.textMeasurer;
      if (!ownedMeasurer) ownedMeasurer = createCanvasTextMeasurer(doc);
      return ownedMeasurer;
    };
    const refreshStylesheet = () => {
      const theme = resolveChartTheme(currentConfig);
      const css = generateChartCss({
        scopeSelector,
        theme,
        nodePlugin: currentConfig.nodePlugin,
        layers: getActiveLayers(),
        schemes: currentConfig.schemes ?? [],
        hasPersonClick: Boolean(currentConfig.onPersonClick),
        hasFamilyClick: Boolean(currentConfig.onFamilyClick),
        overrideCss: currentConfig.overrideCss
      });
      if (styleEl.textContent !== css) {
        styleEl.textContent = css;
      }
    };
    refreshStylesheet();
    const fontLoadHandler = (event) => {
      if (disposed || !lastViewState) {
        return;
      }
      const loaded = event?.fontfaces;
      if (loaded && loaded.length === 0) {
        return;
      }
      if (loaded) {
        const used = fontFamilyNames(
          resolveChartTheme(currentConfig).fontFamily
        );
        const relevant = loaded.some(
          (face) => fontFamilyNames(face.family).some((name) => used.includes(name))
        );
        if (!relevant) {
          return;
        }
      }
      remeasure();
    };
    const fontsObj = doc.fonts;
    if (fontsObj?.addEventListener) {
      fontsObj.addEventListener("loadingdone", fontLoadHandler);
    }
    const refreshKeyboardAccess = (item) => {
      const onClick = item.kind === "person" ? currentConfig.onPersonClick : currentConfig.onFamilyClick;
      const wanted = Boolean(currentConfig.keyboard && onClick);
      if (wanted === Boolean(item.keyboard)) return;
      item.keyboard = wanted;
      if (wanted) {
        item.element.setAttribute("tabindex", "0");
        item.element.setAttribute("role", "button");
      } else {
        item.element.removeAttribute("tabindex");
        item.element.removeAttribute("role");
      }
    };
    const refreshMarkedElements = (nodeId, state, schemes, viewState) => {
      for (const item of state.marked) {
        refreshKeyboardAccess(item);
        const baseClass = item.kind === "person" ? "person-region" : "family-region";
        const newTokens = [];
        for (const scheme of schemes) {
          const raw = item.kind === "person" ? scheme.classifyPerson?.({
            personId: item.entityId,
            nodeId,
            generation: state.generation,
            viewState
          }) : scheme.classifyFamily?.({
            familyId: item.entityId,
            nodeId,
            generation: state.generation,
            viewState
          });
          if (raw) {
            const clean = toClassToken(raw);
            if (clean) newTokens.push(clean);
          }
        }
        const tokens = newTokens.join(" ");
        if (item.tokens === tokens && item.element.getAttribute("class") === item.classes) {
          continue;
        }
        const prevTokens = (item.element.getAttribute("data-topola-tokens") ?? "").split(" ").filter(Boolean);
        const prevTokenSet = new Set(prevTokens);
        const existingClasses = (item.element.getAttribute("class") ?? "").split(/\s+/).filter((c) => c.length > 0 && !prevTokenSet.has(c) && c !== baseClass);
        if (item.element.getAttribute("data-topola-tokens") !== tokens) {
          item.element.setAttribute("data-topola-tokens", tokens);
        }
        const classes = [baseClass, ...existingClasses, ...newTokens].join(" ");
        if (item.element.getAttribute("class") !== classes) {
          item.element.setAttribute("class", classes);
        }
        item.tokens = tokens;
        item.classes = classes;
      }
    };
    const interruptAllTransitions = () => {
      select_default2(rootG).interrupt();
      interrupt_default(target, sizeTransitionName);
      interrupt_default(progressProbe);
      const notExiting = function() {
        return !exitingElements.has(this);
      };
      const cutShort = [...helperAnimated.keys()];
      helperAnimated.clear();
      for (const element of cutShort) {
        interrupt_default(element);
      }
      for (const state of retainedNodes.values()) {
        interrupt_default(state.group);
        for (const item of state.marked) {
          interrupt_default(item.element);
        }
      }
      select_default2(linksG).selectAll("*").filter(notExiting).interrupt();
      select_default2(expandersG).selectAll("*").interrupt();
      return cutShort;
    };
    const watchHelperTransition = (element, transition2) => {
      let activeSet = helperAnimated.get(element);
      if (!activeSet) {
        activeSet = /* @__PURE__ */ new Set();
        helperAnimated.set(element, activeSet);
      }
      activeSet.add(transition2);
      transition2.on("end.helper interrupt.helper cancel.helper", () => {
        const current = helperAnimated.get(element);
        if (current) {
          current.delete(transition2);
          if (current.size === 0) {
            helperAnimated.delete(element);
          }
        }
      });
    };
    const createAnimationHelpers = (animate, track, touched, onCancel) => {
      let active = true;
      const pendingMoves = /* @__PURE__ */ new Map();
      const moveTargets = /* @__PURE__ */ new Map();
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
            interrupt_default(element);
          }
          if (!animate) {
            for (const [name, value] of Object.entries(attributes)) {
              element.setAttribute(name, String(value));
            }
            element.style.removeProperty("opacity");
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
          const target2 = {
            ...moveTargets.get(element),
            ...attributes
          };
          moveTargets.set(element, target2);
          const moveT = select_default2(element).transition().delay(ANIMATION_FADE_MS).duration(ANIMATION_MOVE_MS).style("opacity", "1");
          moveT.on("start.pending interrupt.pending cancel.pending", () => {
            if (pendingMoves.get(element)?.transition === moveT) {
              pendingMoves.delete(element);
            }
          });
          moveT.on("end.exact", () => {
            for (const [name, value] of Object.entries(target2)) {
              element.setAttribute(name, String(value));
            }
          });
          for (const [name, value] of Object.entries(target2)) {
            moveT.attr(name, value);
          }
          pendingMoves.set(element, { transition: moveT, attributes: target2 });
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
          interrupt_default(element);
          if (!animate) {
            element.style.removeProperty("opacity");
            return;
          }
          const enterT = select_default2(element).style("opacity", "0").transition().delay(ANIMATION_FADE_MS + ANIMATION_MOVE_MS).duration(ANIMATION_FADE_MS).style("opacity", "1");
          watchHelperTransition(element, enterT);
          track(enterT);
        },
        disappear(element) {
          if (!active || disposed) return;
          touched.add(element);
          helperAnimated.delete(element);
          pendingMoves.delete(element);
          moveTargets.delete(element);
          interrupt_default(element);
          if (!animate) {
            exitingElements.delete(element);
            element.remove();
            return;
          }
          const exitT = select_default2(element).transition().duration(ANIMATION_FADE_MS).style("opacity", "0").remove();
          exitingElements.set(element, exitT);
          exitT.on("end.exiting interrupt.exiting cancel.exiting", () => {
            if (exitingElements.get(element) === exitT) {
              exitingElements.delete(element);
            }
          });
          track(exitT);
        }
      };
    };
    const emptyResult = () => ({
      layout: {
        direction: currentConfig.direction ?? "down",
        size: [0, 0],
        origin: [0, 0],
        nodes: [],
        links: [],
        problems: []
      },
      finished: Promise.resolve()
    });
    function update(viewState, options2) {
      return disposed ? emptyResult() : draw(viewState, false, options2);
    }
    function draw(viewState, forceStatic, options2) {
      checkViewState(viewState);
      const measurer = getMeasurer();
      const layout = computeLayout(viewState, {
        ...currentConfig,
        textMeasurer: measurer
      });
      lastViewState = viewState;
      const theme = resolveChartTheme(currentConfig);
      const schemes = currentConfig.schemes ?? [];
      const activeLayers = getActiveLayers();
      const shouldAnimate = !forceStatic && (options2?.animate ?? Boolean(currentConfig.animate)) && prevLayout !== null;
      cancelCurrentHelpers?.();
      cancelCurrentHelpers = null;
      const cutShort = interruptAllTransitions();
      const transitionPromises = [];
      const layerPromises = [];
      const track = (transition2) => {
        transitionPromises.push(transition2.end().then(noop2, noop2));
      };
      const touchedByHelpers = /* @__PURE__ */ new Set();
      let resolveCancelled;
      const cancelledPromise = new Promise((resolve) => {
        resolveCancelled = resolve;
      });
      const animation = createAnimationHelpers(
        shouldAnimate,
        track,
        touchedByHelpers,
        resolveCancelled
      );
      const shouldUpdateSvgSize = currentConfig.updateSvgSize ?? target.localName === "svg";
      if (shouldUpdateSvgSize) {
        const [width, height] = layout.size;
        const setSize = (w, h) => {
          if (target.getAttribute("width") !== String(w)) {
            target.setAttribute("width", String(w));
          }
          if (target.getAttribute("height") !== String(h)) {
            target.setAttribute("height", String(h));
          }
        };
        const rawWidth = parseFloat(target.getAttribute("width") ?? "");
        const rawHeight = parseFloat(target.getAttribute("height") ?? "");
        const shownWidth = Number.isFinite(rawWidth) ? rawWidth : width;
        const shownHeight = Number.isFinite(rawHeight) ? rawHeight : height;
        if (shouldAnimate && (width < shownWidth || height < shownHeight)) {
          setSize(Math.max(width, shownWidth), Math.max(height, shownHeight));
          track(
            select_default2(target).transition(sizeTransitionName).delay(ANIMATION_FADE_MS).duration(ANIMATION_MOVE_MS).on("end", () => setSize(width, height))
          );
        } else {
          setSize(width, height);
        }
      }
      const prevProgress = Number(progressProbe.getAttribute(PROGRESS_ATTRIBUTE));
      if (shouldAnimate) {
        progressProbe.setAttribute(PROGRESS_ATTRIBUTE, "0");
        select_default2(progressProbe).transition().delay(ANIMATION_FADE_MS).duration(ANIMATION_MOVE_MS).attr(PROGRESS_ATTRIBUTE, 1);
      } else {
        progressProbe.setAttribute(PROGRESS_ATTRIBUTE, "1");
      }
      const rootSel = select_default2(rootG);
      const originTransform = `translate(${layout.origin[0]}, ${layout.origin[1]})`;
      if (shouldAnimate) {
        const t = rootSel.transition().delay(ANIMATION_FADE_MS).duration(ANIMATION_MOVE_MS).attr("transform", originTransform);
        track(t);
      } else {
        rootSel.attr("transform", originTransform);
      }
      const nextNodeIds = new Set(layout.nodes.map((n) => n.id));
      for (const [oldId, oldState] of retainedNodes.entries()) {
        if (!nextNodeIds.has(oldId)) {
          retainedNodes.delete(oldId);
          if (shouldAnimate) {
            for (const item of oldState.marked) {
              if (item.keyboard) {
                item.keyboard = false;
                item.element.removeAttribute("tabindex");
                item.element.removeAttribute("role");
              }
            }
            oldState.group.style.pointerEvents = "none";
            animation.disappear(oldState.group);
          } else {
            oldState.group.remove();
          }
        }
      }
      if (!shouldAnimate) {
        for (const element of [...exitingElements.keys()]) {
          interrupt_default(element);
          element.remove();
        }
        exitingElements.clear();
      }
      for (const node of layout.nodes) {
        const contentSig = nodeContentSignature(node, dataVersion, configVersion);
        const geometry = geometryOf(node);
        let state = retainedNodes.get(node.id);
        const isEnter = !state;
        if (!state) {
          const g = doc.createElementNS(SVG_NS2, "g");
          g.setAttribute("class", "node");
          g.setAttribute("data-node-id", node.id);
          g.setAttribute("transform", `translate(${node.x}, ${node.y})`);
          nodesG.appendChild(g);
          state = {
            group: g,
            contentSignature: "",
            geometry,
            geometryFrom: null,
            marked: [],
            generation: node.generation
          };
          retainedNodes.set(node.id, state);
        } else {
          state.generation = node.generation;
        }
        const { nodePlugin } = currentConfig;
        const sameContent = !isEnter && state.contentSignature === contentSig;
        const shown = state.geometryFrom && prevProgress < 1 ? mixGeometry(state.geometryFrom, state.geometry, prevProgress) : state.geometry;
        const settled = isEnter || sameGeometry(shown, geometry);
        const start2 = settled ? geometry : mixGeometry(shown, geometry, 0);
        const geometryChanged = !settled && !sameGeometry(start2, geometry);
        const resizes = nodePlugin.resizeNode !== void 0;
        const unsettled = state.geometryFrom !== null && prevProgress < 1;
        const resize = () => {
          nodePlugin.resizeNode?.(state.group, node, {
            direction: layout.direction,
            theme,
            animation
          });
        };
        const resizesSmoothly = resizes && geometryChanged && shouldAnimate;
        if (sameContent && resizes) {
          if (geometryChanged || unsettled) {
            resize();
          }
        } else if (!sameContent || geometryChanged) {
          const prevTransforms = /* @__PURE__ */ new Map();
          if (shouldAnimate && !isEnter && !resizes) {
            for (const item of state.marked) {
              const transform = item.element.getAttribute("transform");
              if (transform !== null) {
                prevTransforms.set(`${item.kind}:${item.entityId}`, transform);
              }
            }
          }
          while (state.group.firstChild) {
            state.group.removeChild(state.group.firstChild);
          }
          state.marked = [];
          const capturedState = state;
          const mark = (kind, element, entityId) => {
            capturedState.marked.push({
              element,
              kind,
              entityId,
              restTransform: null
            });
            element.addEventListener("click", (event) => {
              if (retainedNodes.get(node.id) !== capturedState) return;
              const onClick = kind === "person" ? currentConfig.onPersonClick : currentConfig.onFamilyClick;
              if (!onClick) return;
              event.stopPropagation();
              onClick({
                id: entityId,
                nodeId: node.id,
                generation: capturedState.generation,
                modifiers: {
                  shiftKey: event.shiftKey,
                  ctrlKey: event.ctrlKey,
                  altKey: event.altKey,
                  metaKey: event.metaKey
                },
                event
              });
            });
            element.addEventListener("keydown", (event) => {
              if (retainedNodes.get(node.id) !== capturedState) return;
              const onClick = kind === "person" ? currentConfig.onPersonClick : currentConfig.onFamilyClick;
              if (currentConfig.keyboard && onClick && event.target === element && isActivationKey(event)) {
                event.preventDefault();
                clickFromKeyboard(element, event);
              }
            });
          };
          const helpers = {
            ...animation,
            markPerson: (element, personId) => mark("person", element, personId),
            markFamily: (element, familyId) => mark("family", element, familyId)
          };
          currentConfig.nodePlugin.drawNode(
            state.group,
            resizesSmoothly ? { ...node, ...start2 } : node,
            { direction: layout.direction, theme, helpers }
          );
          state.contentSignature = contentSig;
          for (const item of state.marked) {
            item.restTransform = item.element.getAttribute("transform");
            const prev = prevTransforms.get(`${item.kind}:${item.entityId}`);
            if (item.restTransform !== null && prev !== void 0) {
              item.element.setAttribute("transform", prev);
            }
          }
          if (resizesSmoothly) {
            resize();
          }
        }
        state.geometryFrom = resizesSmoothly ? start2 : null;
        state.geometry = geometry;
        if (!resizes) {
          for (const item of state.marked) {
            const rest = item.restTransform;
            if (rest !== null && item.element.getAttribute("transform") !== rest) {
              animation.move(item.element, { transform: rest });
            }
          }
        }
        refreshMarkedElements(node.id, state, schemes, viewState);
        const targetTransform = `translate(${node.x}, ${node.y})`;
        const nodeSel = select_default2(state.group);
        if (shouldAnimate) {
          if (isEnter) {
            nodeSel.attr("transform", targetTransform).style("opacity", "0");
            const enterT = nodeSel.transition().delay(ANIMATION_FADE_MS + ANIMATION_MOVE_MS).duration(ANIMATION_FADE_MS).style("opacity", "1");
            track(enterT);
          } else {
            const moveT = nodeSel.transition().delay(ANIMATION_FADE_MS).duration(ANIMATION_MOVE_MS).attr("transform", targetTransform).style("opacity", "1");
            track(moveT);
          }
        } else {
          nodeSel.style("opacity", null).attr("transform", targetTransform);
        }
      }
      const slotContainers = {
        back: layersBackG,
        links: linksG,
        front: layersFrontG
      };
      const isDefaultLinks = (layer) => layer.slot === "links" && layer.id === "default-links";
      const disposeErrors = [];
      for (const slot of ["back", "links", "front"]) {
        const keep = new Set(
          activeLayers.filter((l) => l.slot === slot).map((l) => l.id)
        );
        for (const [layerId, entry] of layerGroups[slot]) {
          if (!keep.has(layerId)) {
            layerGroups[slot].delete(layerId);
            try {
              entry.layer.dispose?.({ group: entry.group, svgDefs, instanceId });
            } catch (error) {
              disposeErrors.push(error);
            } finally {
              interrupt_default(entry.group);
              select_default2(entry.group).selectAll("*").interrupt();
              entry.group.remove();
            }
          }
        }
        if (slot === "links" && !keep.has("default-links")) {
          const left = directLinkLayer;
          directLinkLayer = null;
          try {
            left?.dispose?.({ group: linksG, svgDefs, instanceId });
          } catch (error) {
            disposeErrors.push(error);
          } finally {
            const subGroups = new Set(
              [...layerGroups.links.values()].map((entry) => entry.group)
            );
            for (const child of Array.from(linksG.children)) {
              if (!subGroups.has(child)) {
                interrupt_default(child);
                select_default2(child).selectAll("*").interrupt();
                child.remove();
              }
            }
          }
        }
      }
      const subGroupOf = (layer) => {
        const groups = layerGroups[layer.slot];
        let entry = groups.get(layer.id);
        if (!entry) {
          const group = doc.createElementNS(SVG_NS2, "g");
          group.setAttribute("data-layer-id", layer.id);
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
      for (const slot of ["back", "links", "front"]) {
        const wanted = layerTargets.filter(({ layer }) => layer.slot === slot && !isDefaultLinks(layer)).map(({ group }) => group);
        const wantedSet = new Set(wanted);
        const present = Array.from(slotContainers[slot].children).filter(
          (child) => wantedSet.has(child)
        );
        if (present.length !== wanted.length || present.some((child, i) => child !== wanted[i])) {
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
          animation
        });
        if (res) {
          layerPromises.push(Promise.resolve(res).then(noop2, noop2));
        }
      }
      const linkTargets = layerTargets.filter(
        ({ layer }) => layer.slot === "links"
      );
      const defaultAt = linkTargets.findIndex(
        ({ layer }) => isDefaultLinks(layer)
      );
      if (defaultAt !== -1 && linkTargets.length > 1) {
        const under = linkTargets.slice(0, defaultAt).map(({ group }) => group);
        const over = linkTargets.slice(defaultAt + 1).filter(({ layer }) => !isDefaultLinks(layer)).map(({ group }) => group);
        let first = linksG.firstElementChild;
        for (const group of under) {
          if (first !== group) {
            linksG.insertBefore(group, first);
          } else {
            first = first.nextElementSibling;
          }
        }
        let last = linksG.lastElementChild;
        for (const group of [...over].reverse()) {
          if (last !== group) {
            linksG.insertBefore(group, last ? last.nextSibling : null);
          } else {
            last = last.previousElementSibling;
          }
        }
      }
      const expPromise = renderExpanders({
        container: expandersG,
        nodes: layout.nodes,
        direction: layout.direction,
        enabled: Boolean(currentConfig.expanders),
        animate: shouldAnimate,
        onExpanderClick: forwardExpanderClick,
        keyboard: Boolean(currentConfig.keyboard),
        label: currentConfig.expanderLabel
      });
      if (expPromise) {
        transitionPromises.push(expPromise);
      }
      for (const element of cutShort) {
        if (!touchedByHelpers.has(element) && !exitingElements.has(element) && element.isConnected) {
          animation.move(element, {});
        }
      }
      prevLayout = layout;
      currentConfig.onLayout?.(layout, { animated: shouldAnimate });
      const waitForLayers = layerPromises.length > 0 ? Promise.race([Promise.allSettled(layerPromises), cancelledPromise]) : Promise.resolve();
      const finished = waitForLayers.then(() => Promise.allSettled(transitionPromises)).then(noop2);
      if (disposeErrors.length > 0) {
        throw disposeErrors[0];
      }
      return { layout, finished };
    }
    function patchConfig(patch, viewState, options2) {
      if (disposed) return void 0;
      checkConfig({ ...currentConfig, ...patch });
      if (viewState !== void 0) checkViewState(viewState);
      if ("graph" in patch && patch.graph !== currentConfig.graph) {
        dataVersion++;
      }
      if ("nodePlugin" in patch || "layers" in patch || "theme" in patch || "direction" in patch) {
        configVersion++;
      }
      currentConfig = { ...currentConfig, ...patch };
      refreshStylesheet();
      const changesDrawing = Object.keys(patch).some(
        (k) => k !== "animate" && k !== "onPersonClick" && k !== "onFamilyClick" && k !== "onExpanderClick" && k !== "onLayout"
      );
      const nextViewState = viewState ?? lastViewState;
      if (nextViewState && (viewState || changesDrawing)) {
        return update(nextViewState, options2);
      }
      if ("onPersonClick" in patch || "onFamilyClick" in patch) {
        for (const state of retainedNodes.values()) {
          for (const item of state.marked) {
            refreshKeyboardAccess(item);
          }
        }
      }
      return void 0;
    }
    function setConfig(config, viewState, options2) {
      if (disposed) return void 0;
      checkConfig(config);
      if (viewState !== void 0) checkViewState(viewState);
      if (config.graph !== currentConfig.graph) {
        dataVersion++;
      }
      configVersion++;
      currentConfig = { ...config };
      refreshStylesheet();
      const nextViewState = viewState ?? lastViewState;
      return nextViewState ? update(nextViewState, options2) : void 0;
    }
    function remeasure() {
      if (disposed) return;
      getMeasurer().invalidate?.();
      configVersion++;
      if (lastViewState) {
        draw(lastViewState, true);
      }
    }
    function dispose() {
      if (disposed) return;
      disposed = true;
      cancelCurrentHelpers?.();
      cancelCurrentHelpers = null;
      interruptAllTransitions();
      for (const element of [...exitingElements.keys()]) {
        interrupt_default(element);
      }
      select_default2(rootG).selectAll("*").interrupt();
      if (fontsObj?.removeEventListener) {
        fontsObj.removeEventListener("loadingdone", fontLoadHandler);
      }
      const errors = [];
      const disposeLayer = (layer, group) => {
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
      dispose
    };
  }

  // src/toolkit/text-box.ts
  var SVG_NS3 = "http://www.w3.org/2000/svg";
  var nextClipCounter = 1;
  var BOX_PART_CLASSES = {
    underlay: "underlay",
    background: "background",
    frame: "frame",
    name: "name"
  };
  function paletteCss(options) {
    const { prefix, schemes, parts } = options;
    const colorTarget = options.colorTarget ?? "background";
    const part = parts?.[colorTarget] ?? `.${BOX_PART_CLASSES[colorTarget]}`;
    const rules = [];
    for (const scheme of schemes) {
      if (!scheme.palette) continue;
      for (const [rawToken, twoTone] of Object.entries(scheme.palette)) {
        const token = toClassToken(rawToken);
        if (!token) continue;
        if (colorTarget === "background") {
          rules.push(`${prefix} .${token} ${part} { fill: ${twoTone.fill}; }`);
        } else if (colorTarget === "frame") {
          rules.push(
            `${prefix} .${token} ${part} { stroke: ${twoTone.accent}; }`
          );
        } else {
          rules.push(`${prefix} .${token} ${part} { fill: ${twoTone.accent}; }`);
        }
      }
    }
    return rules;
  }
  function drawBoxParts(group, parts) {
    for (const part of parts) {
      const element = group.ownerDocument.createElementNS(SVG_NS3, part.tag);
      for (const attributes of [part.fixed, part.sized]) {
        for (const [name, value] of Object.entries(attributes ?? {})) {
          element.setAttribute(name, String(value));
        }
      }
      if (part.text !== void 0) {
        element.textContent = part.text;
      }
      drawBoxParts(element, part.children ?? []);
      group.appendChild(element);
    }
  }
  function resizeBoxParts(group, parts, animation) {
    const matches = (element, expected) => element.children.length === expected.length && expected.every((part, i) => {
      const child = element.children[i];
      return child.tagName === part.tag && matches(child, part.children ?? []);
    });
    if (!matches(group, parts)) {
      return false;
    }
    const resize = (element, expected) => {
      expected.forEach((part, i) => {
        const child = element.children[i];
        const changed = Object.entries(part.sized ?? {}).filter(
          ([name, value]) => child.getAttribute(name) !== String(value)
        );
        if (changed.length > 0) {
          animation.move(child, Object.fromEntries(changed));
        }
        resize(child, part.children ?? []);
      });
    };
    resize(group, parts);
    return true;
  }
  var FALLBACK_ROLE = {
    fontSize: 12,
    lineHeight: 14,
    align: "start"
  };
  function isSafeImageUrl(rawUrl) {
    if (!rawUrl) return void 0;
    const url = rawUrl.trim();
    if (!url) return void 0;
    if (/^(https?:\/\/|blob:|data:image\/|\/\/)/i.test(url)) {
      return url;
    }
    const firstSlashOrQuery = url.search(/[/?#]/);
    const colonIdx = url.indexOf(":");
    if (colonIdx !== -1 && (firstSlashOrQuery === -1 || colonIdx < firstSlashOrQuery)) {
      return void 0;
    }
    return url;
  }
  function resolveRole(roles, roleName, problems, reportedRoles) {
    const spec = Object.hasOwn(roles, roleName) ? roles[roleName] : void 0;
    if (spec) return spec;
    if (problems && reportedRoles && !reportedRoles.has(roleName)) {
      reportedRoles.add(roleName);
      problems.push({
        code: "UNKNOWN_LINE_ROLE",
        message: `Unknown text box line role "${roleName}"; falling back to default typography.`,
        entityId: roleName
      });
    }
    return FALLBACK_ROLE;
  }
  function toFontSpec(fontFamily, role) {
    return {
      fontFamily,
      fontSize: role.fontSize,
      ...role.fontWeight != null ? { fontWeight: role.fontWeight } : {},
      ...role.fontStyle != null ? { fontStyle: role.fontStyle } : {}
    };
  }
  function assignDefined2(target, source) {
    if (!source || typeof source !== "object" || Array.isArray(source)) {
      return target;
    }
    for (const [key, value] of Object.entries(source)) {
      if (value !== void 0 && key !== "__proto__") {
        target[key] = value;
      }
    }
    return target;
  }
  function resolveClipScopePrefix(group, instanceScopeId) {
    const cleanExplicit = (instanceScopeId ?? "").replace(/[^a-zA-Z0-9_-]/g, "").replace(/^topola-/, "");
    if (cleanExplicit) {
      return `topola-${cleanExplicit}`;
    }
    const nodeEl = group.closest("g.node");
    let cur = nodeEl ? nodeEl.parentElement : group;
    while (cur) {
      const classes = (cur.getAttribute("class") ?? "").split(/\s+/);
      const match = classes.find((cls) => /^topola-[a-zA-Z0-9_-]+$/.test(cls));
      if (match) return match;
      cur = cur.parentElement;
    }
    return "topola-local";
  }
  function createTextBox(options) {
    const {
      namespace,
      defaultTheme,
      content: contentFn,
      suppressWhenEmpty = false
    } = options;
    const mergeBoxTheme = (theme) => {
      const partial = theme;
      const merged = assignDefined2(
        assignDefined2(
          { ...DEFAULT_CORE_THEME },
          defaultTheme
        ),
        partial
      );
      const padding = assignDefined2({ ...defaultTheme.padding }, partial.padding);
      for (const side of ["top", "right", "bottom", "left"]) {
        if (!Number.isFinite(padding[side])) {
          padding[side] = defaultTheme.padding[side];
        }
      }
      merged.padding = padding;
      const roles = { ...defaultTheme.roles };
      if (partial?.roles && typeof partial.roles === "object" && !Array.isArray(partial.roles)) {
        for (const [key, rawSpec] of Object.entries(partial.roles)) {
          if (key === "__proto__" || !rawSpec || typeof rawSpec !== "object" || Array.isArray(rawSpec)) {
            continue;
          }
          const base = Object.hasOwn(defaultTheme.roles, key) ? defaultTheme.roles[key] : FALLBACK_ROLE;
          const fontSize = typeof rawSpec.fontSize === "number" && Number.isFinite(rawSpec.fontSize) && rawSpec.fontSize > 0 ? rawSpec.fontSize : base.fontSize;
          const lineHeight = typeof rawSpec.lineHeight === "number" && Number.isFinite(rawSpec.lineHeight) && rawSpec.lineHeight >= 0 ? rawSpec.lineHeight : base.lineHeight;
          roles[key] = {
            fontSize,
            lineHeight,
            ...rawSpec.fontWeight != null ? { fontWeight: rawSpec.fontWeight } : {},
            ...rawSpec.fontStyle != null ? { fontStyle: rawSpec.fontStyle } : {},
            ...rawSpec.align != null ? { align: rawSpec.align } : {},
            ...rawSpec.color != null ? { color: rawSpec.color } : {}
          };
        }
      }
      merged.roles = roles;
      for (const key of [
        "boxStrokeWidth",
        "cornerRadius",
        "minWidth",
        "minHeight",
        "imageWidth",
        "imageMinHeight"
      ]) {
        if (!Number.isFinite(merged[key]) || merged[key] < 0) {
          merged[key] = defaultTheme[key];
        }
      }
      for (const key of ["symbolColumnWidth", "badgeGap"]) {
        if (!Number.isFinite(merged[key])) {
          merged[key] = defaultTheme[key];
        }
      }
      return merged;
    };
    const boxParts = (item, width, height, rawTheme) => {
      if (width <= 0 || height <= 0) return [];
      const t = mergeBoxTheme(rawTheme);
      const box = contentFn(item) ?? {};
      const lines = box.lines ?? [];
      const symbolLines = box.symbolLines ?? [];
      const activeBadges = (box.badges ?? []).filter((b) => b.text.length > 0);
      const safeImage = isSafeImageUrl(box.imageUrl);
      const hasImage = Boolean(safeImage && t.imageWidth > 0);
      const textAreaWidth = hasImage ? Math.max(0, width - t.imageWidth) : width;
      const corners = t.cornerRadius > 0 ? { rx: t.cornerRadius, ry: t.cornerRadius } : {};
      const parts = [];
      const rect = (cls) => ({
        tag: "rect",
        fixed: { class: cls, ...corners },
        sized: { width, height }
      });
      parts.push(rect(BOX_PART_CLASSES.underlay));
      parts.push(rect(BOX_PART_CLASSES.background));
      let cursorY = t.padding.top;
      for (const line of lines) {
        const spec = resolveRole(t.roles, line.role);
        const baselineY = cursorY + Math.round(spec.lineHeight * 0.78);
        cursorY += spec.lineHeight;
        if (!line.text) continue;
        const align = spec.align ?? "start";
        const anchor = {};
        let tx = t.padding.left;
        if (align === "center") {
          anchor["text-anchor"] = "middle";
          tx = textAreaWidth / 2;
        } else if (align === "end") {
          anchor["text-anchor"] = "end";
          tx = textAreaWidth - t.padding.right;
        }
        parts.push({
          tag: "text",
          fixed: { class: toClassToken(line.role) || "text", ...anchor },
          sized: { transform: `translate(${tx}, ${baselineY})` },
          text: line.text
        });
      }
      for (const sLine of symbolLines) {
        const spec = resolveRole(t.roles, sLine.role);
        const baselineY = cursorY + Math.round(spec.lineHeight * 0.78);
        cursorY += spec.lineHeight;
        const roleCls = toClassToken(sLine.role) || "details";
        if (sLine.symbol) {
          const symX = t.padding.left + Math.round(t.symbolColumnWidth * 0.36);
          parts.push({
            tag: "text",
            fixed: {
              class: roleCls,
              "text-anchor": "middle",
              transform: `translate(${symX}, ${baselineY})`
            },
            text: sLine.symbol
          });
        }
        if (sLine.text) {
          const txtX = t.padding.left + t.symbolColumnWidth - 3;
          parts.push({
            tag: "text",
            fixed: {
              class: roleCls,
              transform: `translate(${txtX}, ${baselineY})`
            },
            text: sLine.text
          });
        }
      }
      const badgeY = height - Math.max(4, t.padding.bottom - 1);
      for (const badge of activeBadges) {
        const cls = toClassToken(badge.role) || "badge";
        if (badge.position === "right") {
          const rx = textAreaWidth - Math.max(5, t.padding.right);
          parts.push({
            tag: "text",
            fixed: { class: cls, "text-anchor": "end" },
            sized: { transform: `translate(${rx}, ${badgeY})` },
            text: badge.text
          });
        } else {
          const lx = Math.max(8, t.padding.left + 4);
          parts.push({
            tag: "text",
            fixed: { class: cls },
            sized: { transform: `translate(${lx}, ${badgeY})` },
            text: badge.text
          });
        }
      }
      if (hasImage && safeImage) {
        parts.push({
          tag: "clipPath",
          children: [
            {
              tag: "rect",
              fixed: { y: 0, ...corners },
              sized: { x: -textAreaWidth, width, height }
            }
          ]
        });
        parts.push({
          tag: "image",
          fixed: {
            class: "image",
            width: t.imageWidth,
            preserveAspectRatio: "xMidYMin slice",
            href: safeImage
          },
          sized: { height, transform: `translate(${textAreaWidth}, 0)` }
        });
      }
      parts.push(rect(BOX_PART_CLASSES.frame));
      return parts;
    };
    const drawBox = (group, item, width, height, ctx) => {
      drawBoxParts(group, boxParts(item, width, height, ctx.theme));
      const children2 = Array.from(group.children);
      const clipPath = children2.find((child) => child.tagName === "clipPath");
      const image = children2.find((child) => child.tagName === "image");
      if (clipPath && image) {
        const rootCls = resolveClipScopePrefix(group, ctx.instanceScopeId);
        const clipId = `${rootCls}-clip-${nextClipCounter++}`;
        clipPath.setAttribute("id", clipId);
        image.setAttribute("clip-path", `url(#${clipId})`);
      }
    };
    return {
      namespace,
      defaultTheme,
      getCss(scopeSelector, rawTheme, schemes) {
        const t = mergeBoxTheme(rawTheme);
        const ns = `.${namespace}`;
        const underlayFill = t.underlayFill ?? "#ffffff";
        const rules = [
          `${scopeSelector} ${ns} text { font-family: ${t.fontFamily}; font-size: ${FALLBACK_ROLE.fontSize}px; fill: ${t.textColor}; }`,
          `${scopeSelector} ${ns} .underlay { fill: ${underlayFill}; stroke: none; }`,
          `${scopeSelector} ${ns} .background { fill: ${t.boxFill}; stroke: none; }`,
          `${scopeSelector} ${ns} .frame { fill: none; stroke: ${t.boxStroke}; stroke-width: ${t.boxStrokeWidth}px; }`
        ];
        for (const [roleName, roleSpec] of Object.entries(t.roles)) {
          const cleanRole = toClassToken(roleName);
          if (!cleanRole) continue;
          const decls = [`font-size: ${roleSpec.fontSize}px;`];
          if (roleSpec.fontWeight != null) {
            decls.push(`font-weight: ${roleSpec.fontWeight};`);
          }
          if (roleSpec.fontStyle != null) {
            decls.push(`font-style: ${roleSpec.fontStyle};`);
          }
          if (roleSpec.color != null) {
            decls.push(`fill: ${roleSpec.color};`);
          }
          rules.push(
            `${scopeSelector} ${ns} .${cleanRole} { ${decls.join(" ")} }`
          );
        }
        rules.push(
          ...paletteCss({
            prefix: `${scopeSelector} ${ns}`,
            schemes,
            colorTarget: t.colorTarget
          })
        );
        return rules.join("\n");
      },
      measureBox(item, ctx) {
        const t = mergeBoxTheme(ctx.theme);
        const box = contentFn(item);
        if (!box) {
          return suppressWhenEmpty ? { width: 0, height: 0 } : { width: t.minWidth, height: t.minHeight };
        }
        const lines = box.lines ?? [];
        const symbolLines = box.symbolLines ?? [];
        const activeBadges = (box.badges ?? []).filter((b) => b.text.length > 0);
        const safeImage = isSafeImageUrl(box.imageUrl);
        if (suppressWhenEmpty && !lines.some((line) => line.text) && !symbolLines.some((line) => line.symbol || line.text) && activeBadges.length === 0 && !safeImage) {
          return { width: 0, height: 0 };
        }
        const reportedRoles = /* @__PURE__ */ new Set();
        const hPad = t.padding.left + t.padding.right;
        let maxTextWidth = 0;
        let totalLinesHeight = 0;
        for (const line of lines) {
          const spec = resolveRole(
            t.roles,
            line.role,
            ctx.problems,
            reportedRoles
          );
          const w = (line.text ? ctx.measurer.measureWidth(
            line.text,
            toFontSpec(t.fontFamily, spec)
          ) : 0) + hPad;
          if (w > maxTextWidth) maxTextWidth = w;
          totalLinesHeight += spec.lineHeight;
        }
        for (const sLine of symbolLines) {
          const spec = resolveRole(
            t.roles,
            sLine.role,
            ctx.problems,
            reportedRoles
          );
          const w = (sLine.text ? ctx.measurer.measureWidth(
            sLine.text,
            toFontSpec(t.fontFamily, spec)
          ) : 0) + t.padding.left + t.symbolColumnWidth + t.padding.right;
          if (w > maxTextWidth) maxTextWidth = w;
          totalLinesHeight += spec.lineHeight;
        }
        if (activeBadges.length > 0) {
          let leftW = 0;
          let rightW = 0;
          let badgeRowH = 0;
          for (const badge of activeBadges) {
            const spec = resolveRole(
              t.roles,
              badge.role,
              ctx.problems,
              reportedRoles
            );
            const bw = ctx.measurer.measureWidth(
              badge.text,
              toFontSpec(t.fontFamily, spec)
            );
            if (badge.position === "left") {
              leftW += bw;
            } else {
              rightW += bw;
            }
            if (spec.lineHeight > badgeRowH) badgeRowH = spec.lineHeight;
          }
          const badgeOuterPad = Math.max(8, t.padding.left + 4) + Math.max(5, t.padding.right);
          const badgeW = leftW + rightW + (leftW > 0 ? t.badgeGap : 0) + badgeOuterPad;
          if (badgeW > maxTextWidth) maxTextWidth = badgeW;
          totalLinesHeight += badgeRowH;
        }
        const textColWidth = Math.max(t.minWidth, maxTextWidth);
        const textColHeight = Math.max(
          t.minHeight,
          t.padding.top + totalLinesHeight + t.padding.bottom
        );
        if (safeImage && t.imageWidth > 0) {
          return {
            width: textColWidth + t.imageWidth,
            height: Math.max(textColHeight, t.imageMinHeight)
          };
        }
        return { width: textColWidth, height: textColHeight };
      },
      drawBox,
      resizeBox(group, item, width, height, ctx) {
        const parts = boxParts(item, width, height, ctx.theme);
        if (!resizeBoxParts(group, parts, ctx.animation)) {
          while (group.firstChild) {
            group.removeChild(group.firstChild);
          }
          drawBox(group, item, width, height, { theme: ctx.theme });
        }
      }
    };
  }

  // src/toolkit/couple-assembler.ts
  var SVG_NS4 = "http://www.w3.org/2000/svg";
  var REGION_ATTRIBUTE = "data-topola-region";
  var regionKey2 = (region) => `${region.kind}:${region.id}`;
  function splitPlainRules(css) {
    const rules = [];
    let depth = 0;
    let ruleStart = -1;
    let i = 0;
    while (i < css.length) {
      const ch = css[i];
      if (depth === 0 && ruleStart === -1 && /\s/.test(ch)) {
        i++;
        continue;
      }
      if (ch === "/" && css[i + 1] === "*") {
        const end = css.indexOf("*/", i + 2);
        if (end === -1) return void 0;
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
          const sc = css[i];
          if (sc === "\\") {
            i += 2;
            continue;
          }
          if (sc === "\n" || sc === "\r") return void 0;
          if (sc === ch) {
            closed = true;
            i++;
            break;
          }
          i++;
        }
        if (!closed) return void 0;
        continue;
      }
      if (ch === "@") return void 0;
      if (ch === "{") {
        if (depth !== 0 || ruleStart === -1) return void 0;
        depth = 1;
        i++;
        continue;
      }
      if (ch === "}") {
        if (depth !== 1) return void 0;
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
    if (depth !== 0 || ruleStart !== -1) return void 0;
    return rules;
  }
  function createCoupleAssembler(options) {
    const { personBox, familyBox } = options;
    return {
      defaultTheme: options.defaultTheme,
      getCss(scopeSelector, theme, schemes) {
        const personCss = personBox.getCss(scopeSelector, theme, schemes);
        if (!familyBox) return personCss;
        const familyCss = familyBox.getCss(scopeSelector, theme, schemes);
        if (familyBox.namespace !== personBox.namespace) {
          return [personCss, familyCss].filter(Boolean).join("\n");
        }
        const personRules = splitPlainRules(personCss);
        const familyRules = splitPlainRules(familyCss);
        if (!personRules || !familyRules) {
          return [personCss, familyCss].filter(Boolean).join("\n");
        }
        const known = new Set(personRules);
        const ownRules = familyRules.filter((rule) => !known.has(rule));
        return [personCss, ...ownRules].filter(Boolean).join("\n");
      },
      sizeNodes(nodes, ctx) {
        const rawMap = /* @__PURE__ */ new Map();
        const maxPersonAlongPerRow = /* @__PURE__ */ new Map();
        for (const input of nodes) {
          const sub = {};
          let nodePersonMaxAlong = 0;
          if (input.indiId !== void 0) {
            const sz = personBox.measureBox(
              {
                personId: input.indiId,
                nodeId: input.nodeId,
                generation: input.generation,
                isRoot: input.isRoot
              },
              ctx
            );
            const abs = screenSizeToAbstract(sz.width, sz.height, ctx.direction);
            sub.indi = abs;
            if (abs.along > nodePersonMaxAlong) nodePersonMaxAlong = abs.along;
          }
          if (input.spouseId !== void 0) {
            const sz = personBox.measureBox(
              {
                personId: input.spouseId,
                nodeId: input.nodeId,
                generation: input.generation,
                isRoot: input.isRoot
              },
              ctx
            );
            const abs = screenSizeToAbstract(sz.width, sz.height, ctx.direction);
            sub.spouse = abs;
            if (abs.along > nodePersonMaxAlong) nodePersonMaxAlong = abs.along;
          }
          if (familyBox && input.familyId !== void 0) {
            const sz = familyBox.measureBox(
              {
                familyId: input.familyId,
                nodeId: input.nodeId,
                generation: input.generation,
                isRoot: input.isRoot
              },
              ctx
            );
            if (sz.width > 0 && sz.height > 0) {
              sub.family = screenSizeToAbstract(
                sz.width,
                sz.height,
                ctx.direction
              );
            }
          }
          rawMap.set(input.nodeId, sub);
          const prevRowMax = maxPersonAlongPerRow.get(input.rowId) ?? 0;
          if (nodePersonMaxAlong > prevRowMax) {
            maxPersonAlongPerRow.set(input.rowId, nodePersonMaxAlong);
          }
        }
        const result = /* @__PURE__ */ new Map();
        const isHoriz = isHorizontalDirection(ctx.direction);
        for (const input of nodes) {
          const sub = rawMap.get(input.nodeId);
          const hasAnyPerson = Boolean(sub.indi || sub.spouse);
          const personAlong = hasAnyPerson ? maxPersonAlongPerRow.get(input.rowId) ?? 0 : 0;
          const famAlong = sub.family?.along ?? 0;
          const famAcross = sub.family?.across ?? 0;
          const hasFam = famAlong > 0 && famAcross > 0;
          const regions = [];
          if (sub.indi && sub.spouse) {
            const ai = sub.indi.across;
            const as = sub.spouse.across;
            let famAcrossStart = 0;
            if (hasFam) {
              if (isHoriz) {
                famAcrossStart = -famAcross / 2;
              } else if (ai + as <= famAcross) {
                famAcrossStart = -ai - (famAcross - ai - as) / 2;
              } else {
                famAcrossStart = Math.max(
                  -ai,
                  Math.min(-famAcross / 2, as - famAcross)
                );
              }
            }
            const acrossBefore = Math.max(ai, hasFam ? -famAcrossStart : 0);
            const acrossAfter = Math.max(
              as,
              hasFam ? famAcrossStart + famAcross : 0
            );
            regions.push({
              kind: "person",
              id: input.indiId,
              x: -ai,
              y: -personAlong,
              width: ai,
              height: personAlong
            });
            regions.push({
              kind: "person",
              id: input.spouseId,
              x: 0,
              y: -personAlong,
              width: as,
              height: personAlong
            });
            if (hasFam && input.familyId !== void 0) {
              regions.push({
                kind: "family",
                id: input.familyId,
                x: famAcrossStart,
                y: 0,
                width: famAcross,
                height: famAlong
              });
            }
            result.set(input.nodeId, {
              extents: {
                alongBefore: personAlong,
                alongAfter: famAlong,
                acrossBefore,
                acrossAfter
              },
              anchors: {
                indiParents: { along: -personAlong, across: -ai / 2 },
                spouseParents: { along: -personAlong, across: as / 2 },
                children: { along: famAlong, across: 0 }
              },
              regions
            });
          } else {
            const singlePerson = sub.indi ?? sub.spouse;
            const singlePersonId = sub.indi !== void 0 ? input.indiId : input.spouseId;
            const singleAcross = singlePerson?.across ?? 0;
            const halfAcross = Math.max(singleAcross, hasFam ? famAcross : 0) / 2;
            if (singlePerson && singlePersonId !== void 0) {
              regions.push({
                kind: "person",
                id: singlePersonId,
                x: -singleAcross / 2,
                y: -personAlong,
                width: singleAcross,
                height: personAlong
              });
            }
            if (hasFam && input.familyId !== void 0) {
              regions.push({
                kind: "family",
                id: input.familyId,
                x: -famAcross / 2,
                y: 0,
                width: famAcross,
                height: famAlong
              });
            }
            result.set(input.nodeId, {
              extents: {
                alongBefore: personAlong,
                alongAfter: famAlong,
                acrossBefore: halfAcross,
                acrossAfter: halfAcross
              },
              anchors: {
                indiParents: { along: -personAlong, across: 0 },
                spouseParents: { along: -personAlong, across: 0 },
                children: { along: famAlong, across: 0 }
              },
              regions
            });
          }
        }
        return result;
      },
      drawNode(group, node, ctx) {
        const doc = group.ownerDocument;
        const wrapper = doc.createElementNS(SVG_NS4, "g");
        wrapper.setAttribute("class", personBox.namespace);
        group.appendChild(wrapper);
        for (const region of node.regions) {
          if (region.kind === "person") {
            const pGroup = doc.createElementNS(SVG_NS4, "g");
            pGroup.setAttribute(REGION_ATTRIBUTE, regionKey2(region));
            pGroup.setAttribute(
              "transform",
              `translate(${region.x}, ${region.y})`
            );
            wrapper.appendChild(pGroup);
            personBox.drawBox(
              pGroup,
              {
                personId: region.id,
                nodeId: node.id,
                generation: node.generation,
                isRoot: node.isRoot
              },
              region.width,
              region.height,
              { theme: ctx.theme }
            );
            ctx.helpers.markPerson(pGroup, region.id);
          } else if (region.kind === "family" && familyBox) {
            const fContainer = familyBox.namespace === personBox.namespace ? wrapper : (() => {
              const fw = doc.createElementNS(SVG_NS4, "g");
              fw.setAttribute("class", familyBox.namespace);
              group.appendChild(fw);
              return fw;
            })();
            const fGroup = doc.createElementNS(SVG_NS4, "g");
            fGroup.setAttribute(REGION_ATTRIBUTE, regionKey2(region));
            fGroup.setAttribute(
              "transform",
              `translate(${region.x}, ${region.y})`
            );
            fContainer.appendChild(fGroup);
            familyBox.drawBox(
              fGroup,
              {
                familyId: region.id,
                nodeId: node.id,
                generation: node.generation,
                isRoot: node.isRoot
              },
              region.width,
              region.height,
              { theme: ctx.theme }
            );
            ctx.helpers.markFamily(fGroup, region.id);
          }
        }
      },
      /**
       * Moves every box to its new place and brings it to its new size. A box
       * that cannot resize itself is drawn again inside its group.
       */
      resizeNode(group, node, ctx) {
        const boxGroups = /* @__PURE__ */ new Map();
        for (const boxGroup of Array.from(
          group.querySelectorAll(`[${REGION_ATTRIBUTE}]`)
        )) {
          const key = boxGroup.getAttribute(REGION_ATTRIBUTE);
          const groups = boxGroups.get(key) ?? [];
          groups.push(boxGroup);
          boxGroups.set(key, groups);
        }
        const resize = (box, item, region) => {
          const boxGroup = boxGroups.get(regionKey2(region))?.shift();
          if (!boxGroup) return;
          ctx.animation.move(boxGroup, {
            transform: `translate(${region.x}, ${region.y})`
          });
          if (box.resizeBox) {
            box.resizeBox(boxGroup, item, region.width, region.height, ctx);
          } else {
            while (boxGroup.firstChild) {
              boxGroup.removeChild(boxGroup.firstChild);
            }
            box.drawBox(boxGroup, item, region.width, region.height, {
              theme: ctx.theme
            });
          }
        };
        for (const region of node.regions) {
          const item = {
            nodeId: node.id,
            generation: node.generation,
            isRoot: node.isRoot
          };
          if (region.kind === "person") {
            resize(personBox, { ...item, personId: region.id }, region);
          } else if (familyBox) {
            resize(familyBox, { ...item, familyId: region.id }, region);
          }
        }
      }
    };
  }

  // src/model/graph-adapter.ts
  var EMPTY_STRINGS = Object.freeze([]);
  var EMPTY_PARTNERS = Object.freeze([
    null,
    null
  ]);
  function isModelGraph(value) {
    return Boolean(value) && typeof value === "object" && typeof value.getPerson === "function" && typeof value.hasPerson === "function";
  }
  function toModelGraph(model) {
    return isModelGraph(model) ? model : createModelGraph(model);
  }
  function createModelGraph(data) {
    if (!data || typeof data !== "object" || !Array.isArray(data.indis) || !Array.isArray(data.fams)) {
      throw new TypeError(
        "createModelGraph() expects { indis, fams } model data."
      );
    }
    const personMap = /* @__PURE__ */ new Map();
    const familyMap = /* @__PURE__ */ new Map();
    const problems = [];
    for (const indi of data.indis) {
      if (!indi?.id) continue;
      if (personMap.has(indi.id)) {
        problems.push({
          code: "DUPLICATE_ID",
          message: `Person "${indi.id}" has more than one record; the last one is used.`,
          entityId: indi.id
        });
      }
      personMap.set(indi.id, indi);
    }
    for (const fam of data.fams) {
      if (!fam?.id) continue;
      if (familyMap.has(fam.id)) {
        problems.push({
          code: "DUPLICATE_ID",
          message: `Family "${fam.id}" has more than one record; the last one is used.`,
          entityId: fam.id
        });
      }
      familyMap.set(fam.id, fam);
    }
    const parentFamilyByPerson = /* @__PURE__ */ new Map();
    const spouseFamiliesByPerson = /* @__PURE__ */ new Map();
    const partnersByFamily = /* @__PURE__ */ new Map();
    const childrenByFamily = /* @__PURE__ */ new Map();
    const spouseFamilySets = /* @__PURE__ */ new Map();
    const childSets = /* @__PURE__ */ new Map();
    const uniqueLinks = (ids, describe, ownerId) => {
      const nonEmpty = ids?.filter((id2) => Boolean(id2));
      const unique2 = new Set(nonEmpty);
      if (nonEmpty && unique2.size !== nonEmpty.length) {
        problems.push({
          code: "DUPLICATE_LINK",
          message: `${describe()} more than once.`,
          entityId: ownerId
        });
      }
      return unique2;
    };
    for (const indi of personMap.values()) {
      parentFamilyByPerson.set(indi.id, indi.famc || null);
      const fams = uniqueLinks(
        indi.fams,
        () => `Person "${indi.id}" lists a family in fams`,
        indi.id
      );
      spouseFamilySets.set(indi.id, fams);
      spouseFamiliesByPerson.set(indi.id, [...fams]);
    }
    for (const fam of familyMap.values()) {
      const husb = fam.husb || null;
      let wife = fam.wife || null;
      if (husb !== null && husb === wife) {
        wife = null;
        problems.push({
          code: "DUPLICATE_LINK",
          message: `Family "${fam.id}" lists "${husb}" as both partners.`,
          entityId: fam.id
        });
      }
      partnersByFamily.set(fam.id, [husb, wife]);
      const children2 = uniqueLinks(
        fam.children,
        () => `Family "${fam.id}" lists a child`,
        fam.id
      );
      childSets.set(fam.id, children2);
      childrenByFamily.set(fam.id, [...children2]);
    }
    for (const indi of personMap.values()) {
      if (indi.famc) {
        const famChildren = childrenByFamily.get(indi.famc);
        const famChildSet = childSets.get(indi.famc);
        if (!famChildren || !famChildSet) {
          problems.push({
            code: "MISSING_FAMILY",
            message: `Person "${indi.id}" references missing famc "${indi.famc}".`,
            entityId: indi.famc
          });
        } else if (!famChildSet.has(indi.id)) {
          famChildSet.add(indi.id);
          famChildren.push(indi.id);
          problems.push({
            code: "ASYMMETRIC_CHILD_LINK",
            message: `Person "${indi.id}" has famc "${indi.famc}", but family did not list them in children.`,
            entityId: indi.id
          });
        }
      }
      for (const famId of spouseFamilySets.get(indi.id)) {
        const partners = partnersByFamily.get(famId);
        if (!partners) {
          problems.push({
            code: "MISSING_FAMILY",
            message: `Person "${indi.id}" references missing fams "${famId}".`,
            entityId: famId
          });
          continue;
        }
        if (partners[0] !== indi.id && partners[1] !== indi.id) {
          const slots = indi.sex === "F" ? [1, 0] : [0, 1];
          const isMissing = (slot2) => {
            const partnerId = partners[slot2];
            return partnerId !== null && !personMap.has(partnerId);
          };
          const slot = slots.find((s) => partners[s] === null) ?? slots.find(isMissing);
          if (slot !== void 0) {
            const missing = partners[slot];
            if (missing !== null) {
              problems.push({
                code: "MISSING_PERSON",
                message: `Family "${famId}" references missing partner "${missing}".`,
                entityId: missing
              });
            }
            partners[slot] = indi.id;
          } else {
            spouseFamilySets.get(indi.id).delete(famId);
            spouseFamiliesByPerson.set(
              indi.id,
              spouseFamiliesByPerson.get(indi.id).filter((id2) => id2 !== famId)
            );
            problems.push({
              code: "UNRESOLVED_SPOUSE_LINK",
              message: `Person "${indi.id}" has fams "${famId}", but the family already has two other partners; the link is ignored.`,
              entityId: indi.id
            });
            continue;
          }
          problems.push({
            code: "ASYMMETRIC_SPOUSE_LINK",
            message: `Person "${indi.id}" has fams "${famId}", but family did not list them as partner.`,
            entityId: indi.id
          });
        }
      }
    }
    for (const fam of familyMap.values()) {
      const [husb, wife] = partnersByFamily.get(fam.id);
      for (const partnerId of [husb, wife]) {
        if (!partnerId) continue;
        const pFams = spouseFamiliesByPerson.get(partnerId);
        const pFamSet = spouseFamilySets.get(partnerId);
        if (!pFams || !pFamSet) {
          problems.push({
            code: "MISSING_PERSON",
            message: `Family "${fam.id}" references missing partner "${partnerId}".`,
            entityId: partnerId
          });
        } else if (!pFamSet.has(fam.id)) {
          pFamSet.add(fam.id);
          pFams.push(fam.id);
          problems.push({
            code: "ASYMMETRIC_SPOUSE_LINK",
            message: `Family "${fam.id}" lists partner "${partnerId}", but person did not list "${fam.id}" in fams.`,
            entityId: fam.id
          });
        }
      }
      for (const childId of childSets.get(fam.id)) {
        if (!personMap.has(childId)) {
          problems.push({
            code: "MISSING_PERSON",
            message: `Family "${fam.id}" references missing child "${childId}".`,
            entityId: childId
          });
          continue;
        }
        const curFamc = parentFamilyByPerson.get(childId);
        if (!curFamc) {
          parentFamilyByPerson.set(childId, fam.id);
          problems.push({
            code: "ASYMMETRIC_CHILD_LINK",
            message: `Family "${fam.id}" lists child "${childId}", but person had no famc.`,
            entityId: childId
          });
        } else if (!familyMap.has(curFamc)) {
          parentFamilyByPerson.set(childId, fam.id);
          problems.push({
            code: "ASYMMETRIC_CHILD_LINK",
            message: `Family "${fam.id}" lists child "${childId}", whose famc "${curFamc}" does not exist.`,
            entityId: childId
          });
        }
      }
    }
    return {
      problems,
      hasPerson(id2) {
        return personMap.has(id2);
      },
      hasFamily(id2) {
        return familyMap.has(id2);
      },
      getPerson(id2) {
        return personMap.get(id2);
      },
      getFamily(id2) {
        return familyMap.get(id2);
      },
      getPersonParentFamily(personId) {
        return parentFamilyByPerson.get(personId) ?? null;
      },
      getPersonSpouseFamilies(personId) {
        return spouseFamiliesByPerson.get(personId) ?? EMPTY_STRINGS;
      },
      getFamilyPartners(familyId) {
        return partnersByFamily.get(familyId) ?? EMPTY_PARTNERS;
      },
      getFamilyChildren(familyId) {
        return childrenByFamily.get(familyId) ?? EMPTY_STRINGS;
      }
    };
  }

  // src/model/date-format.ts
  var MONTHS_EN = /* @__PURE__ */ new Map([
    [1, "Jan"],
    [2, "Feb"],
    [3, "Mar"],
    [4, "Apr"],
    [5, "May"],
    [6, "Jun"],
    [7, "Jul"],
    [8, "Aug"],
    [9, "Sep"],
    [10, "Oct"],
    [11, "Nov"],
    [12, "Dec"]
  ]);
  var QUALIFIERS_I18N = /* @__PURE__ */ new Map([
    [
      "bg",
      /* @__PURE__ */ new Map([
        ["cal", "\u043F\u0440\u0438\u0431\u043B."],
        ["abt", "\u043E\u043A."],
        ["est", "\u043E\u0446."],
        ["before", "\u043F\u0440\u0435\u0434\u0438"],
        ["after", "\u0441\u043B\u0435\u0434"]
      ])
    ],
    [
      "cs",
      /* @__PURE__ */ new Map([
        ["cal", "vypo\u010Dt."],
        ["abt", "okolo"],
        ["est", "odhadem"],
        ["before", "p\u0159ed"],
        ["after", "po"]
      ])
    ],
    [
      "de",
      /* @__PURE__ */ new Map([
        ["cal", "errech."],
        ["abt", "etwa"],
        ["est", "gesch\xE4t."],
        ["before", "vor"],
        ["after", "nach"]
      ])
    ],
    [
      "en",
      /* @__PURE__ */ new Map([
        ["cal", "cal"],
        ["abt", "abt"],
        ["est", "est"],
        ["before", "before"],
        ["after", "after"]
      ])
    ],
    [
      "fr",
      /* @__PURE__ */ new Map([
        ["cal", "calc."],
        ["abt", "vers"],
        ["est", "est."],
        ["before", "avant"],
        ["after", "apr\xE8s"]
      ])
    ],
    [
      "it",
      /* @__PURE__ */ new Map([
        ["cal", "calc."],
        ["abt", "circa il"],
        ["est", "stim."],
        ["before", "prima del"],
        ["after", "dopo del"]
      ])
    ],
    [
      "pl",
      /* @__PURE__ */ new Map([
        ["cal", "wyl."],
        ["abt", "ok."],
        ["est", "szac."],
        ["before", "przed"],
        ["after", "po"]
      ])
    ],
    [
      "ru",
      /* @__PURE__ */ new Map([
        ["cal", "\u0432\u044B\u0447."],
        ["abt", "\u043E\u043A."],
        ["est", "\u043E\u0446\u0435\u043D."],
        ["before", "\u0434\u043E"],
        ["after", "\u043F\u043E\u0441\u043B\u0435"]
      ])
    ],
    [
      "sv",
      /* @__PURE__ */ new Map([
        ["cal", "ber."],
        ["abt", "ung."],
        ["est", "uppsk."],
        ["before", "f\xF6re"],
        ["after", "efter"]
      ])
    ]
  ]);
  var formatterCache = /* @__PURE__ */ new Map();
  var MAX_FORMATTERS = 256;
  function getFormatter(locale, parts) {
    const key = `${locale}|${+parts.day}${+parts.month}${+parts.year}`;
    let formatter = formatterCache.get(key);
    if (formatter === void 0) {
      const options = { timeZone: "UTC" };
      if (parts.day) options.day = "numeric";
      if (parts.month) options.month = "short";
      if (parts.year) options.year = "numeric";
      try {
        formatter = new Intl.DateTimeFormat(normalizeIntlLocale(locale), options);
      } catch {
        const language = normalizeLanguage(locale);
        try {
          formatter = language ? new Intl.DateTimeFormat(language, options) : null;
        } catch {
          formatter = null;
        }
      }
      if (formatterCache.size >= MAX_FORMATTERS) {
        const oldest = formatterCache.keys().next();
        if (!oldest.done) formatterCache.delete(oldest.value);
      }
      formatterCache.set(key, formatter);
    }
    return formatter;
  }
  function normalizeLanguage(locale) {
    if (!locale) return void 0;
    return locale.trim().split(/[-_.@]/)[0]?.toLowerCase() || void 0;
  }
  function normalizeIntlLocale(locale) {
    return locale.trim().replace(/[.@].*$/, "").replace(/_/g, "-");
  }
  function getShortMonth(month) {
    return MONTHS_EN.get(month) ?? String(month);
  }
  function formatDatePlainly(day, month, year) {
    return [
      day !== void 0 ? String(day) : "",
      month !== void 0 ? getShortMonth(month) : "",
      year !== void 0 ? String(year) : ""
    ].filter(Boolean).join(" ");
  }
  function getQualifier(qualifier, locale) {
    const language = normalizeLanguage(locale) ?? "en";
    const key = qualifier.toLowerCase();
    return QUALIFIERS_I18N.get(language)?.get(key) ?? QUALIFIERS_I18N.get("en")?.get(key) ?? qualifier;
  }
  function normalizeWhitespace(s) {
    return s.trim().replace(/\s+/g, " ");
  }
  var formattedDates = /* @__PURE__ */ new Map();
  var MAX_FORMATTED_DATES = 1e5;
  function formatDateOnly(day, month, year, locale) {
    if (day === void 0 && month === void 0 && year === void 0) {
      return "";
    }
    const language = normalizeLanguage(locale);
    if (typeof Intl === "undefined" || !Intl.DateTimeFormat || !locale || language === "en") {
      return formatDatePlainly(day, month, year);
    }
    const key = `${locale}|${day}|${month}|${year}`;
    let formatted = formattedDates.get(key);
    if (formatted === void 0) {
      formatted = formatDateWithIntl(day, month, year, locale);
      if (formattedDates.size >= MAX_FORMATTED_DATES) {
        const oldest = formattedDates.keys().next();
        if (!oldest.done) formattedDates.delete(oldest.value);
      }
      formattedDates.set(key, formatted);
    }
    return formatted;
  }
  function formatDateWithIntl(day, month, year, locale) {
    const formatter = getFormatter(locale, {
      day: day !== void 0,
      month: month !== void 0,
      year: year !== void 0
    });
    if (!formatter) {
      return formatDatePlainly(day, month, year);
    }
    const d = new Date(Date.UTC(2e3, 0, 1));
    d.setUTCFullYear(year ?? 2e3, month !== void 0 ? month - 1 : 0, day ?? 1);
    if (d.getUTCFullYear() !== (year ?? 2e3) || d.getUTCMonth() !== (month ?? 1) - 1 || d.getUTCDate() !== (day ?? 1) || year !== void 0 && year < 1) {
      return formatDatePlainly(day, month, year);
    }
    return formatter.format(d);
  }
  function formatDate(date, locale) {
    if (!date) return "";
    const day = date.day ?? void 0;
    const month = date.month ?? void 0;
    const year = date.year ?? void 0;
    const qualifier = date.qualifier ?? void 0;
    const text = date.text ?? "";
    const parts = [
      qualifier ? getQualifier(qualifier, locale) : "",
      formatDateOnly(day, month, year, locale),
      text
    ].filter(Boolean);
    return normalizeWhitespace(parts.join(" "));
  }
  function formatDateOrRange(dateOrRange, locale) {
    if (!dateOrRange) return "";
    if (dateOrRange.date) {
      return formatDate(dateOrRange.date, locale);
    }
    if (!dateOrRange.dateRange) {
      return "";
    }
    const from = dateOrRange.dateRange.from ? formatDate(dateOrRange.dateRange.from, locale) : "";
    const to = dateOrRange.dateRange.to ? formatDate(dateOrRange.dateRange.to, locale) : "";
    if (from && to) {
      return normalizeWhitespace(`${from} .. ${to}`);
    }
    if (from) {
      return normalizeWhitespace(`${getQualifier("after", locale)} ${from}`);
    }
    if (to) {
      return normalizeWhitespace(`${getQualifier("before", locale)} ${to}`);
    }
    return "";
  }

  // src/model/confidence.ts
  var UNLIMITED = 4;
  function toLevel(value) {
    if (value == null || Number.isNaN(value)) return void 0;
    return Math.max(0, Math.min(UNLIMITED, Math.floor(value)));
  }
  function isRated(person) {
    return person !== void 0 && ((toLevel(person.confidence) ?? UNLIMITED) < UNLIMITED || (toLevel(person.parentLinkConfidence) ?? UNLIMITED) < UNLIMITED);
  }
  function computeConfidenceMap(input, startIndiId, unrated) {
    if (isModelGraph(input)) {
      if (unrated?.has(startIndiId)) {
        return /* @__PURE__ */ new Map();
      }
    } else {
      if (!input || typeof input !== "object" || !Array.isArray(input.indis) || !Array.isArray(input.fams)) {
        throw new TypeError(
          "computeConfidenceMap() expects a ModelGraph or { indis, fams } model data."
        );
      }
      if (!input.indis.some((indi) => Boolean(indi?.id) && isRated(indi))) {
        if (unrated) {
          for (const indi of input.indis) {
            if (indi?.id) unrated.add(indi.id);
          }
        }
        return /* @__PURE__ */ new Map();
      }
    }
    const graph = toModelGraph(input);
    const allPersonIds = /* @__PURE__ */ new Set();
    const knownFamilyIds = /* @__PURE__ */ new Set();
    if (!isModelGraph(input)) {
      for (const indi of input.indis) {
        if (indi?.id) allPersonIds.add(indi.id);
      }
      for (const fam of input.fams) {
        if (fam?.id && graph.hasFamily(fam.id)) knownFamilyIds.add(fam.id);
      }
    } else {
      const queue = [];
      let anyRated = false;
      if (graph.hasPerson(startIndiId)) {
        allPersonIds.add(startIndiId);
        queue.push(startIndiId);
        anyRated = isRated(graph.getPerson(startIndiId));
      }
      const visitPerson = (p) => {
        if (p && !allPersonIds.has(p) && graph.hasPerson(p)) {
          allPersonIds.add(p);
          queue.push(p);
          anyRated ||= isRated(graph.getPerson(p));
        }
      };
      const visitFamily = (familyId) => {
        if (!familyId || knownFamilyIds.has(familyId) || !graph.hasFamily(familyId)) {
          return;
        }
        knownFamilyIds.add(familyId);
        const [h, w] = graph.getFamilyPartners(familyId);
        visitPerson(h);
        visitPerson(w);
        for (const child of graph.getFamilyChildren(familyId)) {
          visitPerson(child);
        }
      };
      while (queue.length > 0) {
        const pid = queue.pop();
        visitFamily(graph.getPersonParentFamily(pid));
        for (const sf of graph.getPersonSpouseFamilies(pid)) {
          visitFamily(sf);
        }
      }
      if (!anyRated) {
        if (unrated) {
          for (const pid of allPersonIds) unrated.add(pid);
        }
        return /* @__PURE__ */ new Map();
      }
    }
    const personIds = [...allPersonIds];
    const personIndex = /* @__PURE__ */ new Map();
    for (let n = 0; n < personIds.length; n++) {
      personIndex.set(personIds[n], n);
    }
    const familyNumbers = /* @__PURE__ */ new Map();
    const linkPerson = [];
    const linkFamily = [];
    const linkWeight = [];
    const personLinks = Array.from(
      { length: personIds.length },
      () => []
    );
    const familyLinks = [];
    const addLink = (person, familyId, weight) => {
      let family = familyNumbers.get(familyId);
      if (family === void 0) {
        family = familyLinks.length;
        familyNumbers.set(familyId, family);
        familyLinks.push([]);
      }
      const idx = linkPerson.length;
      personLinks[person].push(idx);
      familyLinks[family].push(idx);
      linkPerson.push(person);
      linkFamily.push(family);
      linkWeight.push(weight);
    };
    const parentWeight = (pid) => {
      const person = graph.getPerson(pid);
      return toLevel(person?.parentLinkConfidence) ?? toLevel(person?.confidence) ?? UNLIMITED;
    };
    let startPerson = -1;
    for (let n = 0; n < personIds.length; n++) {
      const pid = personIds[n];
      if (pid === startIndiId) startPerson = n;
      const famc = graph.getPersonParentFamily(pid);
      if (famc && graph.hasFamily(famc)) {
        knownFamilyIds.add(famc);
        addLink(n, famc, parentWeight(pid));
      }
      for (const famsId of graph.getPersonSpouseFamilies(pid)) {
        if (graph.hasFamily(famsId)) {
          knownFamilyIds.add(famsId);
          addLink(n, famsId, UNLIMITED);
        }
      }
    }
    for (const fid of knownFamilyIds) {
      for (const partnerId of graph.getFamilyPartners(fid)) {
        if (!partnerId) continue;
        const pIdx = personIndex.get(partnerId);
        if (pIdx !== void 0 && !graph.getPersonSpouseFamilies(partnerId).includes(fid)) {
          addLink(pIdx, fid, UNLIMITED);
        }
      }
      const seenChildren = /* @__PURE__ */ new Set();
      for (const childId of graph.getFamilyChildren(fid)) {
        if (seenChildren.has(childId)) continue;
        seenChildren.add(childId);
        const cIdx = personIndex.get(childId);
        if (cIdx !== void 0 && graph.getPersonParentFamily(childId) !== fid) {
          addLink(cIdx, fid, parentWeight(childId));
        }
      }
    }
    const bestPerson = new Int8Array(personIds.length).fill(-1);
    const bestFamily = new Int8Array(familyLinks.length).fill(-1);
    const buckets = [[], [], [], [], []];
    if (startPerson !== -1) {
      bestPerson[startPerson] = UNLIMITED;
      buckets[UNLIMITED].push(startPerson);
    }
    for (let level = UNLIMITED; level >= 0; level--) {
      const bucket = buckets[level];
      while (bucket.length > 0) {
        const node = bucket.pop();
        if (node >= 0) {
          if (bestPerson[node] !== level) continue;
          for (const link of personLinks[node]) {
            const family = linkFamily[link];
            const val = Math.min(level, linkWeight[link]);
            if (val > bestFamily[family]) {
              bestFamily[family] = val;
              buckets[val].push(-family - 1);
            }
          }
        } else {
          const family = -node - 1;
          if (bestFamily[family] !== level) continue;
          for (const link of familyLinks[family]) {
            const person = linkPerson[link];
            const val = Math.min(level, linkWeight[link]);
            if (val > bestPerson[person]) {
              bestPerson[person] = val;
              buckets[val].push(person);
            }
          }
        }
      }
    }
    const result = /* @__PURE__ */ new Map();
    for (let n = 0; n < personIds.length; n++) {
      const pid = personIds[n];
      const own = toLevel(graph.getPerson(pid)?.confidence) ?? UNLIMITED;
      const pathVal = bestPerson[n];
      const effective = pathVal !== -1 ? Math.min(own, pathVal) : own;
      if (effective < UNLIMITED) {
        result.set(pid, effective);
      }
    }
    return result;
  }

  // src/presets/simple.ts
  var SIMPLE_BOX_THEME = {
    colorTarget: "background",
    boxFill: "#ffffff",
    boxStroke: "#000000",
    boxStrokeWidth: 1,
    underlayFill: "#ffffff",
    textColor: "#000000",
    cornerRadius: 0,
    minWidth: 50,
    minHeight: 27,
    padding: { top: 6, right: 4, bottom: 7, left: 4 },
    symbolColumnWidth: 14,
    badgeGap: 12,
    imageWidth: 0,
    imageMinHeight: 0,
    roles: {
      name: {
        fontSize: 12,
        fontWeight: "bold",
        lineHeight: 14,
        align: "center"
      },
      details: {
        fontSize: 12,
        lineHeight: 14,
        align: "center"
      }
    }
  };
  function simpleContent(ctx) {
    const { person } = ctx;
    const name = [person?.firstName, person?.lastName].filter(Boolean).join(" ").trim();
    const birthYear = person?.birth?.date?.year;
    const deathYear = person?.death?.date?.year;
    const hasBirth = typeof birthYear === "number" && Number.isFinite(birthYear);
    const hasDeath = typeof deathYear === "number" && Number.isFinite(deathYear);
    const years = hasBirth || hasDeath ? `${hasBirth ? birthYear : ""} \u2013 ${hasDeath ? deathYear : ""}` : "";
    const lines = [{ role: "name", text: name }];
    if (years) {
      lines.push({ role: "details", text: years });
    }
    return { lines };
  }
  function createSimpleNodePlugin(options) {
    const graph = toModelGraph(options.model);
    const userContent = options.content ?? simpleContent;
    const namespace = options.namespace ?? "simple";
    const personBox = createTextBox({
      namespace,
      defaultTheme: SIMPLE_BOX_THEME,
      content: (boxCtx) => userContent({
        ...boxCtx,
        person: graph.getPerson(boxCtx.personId)
      })
    });
    return createCoupleAssembler({
      personBox
    });
  }

  // src/presets/detailed.ts
  var OCCUPATION_SYMBOL = "\u26CF";
  var TITLE_SYMBOL = "\u2655";
  var SEX_SYMBOLS = {
    F: "\u2640",
    M: "\u2642"
  };
  var DETAILED_PERSON_BOX_THEME = {
    colorTarget: "background",
    boxFill: "#ffffff",
    boxStroke: "#000000",
    boxStrokeWidth: 2,
    underlayFill: "#ffffff",
    textColor: "#000000",
    cornerRadius: 5,
    minWidth: 64,
    minHeight: 44,
    padding: { top: 6, right: 4, bottom: 6, left: 4 },
    symbolColumnWidth: 14,
    badgeGap: 12,
    imageWidth: 70,
    imageMinHeight: 90,
    roles: {
      name: {
        fontSize: 12,
        fontWeight: "bold",
        lineHeight: 16,
        align: "center"
      },
      details: {
        fontSize: 10,
        lineHeight: 14,
        align: "start"
      },
      id: {
        fontSize: 10,
        fontStyle: "italic",
        lineHeight: 14,
        align: "start"
      }
    }
  };
  var DETAILED_FAMILY_BOX_THEME = {
    ...DETAILED_PERSON_BOX_THEME,
    minWidth: 0,
    minHeight: 0,
    padding: { top: 5, right: 4, bottom: 5, left: 4 },
    imageWidth: 0,
    imageMinHeight: 0
  };
  function uncertainSuffix(confidence) {
    return typeof confidence === "number" && Math.floor(confidence) <= 1 ? " ?" : "";
  }
  function resolveHidePredicate(person, recordFlag, optionPredicate) {
    if (recordFlag) return true;
    if (typeof optionPredicate === "function") {
      return person ? optionPredicate(person) : false;
    }
    return Boolean(optionPredicate);
  }
  function detailedPersonContent(ctx, options) {
    const { person, personId } = ctx;
    const locale = options?.locale;
    const firstName = person?.firstName ?? "";
    const lastName = person?.lastName ?? "";
    const maidenName = person?.maidenName ?? "";
    const surnameLine = lastName && maidenName && lastName !== maidenName ? `${lastName} (${maidenName})` : lastName || maidenName;
    const symbolLines = [];
    const rawBirthDate = person?.birth ? formatDateOrRange(person.birth, locale) : "";
    const birthDate = rawBirthDate ? rawBirthDate + uncertainSuffix(person?.birth?.confidence) : "";
    const birthPlace = person?.birth?.place ?? "";
    if (birthDate) {
      symbolLines.push({ role: "details", symbol: "", text: birthDate });
    }
    if (birthPlace) {
      symbolLines.push({ role: "details", symbol: "", text: birthPlace });
    }
    if ((birthDate || birthPlace) && symbolLines[0]) {
      symbolLines[0].symbol = "*";
    }
    const deathStartIdx = symbolLines.length;
    const rawDeathDate = person?.death ? formatDateOrRange(person.death, locale) : "";
    const deathDate = rawDeathDate ? rawDeathDate + uncertainSuffix(person?.death?.confidence) : "";
    const deathPlace = person?.death?.place ?? "";
    if (deathDate) {
      symbolLines.push({ role: "details", symbol: "", text: deathDate });
    }
    if (deathPlace) {
      symbolLines.push({ role: "details", symbol: "", text: deathPlace });
    }
    if (deathDate || deathPlace) {
      const firstDeath = symbolLines[deathStartIdx];
      if (firstDeath) firstDeath.symbol = "+";
    } else if (person?.death?.confirmed) {
      symbolLines.push({ role: "details", symbol: "+", text: "" });
    }
    if (options?.showOccupations && person?.occupations) {
      for (const occupation of person.occupations) {
        if (occupation) {
          symbolLines.push({
            role: "details",
            symbol: OCCUPATION_SYMBOL,
            text: occupation
          });
        }
      }
    }
    if (options?.showTitles && person?.titles) {
      for (const title of person.titles) {
        if (title) {
          symbolLines.push({
            role: "details",
            symbol: TITLE_SYMBOL,
            text: title
          });
        }
      }
    }
    const badges = [];
    const hideId = resolveHidePredicate(person, person?.hideId, options?.hideId);
    const hideSex = resolveHidePredicate(
      person,
      person?.hideSex,
      options?.hideSex
    );
    if (!hideId && personId) {
      badges.push({ role: "id", position: "left", text: personId });
    }
    if (!hideSex && person?.sex) {
      const sym = Object.hasOwn(SEX_SYMBOLS, person.sex) ? SEX_SYMBOLS[person.sex] : void 0;
      if (sym) {
        badges.push({ role: "details", position: "right", text: sym });
      }
    }
    const imageUrl = person?.images?.[0]?.url;
    return {
      lines: [
        { role: "name", text: firstName },
        { role: "name", text: surnameLine }
      ],
      symbolLines,
      badges,
      ...imageUrl !== void 0 ? { imageUrl } : {}
    };
  }
  function detailedFamilyContent(ctx, options) {
    const { family } = ctx;
    const locale = options?.locale;
    const symbolLines = [];
    const rawMarriageDate = family?.marriage ? formatDateOrRange(family.marriage, locale) : "";
    const marriageDate = rawMarriageDate ? rawMarriageDate + uncertainSuffix(family?.marriage?.confidence) : "";
    const marriagePlace = family?.marriage?.place ?? "";
    if (marriageDate) {
      symbolLines.push({ role: "details", symbol: "", text: marriageDate });
    }
    if (marriagePlace) {
      symbolLines.push({ role: "details", symbol: "", text: marriagePlace });
    }
    if ((marriageDate || marriagePlace) && symbolLines[0]) {
      symbolLines[0].symbol = "\u26AD";
    }
    return { symbolLines };
  }
  function createDetailedNodePlugin(options) {
    const graph = toModelGraph(options.model);
    const namespace = options.namespace ?? "detailed";
    const personFn = options.personContent ?? ((ctx) => detailedPersonContent(ctx, {
      locale: options.locale,
      hideId: options.hideId,
      hideSex: options.hideSex,
      showOccupations: options.showOccupations,
      showTitles: options.showTitles
    }));
    const familyFn = options.familyContent ?? ((ctx) => detailedFamilyContent(ctx, { locale: options.locale }));
    const personBox = createTextBox({
      namespace,
      defaultTheme: DETAILED_PERSON_BOX_THEME,
      content: (boxCtx) => personFn({
        ...boxCtx,
        person: graph.getPerson(boxCtx.personId)
      })
    });
    const familyBox = createTextBox({
      namespace,
      defaultTheme: DETAILED_FAMILY_BOX_THEME,
      suppressWhenEmpty: true,
      content: (boxCtx) => familyFn({
        ...boxCtx,
        family: graph.getFamily(boxCtx.familyId)
      })
    });
    return createCoupleAssembler({
      personBox,
      familyBox
    });
  }

  // src/presets/circle.ts
  var SVG_NS5 = "http://www.w3.org/2000/svg";
  var DEFAULT_CIRCLE_THEME = {
    colorTarget: "background",
    singleDiameter: 80,
    coupleDiameter: 120,
    circleFill: "#ffffff",
    circleStroke: "#004400",
    circleStrokeWidth: 5,
    circleTextColor: "#000000",
    circleFontSize: 12
  };
  function defaultCircleLabel(person) {
    const first = person?.firstName?.trim() ?? "";
    return first ? first.split(/\s+/)[0] ?? "" : "";
  }
  function mergeCircleTheme(raw) {
    const merged = {
      ...DEFAULT_CORE_THEME,
      ...DEFAULT_CIRCLE_THEME
    };
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      for (const [key, value] of Object.entries(raw)) {
        if (value !== void 0 && key !== "__proto__") {
          merged[key] = value;
        }
      }
    }
    for (const key of [
      "singleDiameter",
      "coupleDiameter",
      "circleFontSize"
    ]) {
      if (!Number.isFinite(merged[key]) || merged[key] <= 0) {
        merged[key] = DEFAULT_CIRCLE_THEME[key];
      }
    }
    if (!Number.isFinite(merged.circleStrokeWidth) || merged.circleStrokeWidth < 0) {
      merged.circleStrokeWidth = DEFAULT_CIRCLE_THEME.circleStrokeWidth;
    }
    return merged;
  }
  function createCircleNodePlugin(options) {
    const graph = toModelGraph(options.model);
    const labelFn = options.label ?? defaultCircleLabel;
    const namespace = options.namespace ?? "circle";
    return {
      defaultTheme: DEFAULT_CIRCLE_THEME,
      getCss(scopeSelector, rawTheme, schemes) {
        const t = mergeCircleTheme(rawTheme);
        const ns = `.${namespace}`;
        const rules = [
          `${scopeSelector} ${ns} text { font-family: ${t.fontFamily}; font-size: ${t.circleFontSize}px; fill: ${t.circleTextColor}; }`,
          `${scopeSelector} ${ns} .underlay { fill: #ffffff; stroke: none; }`,
          `${scopeSelector} ${ns} .background { fill: ${t.circleFill}; stroke: none; }`,
          `${scopeSelector} ${ns} .frame { fill: none; stroke: ${t.circleStroke}; stroke-width: ${t.circleStrokeWidth}px; pointer-events: none; }`
        ];
        rules.push(
          ...paletteCss({
            prefix: `${scopeSelector} ${ns}`,
            schemes,
            colorTarget: t.colorTarget
          })
        );
        return rules.join("\n");
      },
      sizeNodes(nodes, ctx) {
        const t = mergeCircleTheme(ctx.theme);
        const map = /* @__PURE__ */ new Map();
        for (const input of nodes) {
          const hasIndi = input.indiId !== void 0;
          const hasSpouse = input.spouseId !== void 0;
          const personCount = (hasIndi ? 1 : 0) + (hasSpouse ? 1 : 0);
          const diameter = personCount >= 2 ? t.coupleDiameter : t.singleDiameter;
          const radius = diameter / 2;
          const outerHalf = radius + t.circleStrokeWidth / 2;
          const absSpan = screenSizeToAbstract(
            outerHalf * 2,
            outerHalf * 2,
            ctx.direction
          );
          const halfAlong = absSpan.along / 2;
          const halfAcross = absSpan.across / 2;
          const regions = [];
          const isHoriz = isHorizontalDirection(ctx.direction);
          if (personCount >= 2 && input.indiId && input.spouseId) {
            if (isHoriz) {
              regions.push({
                kind: "person",
                id: input.indiId,
                x: -radius,
                y: -radius,
                width: radius,
                height: diameter
              });
              regions.push({
                kind: "person",
                id: input.spouseId,
                x: 0,
                y: -radius,
                width: radius,
                height: diameter
              });
            } else {
              const sign = ctx.direction === "up" ? -1 : 1;
              regions.push({
                kind: "person",
                id: input.indiId,
                x: -radius,
                y: sign === 1 ? -radius : 0,
                width: diameter,
                height: radius
              });
              regions.push({
                kind: "person",
                id: input.spouseId,
                x: -radius,
                y: sign === 1 ? 0 : -radius,
                width: diameter,
                height: radius
              });
            }
          } else {
            const singleId = input.indiId ?? input.spouseId;
            if (singleId) {
              regions.push({
                kind: "person",
                id: singleId,
                x: -radius,
                y: -radius,
                width: diameter,
                height: diameter
              });
            }
          }
          map.set(input.nodeId, {
            extents: {
              alongBefore: halfAlong,
              alongAfter: halfAlong,
              acrossBefore: halfAcross,
              acrossAfter: halfAcross
            },
            anchors: {
              indiParents: { along: 0, across: 0 },
              spouseParents: { along: 0, across: 0 },
              children: { along: 0, across: 0 }
            },
            expanderAnchors: {
              indiParents: {
                along: -halfAlong,
                across: personCount >= 2 ? -radius / 3 : 0
              },
              spouseParents: {
                along: -halfAlong,
                across: personCount >= 2 ? radius / 3 : 0
              },
              children: {
                along: halfAlong,
                across: 0
              }
            },
            regions
          });
        }
        return map;
      },
      drawNode(group, node, ctx) {
        const doc = group.ownerDocument;
        const t = mergeCircleTheme(ctx.theme);
        const hasIndi = node.indiId !== void 0;
        const hasSpouse = node.spouseId !== void 0;
        const personCount = (hasIndi ? 1 : 0) + (hasSpouse ? 1 : 0);
        const diameter = personCount >= 2 ? t.coupleDiameter : t.singleDiameter;
        const radius = diameter / 2;
        const maxLabelWidth = Math.max(20, diameter - 16);
        const wrapper = doc.createElementNS(SVG_NS5, "g");
        wrapper.setAttribute("class", namespace);
        group.appendChild(wrapper);
        const underlay = doc.createElementNS(SVG_NS5, "circle");
        underlay.setAttribute("class", "underlay");
        underlay.setAttribute("cx", "0");
        underlay.setAttribute("cy", "0");
        underlay.setAttribute("r", String(radius));
        wrapper.appendChild(underlay);
        const appendFittedLabel = (parent, personId, yOffset) => {
          const text = labelFn(graph.getPerson(personId), personId);
          if (!text) return;
          const textEl = doc.createElementNS(SVG_NS5, "text");
          textEl.setAttribute("class", "name");
          textEl.setAttribute("text-anchor", "middle");
          textEl.setAttribute("transform", `translate(0, ${yOffset})`);
          const approxW = text.length * t.circleFontSize * 0.62;
          if (approxW > maxLabelWidth) {
            textEl.setAttribute("textLength", String(maxLabelWidth));
            textEl.setAttribute("lengthAdjust", "spacingAndGlyphs");
          }
          textEl.textContent = text;
          parent.appendChild(textEl);
        };
        const frameElement = (tag, attributes) => {
          const frame2 = doc.createElementNS(SVG_NS5, tag);
          frame2.setAttribute("class", "frame");
          for (const [name, value] of Object.entries(attributes)) {
            frame2.setAttribute(name, String(value));
          }
          return frame2;
        };
        if (personCount >= 2 && node.indiId && node.spouseId) {
          const topG = doc.createElementNS(SVG_NS5, "g");
          const topPath = doc.createElementNS(SVG_NS5, "path");
          topPath.setAttribute("class", "background");
          topPath.setAttribute(
            "d",
            `M ${-radius} 0 A ${radius} ${radius} 0 0 1 ${radius} 0 Z`
          );
          topG.appendChild(topPath);
          appendFittedLabel(topG, node.indiId, -4);
          wrapper.appendChild(topG);
          ctx.helpers.markPerson(topG, node.indiId);
          const botG = doc.createElementNS(SVG_NS5, "g");
          const botPath = doc.createElementNS(SVG_NS5, "path");
          botPath.setAttribute("class", "background");
          botPath.setAttribute(
            "d",
            `M ${-radius} 0 A ${radius} ${radius} 0 0 0 ${radius} 0 Z`
          );
          botG.appendChild(botPath);
          appendFittedLabel(botG, node.spouseId, 14);
          wrapper.appendChild(botG);
          ctx.helpers.markPerson(botG, node.spouseId);
          if (t.colorTarget === "frame") {
            topG.appendChild(
              frameElement("path", {
                d: `M ${-radius} 0 A ${radius} ${radius} 0 0 1 ${radius} 0`
              })
            );
            botG.appendChild(
              frameElement("path", {
                d: `M ${-radius} 0 A ${radius} ${radius} 0 0 0 ${radius} 0`
              })
            );
          } else {
            wrapper.appendChild(
              frameElement("circle", { cx: 0, cy: 0, r: radius })
            );
          }
        } else {
          const singleId = node.indiId ?? node.spouseId;
          const pGroup = doc.createElementNS(SVG_NS5, "g");
          const bg = doc.createElementNS(SVG_NS5, "circle");
          bg.setAttribute("class", "background");
          bg.setAttribute("cx", "0");
          bg.setAttribute("cy", "0");
          bg.setAttribute("r", String(radius));
          pGroup.appendChild(bg);
          if (singleId) {
            appendFittedLabel(pGroup, singleId, 4);
            ctx.helpers.markPerson(pGroup, singleId);
          }
          pGroup.appendChild(frameElement("circle", { cx: 0, cy: 0, r: radius }));
          wrapper.appendChild(pGroup);
        }
      }
    };
  }

  // src/presets/fancy.ts
  var SVG_NS6 = "http://www.w3.org/2000/svg";
  var FANCY_COLORS = {
    skyColor: "#ccffff",
    grassColor: "#449944",
    leafSolidColor: "#449933",
    leafGlowColor: "#88ff88",
    woodColor: "#663322"
  };
  var FANCY_LAYOUT_THEME = { generationSpacing: 100 };
  var DEFAULT_FANCY_THEME = {
    ...DEFAULT_CIRCLE_THEME,
    ...FANCY_LAYOUT_THEME,
    ...FANCY_COLORS
  };
  function computeLeafRadius(node, minGeneration2) {
    return 280 - 180 / Math.sqrt(1 + Math.max(0, node.generation - minGeneration2));
  }
  function organicBranchPath(x1, y1, x2, y2) {
    const yMid = y2 + 110;
    if (x2 > x1 + 100) {
      return `M ${x1 + 10} ${y1} C ${x1 + 10} ${yMid + 25} ${x1 + 45} ${yMid + 10} ${(x1 + x2) / 2} ${yMid + 5} C ${x2 - 45} ${yMid} ${x2 + 2} ${yMid - 25} ${x2 + 2} ${y2} L ${x2 - 2} ${y2} C ${x2 - 2} ${yMid - 25} ${x2 - 45} ${yMid - 10} ${(x1 + x2) / 2} ${yMid - 5} C ${x1 + 45} ${yMid} ${x1 - 10} ${yMid + 25} ${x1 - 10} ${y1} Z`;
    }
    if (x2 < x1 - 100) {
      return `M ${x1 - 10} ${y1} C ${x1 - 10} ${yMid + 25} ${x1 - 45} ${yMid + 10} ${(x1 + x2) / 2} ${yMid + 5} C ${x2 + 45} ${yMid} ${x2 - 2} ${yMid - 25} ${x2 - 2} ${y2} L ${x2 + 2} ${y2} C ${x2 + 2} ${yMid - 25} ${x2 + 45} ${yMid - 10} ${(x1 + x2) / 2} ${yMid - 5} C ${x1 - 45} ${yMid} ${x1 + 10} ${yMid + 25} ${x1 + 10} ${y1} Z`;
    }
    return `M ${x1 + 10} ${y1} C ${x1 + 10} ${yMid + 25} ${x2 + 2} ${yMid - 25} ${x2 + 2} ${y2} L ${x2 - 2} ${y2} C ${x2 - 2} ${yMid - 25} ${x1 - 10} ${yMid + 25} ${x1 - 10} ${y1} Z`;
  }
  function createFancySkyGrassLayer() {
    return {
      id: "fancy-sky-grass",
      slot: "back",
      defaultTheme: {
        skyColor: FANCY_COLORS.skyColor,
        grassColor: FANCY_COLORS.grassColor
      },
      render(ctx) {
        const { group, layout, theme } = ctx;
        const doc = group.ownerDocument;
        while (group.firstChild) {
          group.removeChild(group.firstChild);
        }
        const raw = theme;
        const skyColor = raw.skyColor ?? FANCY_COLORS.skyColor;
        const grassColor = raw.grassColor ?? FANCY_COLORS.grassColor;
        const [width, height] = layout.size;
        const [originX, originY] = layout.origin;
        if (width <= 0 || height <= 0) return;
        const skyHeight = Math.max(0, Math.min(height, originY));
        const grassHeight = Math.max(0, height - skyHeight);
        if (skyHeight > 0) {
          const sky = doc.createElementNS(SVG_NS6, "rect");
          sky.setAttribute("class", "fancy-sky");
          sky.setAttribute("x", String(-originX));
          sky.setAttribute("y", String(-originY));
          sky.setAttribute("width", String(width));
          sky.setAttribute("height", String(skyHeight));
          sky.setAttribute("fill", skyColor);
          group.appendChild(sky);
        }
        if (grassHeight > 0) {
          const grass = doc.createElementNS(SVG_NS6, "rect");
          grass.setAttribute("class", "fancy-grass");
          grass.setAttribute("x", String(-originX));
          grass.setAttribute("y", String(-originY + skyHeight));
          grass.setAttribute("width", String(width));
          grass.setAttribute("height", String(grassHeight));
          grass.setAttribute("fill", grassColor);
          group.appendChild(grass);
        }
      }
    };
  }
  function minGeneration(nodes) {
    let min = Infinity;
    for (const n of nodes) {
      if (n.generation < min) min = n.generation;
    }
    return min;
  }
  function createFancyLeavesLayer() {
    return {
      id: "fancy-leaves",
      slot: "back",
      defaultTheme: {
        leafSolidColor: FANCY_COLORS.leafSolidColor,
        leafGlowColor: FANCY_COLORS.leafGlowColor
      },
      getBounds({ nodes }) {
        const leafNodes = nodes.filter((n) => !n.isRoot);
        if (leafNodes.length === 0) return null;
        const minGen = minGeneration(leafNodes);
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (const n of leafNodes) {
          const r = computeLeafRadius(n, minGen);
          if (n.x - r < minX) minX = n.x - r;
          if (n.y - r < minY) minY = n.y - r;
          if (n.x + r > maxX) maxX = n.x + r;
          if (n.y + r > maxY) maxY = n.y + r;
        }
        return {
          x: minX,
          y: minY,
          width: maxX - minX,
          height: maxY - minY
        };
      },
      render(ctx) {
        const { group, svgDefs, instanceId, layout, theme } = ctx;
        const doc = group.ownerDocument;
        while (group.firstChild) {
          group.removeChild(group.firstChild);
        }
        const leafNodes = layout.nodes.filter((n) => !n.isRoot);
        if (leafNodes.length === 0) return;
        const gradId = `topola-fancy-grad-${instanceId}`;
        const raw = theme;
        const glowColor = raw.leafGlowColor ?? FANCY_COLORS.leafGlowColor;
        const solidColor = raw.leafSolidColor ?? FANCY_COLORS.leafSolidColor;
        let gradEl = svgDefs.querySelector(`#${gradId}`);
        if (!gradEl) {
          gradEl = doc.createElementNS(SVG_NS6, "radialGradient");
          gradEl.setAttribute("id", gradId);
          const stops = [
            ["0%", "1"],
            ["80%", "0.5"],
            ["100%", "0"]
          ];
          for (const [offset, opacity] of stops) {
            const stop = doc.createElementNS(SVG_NS6, "stop");
            stop.setAttribute("offset", offset);
            stop.setAttribute("stop-color", glowColor);
            stop.setAttribute("stop-opacity", opacity);
            gradEl.appendChild(stop);
          }
          svgDefs.appendChild(gradEl);
        }
        for (const stop of Array.from(gradEl.children)) {
          if (stop.getAttribute("stop-color") !== glowColor) {
            stop.setAttribute("stop-color", glowColor);
          }
        }
        const minGen = minGeneration(leafNodes);
        for (const n of leafNodes) {
          const r = computeLeafRadius(n, minGen);
          const c = doc.createElementNS(SVG_NS6, "circle");
          c.setAttribute("class", "fancy-leaf-solid");
          c.setAttribute("cx", String(n.x));
          c.setAttribute("cy", String(n.y));
          c.setAttribute("r", String(r));
          c.setAttribute("fill", solidColor);
          group.appendChild(c);
        }
        for (const n of leafNodes) {
          const r = computeLeafRadius(n, minGen);
          const c = doc.createElementNS(SVG_NS6, "circle");
          c.setAttribute("class", "fancy-leaf-glow");
          c.setAttribute("cx", String(n.x));
          c.setAttribute("cy", String(n.y));
          c.setAttribute("r", String(r));
          c.setAttribute("fill", `url(#${gradId})`);
          group.appendChild(c);
        }
      },
      dispose({ svgDefs, instanceId }) {
        svgDefs.querySelector(`#topola-fancy-grad-${instanceId}`)?.remove();
      }
    };
  }
  function createFancyTrunkLayer() {
    return {
      id: "fancy-trunk",
      slot: "back",
      defaultTheme: {
        woodColor: FANCY_COLORS.woodColor
      },
      getBounds({ nodes }) {
        const roots = nodes.filter((n) => n.isRoot);
        if (roots.length === 0) return null;
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (const r of roots) {
          if (r.x - 40 < minX) minX = r.x - 40;
          if (r.y + 20 < minY) minY = r.y + 20;
          if (r.x + 40 > maxX) maxX = r.x + 40;
          if (r.y + 90 > maxY) maxY = r.y + 90;
        }
        return {
          x: minX,
          y: minY,
          width: maxX - minX,
          height: maxY - minY
        };
      },
      getCss(scopeSelector, theme) {
        const wood = theme.woodColor ?? FANCY_COLORS.woodColor;
        return `${scopeSelector} .trunk { fill: ${wood}; stroke: ${wood}; }`;
      },
      render(ctx) {
        const { group, layout } = ctx;
        const doc = group.ownerDocument;
        while (group.firstChild) {
          group.removeChild(group.firstChild);
        }
        for (const r of layout.nodes.filter((n) => n.isRoot)) {
          const tg = doc.createElementNS(SVG_NS6, "g");
          tg.setAttribute("class", "trunk");
          tg.setAttribute("transform", `translate(${r.x}, ${r.y})`);
          const path = doc.createElementNS(SVG_NS6, "path");
          path.setAttribute(
            "d",
            "M 10 20 L 10 40 C 10 60 10 90 40 90 L -40 90 C -10 90 -10 60 -10 40 L -10 20 Z"
          );
          tg.appendChild(path);
          group.appendChild(tg);
        }
      }
    };
  }
  function createFancyBranchLayer() {
    return {
      id: "fancy-branches",
      slot: "links",
      defaultTheme: {
        woodColor: FANCY_COLORS.woodColor,
        ...FANCY_LAYOUT_THEME
      },
      getCss(scopeSelector, theme) {
        const wood = theme.woodColor ?? FANCY_COLORS.woodColor;
        return `${scopeSelector} .branch { fill: ${wood}; stroke: ${wood}; }`;
      },
      render(ctx) {
        const { group, layout } = ctx;
        const doc = group.ownerDocument;
        while (group.firstChild) {
          group.removeChild(group.firstChild);
        }
        const nodeMap = /* @__PURE__ */ new Map();
        for (const n of layout.nodes) {
          nodeMap.set(n.id, n);
        }
        for (const link of layout.links) {
          const fromNode = nodeMap.get(link.fromNodeId);
          const toNode = nodeMap.get(link.toNodeId);
          if (!fromNode || !toNode) continue;
          const sx = fromNode.x + fromNode.anchors[link.fromSlot].x;
          const sy = fromNode.y + fromNode.anchors[link.fromSlot].y;
          const dx = toNode.x + toNode.anchors[link.toSlot].x;
          const dy = toNode.y + toNode.anchors[link.toSlot].y;
          const path = doc.createElementNS(SVG_NS6, "path");
          if (link.kind === "additionalMarriage") {
            path.setAttribute("class", "branch additional-marriage");
            path.setAttribute(
              "d",
              `M ${sx} ${sy + 2} L ${dx} ${dy + 10} L ${dx} ${dy - 10} L ${sx} ${sy - 2} Z`
            );
          } else {
            path.setAttribute("class", "branch");
            path.setAttribute("d", organicBranchPath(sx, sy, dx, dy));
          }
          group.appendChild(path);
        }
      }
    };
  }
  function createFancyConfig(options) {
    const graph = toModelGraph(options.model);
    const nodePlugin = options.nodePlugin ?? createCircleNodePlugin({ model: graph });
    return {
      graph,
      chart: "hourglass",
      direction: "up",
      maxAncestorGenerations: 0,
      maxDescendantGenerations: options.maxDescendantGenerations,
      animate: options.animate ?? false,
      expanders: options.expanders,
      updateSvgSize: options.updateSvgSize,
      nodePlugin,
      layers: [
        createFancySkyGrassLayer(),
        createFancyLeavesLayer(),
        createFancyTrunkLayer(),
        createFancyBranchLayer()
      ],
      schemes: options.schemes,
      theme: { ...options.theme ?? {} },
      overrideCss: options.overrideCss,
      textMeasurer: options.textMeasurer,
      keyboard: options.keyboard,
      expanderLabel: options.expanderLabel,
      onPersonClick: options.onPersonClick,
      onFamilyClick: options.onFamilyClick,
      onExpanderClick: options.onExpanderClick,
      onLayout: options.onLayout
    };
  }

  // src/presets/schemes.ts
  var GENERATION_COLOR_COUNT = 12;
  function generationColorIndex(generation) {
    const whole = Number.isFinite(generation) ? Math.floor(generation) : 0;
    return (whole % GENERATION_COLOR_COUNT + GENERATION_COLOR_COUNT) % GENERATION_COLOR_COUNT;
  }
  function mergePalette(defaults2, overrides) {
    const merged = { ...defaults2 };
    if (overrides && typeof overrides === "object") {
      for (const [key, color2] of Object.entries(overrides)) {
        if (color2 && key !== "__proto__") merged[key] = color2;
      }
    }
    return merged;
  }
  var DEFAULT_SEX_PALETTE = {
    male: { fill: "#dbffff", accent: "#1565c0" },
    female: { fill: "#ffdbed", accent: "#ad1457" },
    unknown: { fill: "#eeeeee", accent: "#666666" },
    "sex-family": { fill: "#eeeeee", accent: "#000000" }
  };
  var DEFAULT_GENERATION_PALETTE = {
    "gen-0": { fill: "#ffffdd", accent: "#8d6e00" },
    "gen-1": { fill: "#edffdb", accent: "#4e8a10" },
    "gen-2": { fill: "#dbffdb", accent: "#1b7e26" },
    "gen-3": { fill: "#dbffed", accent: "#0d7a5f" },
    "gen-4": { fill: "#dbffff", accent: "#00768f" },
    "gen-5": { fill: "#dbedff", accent: "#155fa0" },
    "gen-6": { fill: "#dbdbff", accent: "#3949ab" },
    "gen-7": { fill: "#eddbff", accent: "#6a1b9a" },
    "gen-8": { fill: "#ffdbff", accent: "#9c1484" },
    "gen-9": { fill: "#ffdbed", accent: "#b0145a" },
    "gen-10": { fill: "#ffdbdb", accent: "#b71c1c" },
    "gen-11": { fill: "#ffeddb", accent: "#bf5600" }
  };
  function isSexSchemeOptions(value) {
    return Boolean(value) && typeof value === "object" && "model" in value && !("indis" in value) && typeof value.hasPerson !== "function";
  }
  function sexScheme(modelOrOptions, paletteOverrides) {
    const isOpts = isSexSchemeOptions(modelOrOptions);
    const rawModel = isOpts ? modelOrOptions.model : modelOrOptions;
    const overrides = isOpts ? modelOrOptions.palette : paletteOverrides;
    const graph = toModelGraph(rawModel);
    const mergedPalette = mergePalette(DEFAULT_SEX_PALETTE, overrides);
    return {
      id: "sex",
      palette: mergedPalette,
      classifyPerson({ personId }) {
        const sex = graph.getPerson(personId)?.sex;
        if (sex === "M") return "male";
        if (sex === "F") return "female";
        return "unknown";
      },
      classifyFamily() {
        return "sex-family";
      }
    };
  }
  function generationScheme(paletteOverrides) {
    const mergedPalette = mergePalette(
      DEFAULT_GENERATION_PALETTE,
      paletteOverrides
    );
    return {
      id: "generation",
      palette: mergedPalette,
      classifyPerson({ generation }) {
        return `gen-${generationColorIndex(generation)}`;
      },
      classifyFamily({ generation }) {
        return `gen-${generationColorIndex(generation)}`;
      }
    };
  }
  function formatQuayToken(value) {
    if (value == null || Number.isNaN(value)) {
      return void 0;
    }
    const level = Math.max(0, Math.floor(value));
    return level <= 3 ? `quay-${level}` : void 0;
  }
  function quayScheme(model) {
    const graph = toModelGraph(model);
    let cachedStartIndi = null;
    let cachedConfMap = null;
    const unrated = /* @__PURE__ */ new Set();
    const getConfMap = (startIndi) => {
      if (cachedStartIndi === startIndi && cachedConfMap) {
        return cachedConfMap;
      }
      cachedStartIndi = startIndi;
      cachedConfMap = computeConfidenceMap(graph, startIndi, unrated);
      return cachedConfMap;
    };
    return {
      id: "quay",
      classifyPerson({ personId, viewState }) {
        const conf = getConfMap(viewState.startIndi).get(personId);
        return formatQuayToken(conf);
      },
      classifyFamily({ familyId }) {
        const conf = graph.getFamily(familyId)?.marriage?.confidence;
        return formatQuayToken(conf);
      },
      classifyLink({ link }) {
        if (link.kind !== "parentChild" || !link.childIndiId) {
          return void 0;
        }
        const child = graph.getPerson(link.childIndiId);
        const parentConf = child?.parentLinkConfidence;
        const conf = parentConf != null && !Number.isNaN(parentConf) ? parentConf : child?.confidence;
        return formatQuayToken(conf);
      },
      getCss(scopeSelector) {
        return [
          `${scopeSelector} .quay-2 .frame { stroke-dasharray: 8 4; }`,
          `${scopeSelector} .quay-1 .frame { stroke-dasharray: 3 3; }`,
          `${scopeSelector} .quay-0 .frame { stroke-dasharray: 1 3; }`,
          `${scopeSelector} .quay-1 .background { fill-opacity: 0.6; }`,
          `${scopeSelector} .quay-0 .background { fill-opacity: 0.35; }`,
          `${scopeSelector} .link.quay-2 { stroke-dasharray: 8 4; }`,
          `${scopeSelector} .link.quay-1 { stroke-dasharray: 3 3; }`,
          `${scopeSelector} .link.quay-0 { stroke-dasharray: 2 4; }`
        ].join("\n");
      }
    };
  }

  // src/gedcom/gedcom-parser.ts
  var import_parse_gedcom = __toESM(require_parse_gedcom(), 1);
  function findTag(tree, tag) {
    return tree?.find((entry) => entry.tag === tag);
  }
  function findTags(tree, tag) {
    return tree ? tree.filter((entry) => entry.tag === tag) : [];
  }
  function rawText(entry) {
    if (!entry) return "";
    let text = entry.data ?? "";
    for (const child of entry.tree ?? []) {
      if (child.tag === "CONC") {
        text += child.data ?? "";
      } else if (child.tag === "CONT") {
        text += `
${child.data ?? ""}`;
      }
    }
    return text;
  }
  function valueOf(entry) {
    return rawText(entry).trim();
  }
  function pointerToId(rawPointer) {
    const pointer = (rawPointer ?? "").trim();
    if (pointer.startsWith("@") && pointer.endsWith("@")) {
      return pointer.length > 2 ? pointer.slice(1, -1) : "";
    }
    return pointer;
  }
  function unique(ids) {
    return [...new Set(ids)];
  }
  function parseCount(entry) {
    const value = valueOf(entry);
    return /^\d+$/.test(value) ? Number(value) : void 0;
  }
  function extractName(name) {
    const arr = (name ?? "").split("/");
    const first = arr[0]?.trim();
    if (arr.length === 1) {
      return first ? { firstName: first } : {};
    }
    const last = arr[1]?.trim();
    return {
      ...first ? { firstName: first } : {},
      ...last ? { lastName: last } : {}
    };
  }
  var MONTHS = /* @__PURE__ */ new Map([
    ["jan", 1],
    ["feb", 2],
    ["mar", 3],
    ["apr", 4],
    ["may", 5],
    ["jun", 6],
    ["jul", 7],
    ["aug", 8],
    ["sep", 9],
    ["oct", 10],
    ["nov", 11],
    ["dec", 12]
  ]);
  function hasWrappingParens(text) {
    if (!text.startsWith("(") || !text.endsWith(")")) return false;
    let depth = 0;
    for (let i = 0; i < text.length - 1; i++) {
      const ch = text[i];
      if (ch === "(") {
        depth++;
      } else if (ch === ")") {
        depth--;
        if (depth === 0) return false;
      }
    }
    return depth === 1;
  }
  function parseSingleDateTokens(rawParts) {
    let parts = rawParts.filter(Boolean);
    if (parts.length === 0) {
      return void 0;
    }
    const result = {};
    const joined = parts.join(" ");
    if (hasWrappingParens(joined)) {
      const inner = joined.slice(1, -1).trim();
      if (!inner) return void 0;
      parts = inner.split(/\s+/).filter(Boolean);
    }
    const fullText = parts.join(" ");
    const firstLower = parts[0].toLowerCase();
    if (firstLower === "cal" || firstLower === "abt" || firstLower === "est") {
      result.qualifier = firstLower;
      parts = parts.slice(1);
    }
    if (parts.length > 0 && /^\d{1,4}$/.test(parts[parts.length - 1])) {
      result.year = Number(parts[parts.length - 1]);
      parts = parts.slice(0, parts.length - 1);
    }
    if (parts.length > 0) {
      const lastLower = parts[parts.length - 1].toLowerCase();
      const monthNum = MONTHS.get(lastLower);
      if (monthNum !== void 0) {
        result.month = monthNum;
        parts = parts.slice(0, parts.length - 1);
      }
    }
    if (result.month !== void 0 && parts.length > 0 && /^\d\d?$/.test(parts[0])) {
      const day = Number(parts[0]);
      if (day >= 1 && day <= 31) {
        result.day = day;
        parts = parts.slice(1);
      }
    }
    if (parts.length > 0) {
      return { text: fullText };
    }
    if (result.year === void 0 && result.month === void 0 && result.day === void 0) {
      return { text: fullText };
    }
    return result;
  }
  function hasDatePart(date) {
    return date !== void 0 && (date.year !== void 0 || date.month !== void 0 || date.day !== void 0);
  }
  function parseGedcomDate(gedcomDate) {
    const cleaned = gedcomDate.replace(/@#?[^@]*@/g, "").trim();
    if (!cleaned) return void 0;
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return void 0;
    const fullText = parts.join(" ");
    const firstLower = parts[0].toLowerCase();
    if (/^(?:bet|bet\.|between)$/.test(firstLower)) {
      const andIdx = parts.findIndex((x) => x.toLowerCase() === "and");
      if (andIdx === -1) {
        const fallback = parseSingleDateTokens(parts.slice(1));
        return hasDatePart(fallback) ? { dateRange: { from: fallback } } : { date: { text: fullText } };
      }
      const from = parseSingleDateTokens(parts.slice(1, andIdx));
      const to = parseSingleDateTokens(parts.slice(andIdx + 1));
      if (!hasDatePart(from) && !hasDatePart(to)) {
        return { date: { text: fullText } };
      }
      const dateRange = {};
      if (from) dateRange.from = from;
      if (to) dateRange.to = to;
      return { dateRange };
    }
    if (/^(?:bef|bef\.|before|aft|aft\.|after)$/.test(firstLower)) {
      const date2 = parseSingleDateTokens(parts.slice(1));
      if (!hasDatePart(date2)) return { date: { text: fullText } };
      return firstLower.startsWith("bef") ? { dateRange: { to: date2 } } : { dateRange: { from: date2 } };
    }
    const date = parseSingleDateTokens(parts);
    return date ? { date } : void 0;
  }
  function createNotes(tree, shared) {
    const lines = [];
    for (const noteTag of findTags(tree, "NOTE")) {
      const reference = /^@([^@#][^@]*)@$/.exec((noteTag.data ?? "").trim());
      const note = reference ? shared.notes.get(reference[1]) : noteTag;
      if (!note) continue;
      lines.push(note.data ?? "");
      for (const entry of note.tree ?? []) {
        if (entry.tag === "CONC") {
          lines[lines.length - 1] += entry.data ?? "";
        } else if (entry.tag === "CONT") {
          lines.push(entry.data ?? "");
        }
      }
    }
    return lines.some((line) => line.trim() !== "") ? lines : void 0;
  }
  function bestCitationQuality(entries) {
    let best;
    for (const entry of entries) {
      if (!entry) continue;
      for (const sour of findTags(entry.tree, "SOUR")) {
        const quay = findTag(sour.tree, "QUAY");
        const raw = valueOf(quay);
        const val = /^[0-3]$/.test(raw) ? Number(raw) : NaN;
        if (val >= 0 && val <= 3 && (best === void 0 || val > best)) {
          best = val;
        }
      }
    }
    return best;
  }
  function createEvent(entry, shared) {
    if (!entry) return void 0;
    const typeTag = findTag(entry.tree, "TYPE");
    const dateTag = findTag(entry.tree, "DATE");
    const placeTag = findTag(entry.tree, "PLAC");
    const confidence = bestCitationQuality([entry]);
    const dateText = rawText(dateTag);
    const parsedDate = dateText ? parseGedcomDate(dateText) : void 0;
    const place = valueOf(placeTag) || void 0;
    const type = valueOf(typeTag);
    let result;
    if (parsedDate || place) {
      result = parsedDate ? { ...parsedDate } : {};
      if (place) result.place = place;
      result.confirmed = true;
      if (type) result.type = type;
      const notes = createNotes(entry.tree, shared);
      if (notes) result.notes = notes;
    } else if (valueOf(entry).toLowerCase() === "y") {
      result = { confirmed: true };
    }
    if (result && confidence !== void 0) {
      result.confidence = confidence;
    }
    return result;
  }
  function createIndi(entry, shared, familyIds) {
    const id2 = pointerToId(entry.pointer);
    const fams = unique(
      findTags(entry.tree, "FAMS").map((e) => pointerToId(e.data)).filter((fid) => familyIds.has(fid))
    );
    const indi = { id: id2, fams };
    const nameTags = findTags(entry.tree, "NAME");
    const isMaiden = (nameTag) => {
      const type = findTag(nameTag.tree, "TYPE");
      return valueOf(type).toLowerCase() === "maiden";
    };
    const main = nameTags.find((x) => !isMaiden(x));
    const maiden = nameTags.find(isMaiden);
    if (main) {
      const { firstName, lastName } = extractName(rawText(main));
      if (firstName) indi.firstName = firstName;
      if (lastName) indi.lastName = lastName;
    }
    if (maiden) {
      const { firstName, lastName } = extractName(rawText(maiden));
      if (lastName) indi.maidenName = lastName;
      if (firstName && !indi.firstName) indi.firstName = firstName;
    }
    const numberOfChildren = parseCount(findTag(entry.tree, "NCHI"));
    if (numberOfChildren !== void 0) {
      indi.numberOfChildren = numberOfChildren;
    }
    const numberOfMarriages = parseCount(findTag(entry.tree, "NMR"));
    if (numberOfMarriages !== void 0) {
      indi.numberOfMarriages = numberOfMarriages;
    }
    const sex = valueOf(findTag(entry.tree, "SEX"));
    if (sex) {
      indi.sex = sex;
    }
    for (const famcTag of findTags(entry.tree, "FAMC")) {
      const famcId = pointerToId(famcTag.data);
      if (familyIds.has(famcId)) {
        indi.famc = famcId;
        break;
      }
    }
    const objeTags = findTags(entry.tree, "OBJE");
    if (objeTags.length > 0) {
      const images = [];
      for (const tag of objeTags) {
        const reference = /^@([^@#][^@]*)@$/.exec((tag.data ?? "").trim());
        const realObje = reference ? shared.objects.get(reference[1]) : tag;
        if (!realObje) continue;
        const url = valueOf(findTag(realObje.tree, "FILE"));
        const title = valueOf(findTag(realObje.tree, "TITL"));
        if (!url) continue;
        images.push({ url, ...title ? { title } : {} });
      }
      indi.images = images;
    }
    const birth = createEvent(findTag(entry.tree, "BIRT"), shared);
    if (birth) indi.birth = birth;
    const death = createEvent(findTag(entry.tree, "DEAT"), shared);
    if (death) indi.death = death;
    const confidence = bestCitationQuality([
      entry,
      findTag(entry.tree, "BIRT"),
      findTag(entry.tree, "CHR"),
      findTag(entry.tree, "BAPM")
    ]);
    if (confidence !== void 0) {
      indi.confidence = confidence;
      indi.parentLinkConfidence = confidence;
    }
    const notes = createNotes(entry.tree, shared);
    if (notes) indi.notes = notes;
    const occupations = unique(
      findTags(entry.tree, "OCCU").map((e) => valueOf(e)).filter((v) => Boolean(v))
    );
    if (occupations.length > 0) indi.occupations = occupations;
    const titles = unique(
      findTags(entry.tree, "TITL").map((e) => valueOf(e)).filter((v) => Boolean(v))
    );
    if (titles.length > 0) indi.titles = titles;
    indi.events = findTags(entry.tree, "EVEN").map((even) => createEvent(even, shared)).filter((x) => x !== void 0);
    return indi;
  }
  function createFam(entry, shared, personIds) {
    const id2 = pointerToId(entry.pointer);
    const children2 = unique(
      findTags(entry.tree, "CHIL").map((e) => pointerToId(e.data)).filter((cid) => personIds.has(cid))
    );
    const fam = { id: id2, children: children2 };
    const validHusbs = unique(
      findTags(entry.tree, "HUSB").map((t) => pointerToId(t.data)).filter((pid) => personIds.has(pid))
    );
    const validWifes = unique(
      findTags(entry.tree, "WIFE").map((t) => pointerToId(t.data)).filter((pid) => personIds.has(pid))
    );
    if (validHusbs.length >= 2 && validWifes.length === 0) {
      fam.husb = validHusbs[0];
      fam.wife = validHusbs[1];
    } else if (validWifes.length >= 2 && validHusbs.length === 0) {
      fam.husb = validWifes[0];
      fam.wife = validWifes[1];
    } else {
      if (validHusbs[0]) fam.husb = validHusbs[0];
      const wife = validWifes.find((pid) => pid !== fam.husb);
      if (wife) fam.wife = wife;
    }
    const marriage = createEvent(findTag(entry.tree, "MARR"), shared);
    if (marriage) fam.marriage = marriage;
    return fam;
  }
  function gedcomEntriesToModel(entries) {
    const recordsByTag = (tag) => {
      const records = /* @__PURE__ */ new Map();
      for (const e of entries) {
        const id2 = e.tag === tag ? pointerToId(e.pointer) : "";
        if (id2 && id2 !== "VOID") records.set(id2, e);
      }
      return records;
    };
    const shared = {
      objects: recordsByTag("OBJE"),
      notes: recordsByTag("NOTE")
    };
    const personEntries = recordsByTag("INDI");
    const familyEntries = recordsByTag("FAM");
    const personIds = new Set(personEntries.keys());
    const familyIds = new Set(familyEntries.keys());
    const hasId = (e) => {
      const id2 = pointerToId(e.pointer);
      return id2 !== "" && id2 !== "VOID";
    };
    const indis = entries.filter((e) => e.tag === "INDI" && hasId(e)).map((e) => createIndi(e, shared, familyIds));
    const fams = entries.filter((e) => e.tag === "FAM" && hasId(e)).map((e) => createFam(e, shared, personIds));
    return { indis, fams };
  }
  function gedcomToModel(gedcomText) {
    if (typeof gedcomText !== "string") {
      throw new TypeError(
        "gedcomToModel() takes the text of a GEDCOM file as a string."
      );
    }
    const text = gedcomText.replace(/\r\n?/g, "\n");
    let entries;
    try {
      entries = (0, import_parse_gedcom.parse)(text);
    } catch (cause) {
      throw new Error(
        'Invalid GEDCOM: the text has to start with a level 0 line, such as "0 HEAD".',
        { cause }
      );
    }
    const withoutBom = text.startsWith("\uFEFF") ? text.slice(1) : text;
    const firstLine = withoutBom.split("\n").find((line) => line.trim() !== "");
    if (firstLine !== void 0 && (entries.length === 0 || !/^\s*0 (?:@[^@]+@ )?[A-Za-z_][A-Za-z0-9_]*(?:\s|$)/.test(firstLine))) {
      throw new Error(
        'Invalid GEDCOM: the text has no GEDCOM line, such as "0 HEAD".'
      );
    }
    return gedcomEntriesToModel(entries);
  }
  return __toCommonJS(index_exports);
})();
