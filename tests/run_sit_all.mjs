import { execFileSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';

const root = path.resolve(import.meta.dirname, '..');
const sitDir = path.join(root, 'tests', 'sit');

const suites = fs
  .readdirSync(sitDir)
  .filter((f) => /^sit\d+.*\.test\.mjs$/.test(f))
  .sort();

console.log(`=== Running Stage E System Integration Suite (${suites.length} files: SIT-01..SIT-08) ===`);
execFileSync(
  process.execPath,
  ['--test', ...suites.map((f) => path.join('tests', 'sit', f))],
  { cwd: root, stdio: 'inherit' }
);
