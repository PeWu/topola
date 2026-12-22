// Exercise the actual npm tarball, not source aliases or workspace links.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, copyFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const cwd = mkdtempSync(resolve('.packed-'));
try {
  const [{ filename }] = JSON.parse(
    execFileSync('npm', ['pack', '--json', '--pack-destination', cwd], {
      encoding: 'utf8',
    }),
  );
  writeFileSync(
    join(cwd, 'package.json'),
    JSON.stringify({ private: true, type: 'module' }),
  );
  // Seed npm with the exact runtime dependency versions used by the build.
  copyFileSync('package-lock.json', join(cwd, 'package-lock.json'));
  const run = (exe, ...args) =>
    execFileSync(exe, args, { cwd, stdio: 'inherit' });
  run(
    'npm',
    'install',
    '--ignore-scripts',
    '--no-audit',
    '--no-fund',
    '--prefer-offline',
    `./${filename}`,
  );
  writeFileSync(
    join(cwd, 'consumer.ts'),
    `
    import {createFixedTextMeasurer} from 'topola';
    import {computeLayout} from 'topola/core';
    import {createModelGraph} from 'topola/model';
    import {createDetailedNodePlugin} from 'topola/presets';
    import {gedcomToModel} from 'topola/gedcom';
    import {createTextBox} from 'topola/toolkit';
    const graph = createModelGraph(gedcomToModel(''));
    computeLayout({startIndi:'I1'}, {chart:'hourglass', graph, maxNodes: 100,
      nodePlugin:createDetailedNodePlugin({model:graph}),textMeasurer:createFixedTextMeasurer()});
  `,
  );
  run(
    process.execPath,
    resolve('node_modules/typescript/bin/tsc'),
    '--ignoreConfig',
    '--strict',
    '--module',
    'NodeNext',
    '--target',
    'ES2022',
    '--noEmit',
    'consumer.ts',
  );
  copyFileSync('tests/packed-consumer.mjs', join(cwd, 'consumer.mjs'));
  run(process.execPath, 'consumer.mjs');
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
