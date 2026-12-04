// Installs this repository into a fresh project the way a GitHub install does (a git dependency, so npm runs the
// package's `prepare` script), then imports the package from that project with ESM and CommonJS. Proves that
// `npm install github:se7enxweb/<repo>` gives a usable dist/ before the first npm release.
//
//   node scripts/check-git-install.mjs        (uses the committed HEAD; set TMPDIR to choose the scratch place)
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const dir = mkdtempSync(join(process.env['RUNNER_TEMP'] ?? tmpdir(), 'git-install-'));
writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'git-install-check', private: true, type: 'module' }));
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
execFileSync(npm, ['install', '--no-audit', '--no-fund', `git+file://${root}#${head}`], { cwd: dir, stdio: 'inherit' });
const probe = (code, ext) => {
  const file = join(dir, `probe.${ext}`);
  writeFileSync(file, code);
  return execFileSync(process.execPath, [file], { cwd: dir, encoding: 'utf8' }).trim();
};
const esm = probe(`const m = await import(${JSON.stringify(pkg.name)}); console.log(Object.keys(m).length);`, 'mjs');
const cjs = probe(`console.log(Object.keys(require(${JSON.stringify(pkg.name)})).length);`, 'cjs');
if (!(Number(esm) > 0 && Number(cjs) > 0)) {
  console.error(`FAIL: ${pkg.name} installed from git exports nothing (ESM ${esm}, CommonJS ${cjs})`);
  process.exit(1);
}
console.log(`PASS: ${pkg.name} installed from git (commit ${head.slice(0, 7)}) builds dist/ and imports: ${esm} exports (ESM), ${cjs} (CommonJS)`);
