#!/usr/bin/env node
// Keeps a site's copy of the kit honest and up to date.
//
//   npm run kit:check                      fails when the site edited a kit file
//   npm run kit:update -- <newer kit>      brings the site to that kit and says what changed
//
// `update` hands over to the script of the newer kit (`apply`), so the kit
// being moved to decides how the move is made.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HANDED_OVER, MANIFEST, buildManifest, checkSite, hashFile, readManifest, sitePackage } from './lib/kit-files.mjs';

const here = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [command, ...rest] = process.argv.slice(2);
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
const writeJson = (file, value) => writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);

function fail(message) {
  console.error(message);
  process.exit(1);
}

async function check(siteRoot) {
  const manifest = readManifest(siteRoot);
  if (!manifest) {
    console.log(`no ${MANIFEST} here: this is the kit itself, nothing to check`);
    return;
  }
  const problems = checkSite(siteRoot, manifest);
  if (problems.length > 0) {
    fail(
      `${problems.join('\n')}\n\n${problems.length} kit file${problems.length === 1 ? '' : 's'} changed in this site. ` +
        'Undo the change here and make the fix in cardsearch-kit; it reaches the site with "npm run kit:update".',
    );
  }
  console.log(`kit ${manifest.version}: ${Object.keys(manifest.files).length} files, none edited`);
  await checkPermissions(siteRoot);
}

/**
 * What the site shows with permission and is not open: named every time the site is checked, each file
 * with who allowed it and where that is written down. A record that does not say so fails the check.
 */
async function checkPermissions(siteRoot) {
  const file = path.join(siteRoot, 'data/sources.json');
  if (!existsSync(file)) return;
  const { checkSources, permissionLine, permittedAssets } = await import(path.join(siteRoot, 'src/kit/core/sources.ts'));
  const permitted = permittedAssets(readJson(file).assets ?? []);
  if (permitted.length === 0) return;
  console.log(
    `\nshown with permission, not open: ${permitted.length} file${permitted.length === 1 ? '' : 's'}\n` +
      permitted.map((entry) => `  ${permissionLine(entry)}`).join('\n'),
  );
  const problems = checkSources(permitted, (relative) => existsSync(path.join(siteRoot, relative)));
  if (problems.length > 0) {
    fail(`\n${problems.join('\n')}\n\nA file that is not open needs its permission on record: who allowed it and where that is written down (data/sources.json).`);
  }
}

/** The sections of CHANGELOG.md newer than `from`. */
function changesSince(kitRoot, from) {
  const file = path.join(kitRoot, 'CHANGELOG.md');
  if (!existsSync(file)) return '';
  const older = (a, b) => {
    const x = a.split('.').map(Number);
    const y = b.split('.').map(Number);
    for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) < (y[i] ?? 0);
    return false;
  };
  const sections = readFileSync(file, 'utf8').split(/^(?=## )/m).filter((section) => section.startsWith('## '));
  return sections
    .filter((section) => {
      const version = /^## v?(\d+\.\d+\.\d+)/.exec(section)?.[1];
      return version && older(from, version);
    })
    .join('')
    .trim();
}

function apply(kitRoot, siteRoot, force) {
  const before = readManifest(siteRoot);
  if (!before) fail(`${siteRoot} has no ${MANIFEST}: it was not made by "npm run new-site"`);
  const after = buildManifest(kitRoot);
  // A file this kit hands over is the site's own from now on. What the site did to it while it was
  // the kit's is nothing to undo and nothing this update overwrites, so it does not stand in the way.
  const handedOverNow = (file) => !(file in after.files) && file in HANDED_OVER;
  const guarded = { ...before, files: Object.fromEntries(Object.entries(before.files).filter(([file]) => !handedOverNow(file))) };
  const edits = checkSite(siteRoot, guarded);
  if (edits.length > 0 && !force) {
    fail(`${edits.join('\n')}\n\nThe site changed kit files. Undo those changes first (npm run kit:check), or pass --force to overwrite them.`);
  }

  const added = [];
  const changed = [];
  const removed = [];
  for (const [file, hash] of Object.entries(after.files)) {
    if (!(file in before.files)) {
      if (existsSync(path.join(siteRoot, file)) && hashFile(path.join(siteRoot, file)) !== hash && !force) {
        fail(`${file}: the newer kit brings this file, but the site already has its own. Move the site's file away, or pass --force.`);
      }
      added.push(file);
    } else if (before.files[file] !== hash) {
      changed.push(file);
    }
  }
  // A file that leaves the kit is deleted, unless the kit hands it over: then it is the site's own from now on.
  const handedOver = [];
  for (const file of Object.keys(before.files)) {
    if (file in after.files) continue;
    const start = HANDED_OVER[file];
    const target = path.join(siteRoot, file);
    if (!start) removed.push(file);
    else if (!existsSync(target)) handedOver.push(`${file}: not in the site, nothing to hand over`);
    else if (hashFile(target) === before.files[file] && existsSync(path.join(kitRoot, start))) {
      // Never touched: the site starts from what a new site would get today.
      copyFileSync(path.join(kitRoot, start), target);
      handedOver.push(`${file}: the site's own from now on. It was the kit's copy and is now the starting copy of kit ${after.version}: read it once`);
    } else handedOver.push(`${file}: the site's own from now on, left as the site has it`);
  }

  for (const file of [...added, ...changed]) {
    const target = path.join(siteRoot, file);
    mkdirSync(path.dirname(target), { recursive: true });
    copyFileSync(path.join(kitRoot, file), target);
  }
  for (const file of removed) rmSync(path.join(siteRoot, file), { force: true });
  writeJson(path.join(siteRoot, MANIFEST), after);

  // Scripts and dependencies follow the kit; what the site added stays.
  const packageFile = path.join(siteRoot, 'package.json');
  const own = readJson(packageFile);
  const wanted = sitePackage(readJson(path.join(kitRoot, 'package.json')), { name: own.name, version: own.version });
  const packageChanges = [];
  for (const group of ['scripts', 'dependencies', 'devDependencies']) {
    own[group] ??= {};
    for (const [key, value] of Object.entries(wanted[group] ?? {})) {
      if (own[group][key] !== value) {
        packageChanges.push(`${group}.${key}: ${own[group][key] ?? '(new)'} → ${value}`);
        own[group][key] = value;
      }
    }
  }
  if (wanted.engines && JSON.stringify(own.engines) !== JSON.stringify(wanted.engines)) {
    packageChanges.push(`engines: ${JSON.stringify(own.engines)} → ${JSON.stringify(wanted.engines)}`);
    own.engines = wanted.engines;
  }
  if (packageChanges.length > 0) writeJson(packageFile, own);

  const list = (title, files) => (files.length > 0 ? `\n${title} (${files.length}):\n${files.map((f) => `  ${f}`).join('\n')}` : '');
  console.log(`kit ${before.version} → ${after.version}`);
  if (added.length + changed.length + removed.length + handedOver.length + packageChanges.length === 0) {
    console.log('nothing to do: the site already has these kit files');
    return;
  }
  console.log(
    list('changed', changed) + list('added', added) + list('removed', removed) + list('handed over to the site', handedOver) + list('package.json', packageChanges),
  );
  const notes = changesSince(kitRoot, before.version);
  if (notes) console.log(`\nWhat changed in the kit:\n\n${notes}`);
  console.log(`\nNow run: ${packageChanges.length > 0 ? 'npm install && ' : ''}npm test`);
}

if (command === 'check') {
  await check(process.cwd());
} else if (command === 'update') {
  const kitRoot = rest.find((arg) => !arg.startsWith('--'));
  if (!kitRoot) fail('usage: npm run kit:update -- <path to a newer cardsearch-kit> [--force]');
  const script = path.resolve(kitRoot, 'scripts/kit.mjs');
  if (!existsSync(script)) fail(`${kitRoot} is not a cardsearch-kit folder (no scripts/kit.mjs)`);
  if (existsSync(path.resolve(kitRoot, MANIFEST))) fail(`${kitRoot} is a site made from the kit, not the kit itself`);
  const result = spawnSync(process.execPath, [script, 'apply', '--site', process.cwd(), ...rest.filter((arg) => arg === '--force')], {
    stdio: 'inherit',
  });
  process.exit(result.status ?? 1);
} else if (command === 'apply') {
  const siteAt = rest.indexOf('--site');
  if (siteAt < 0 || !rest[siteAt + 1]) fail('usage: node scripts/kit.mjs apply --site <site folder> [--force]');
  apply(here, path.resolve(rest[siteAt + 1]), rest.includes('--force'));
} else {
  fail('usage: node scripts/kit.mjs check | update <path to a newer kit> [--force]');
}
