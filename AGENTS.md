# Topola — Agent Notes

Lightweight, pure-ESM TypeScript/JavaScript genealogy chart rendering library (`d3-selection` and `d3-transition` are the only runtime dependencies; `engines.node >= 20`).

- **Default branch:** `master` (not `main`)
- **Package manager:** `npm` (`package-lock.json`, `npm ci`). Always use `npm`, not `pnpm`.
- **Subpath exports:** `.`, `./core`, `./toolkit`, `./model`, `./presets`, `./gedcom` (compiled to `dist/`).

## Commands

Run after the final edit before opening or pushing a PR (matches `.github/workflows/node.js.yml`):

```bash
npx prettier --check src/   # fix with `npm run prettier` (singleQuote: true)
npm run build               # tsc -b tsconfig.json
npm run test:packed         # verifies packed tarball & consumer imports
npm run typecheck           # tsc -p tsconfig.tests.json
npm run build-demo          # bundles demo/bundle.js via esbuild
npm test                    # vitest run
```

For visual/rendering changes, also run `npm run test:screenshots` (Playwright, also run in `.github/workflows/screenshots.yml`).

## Key Conventions & Gotchas

- **Layer API vs. `core`:** Prefer implementing optional visual overlays via the public `Layer` extension points (`slot: 'back' | 'front'`, `getBounds`, `svgDefs`) rather than expanding `core` types unnecessarily.
- **Exports & DOM-free usage:** Keep `computeLayout()` usable without a DOM, and ensure visual additions serialize cleanly in `toStandaloneSvg()` (explicit styles/attributes, `viewBox` preserved, `getBounds()` updated).
- **Branches & consumers:** `topola` is consumed by `topola-oaks` (Topola Studio), `topola-viewer`, `topola-webtrees`, and `demo/`. Keep public API changes backward-compatible within v4.
- **Releases:** `.github/workflows/publish.yml` is `workflow_dispatch` only. Bump `package.json` version, push `HEAD:master` and tag `vX.Y.Z`, then dispatch `publish.yml` with `-f tag=latest` (or the appropriate dist-tag).
