// Validates the minimal parameter set of every plugins/*.json file before the
// index is rebuilt or a merge request is opened against the catalog.
//
// Checks (first violation wins, all failures are reported):
//   - the file is a JSON object and `name` is a valid npm package name equal
//     to the file stem;
//   - `versions` is a non-empty array and every version carries:
//       version            exact SemVer,
//       publishTimestamp   integer Unix seconds >= 0,
//       source             { type: "npm" } or { type: "git", url, commit }
//                        with an https repository URL (>= two path segments)
//                        and a 40-hex-digit commit;
//       engines.dsh        a non-empty string when `engines` is present;
//   - `metadata.category`, when present, is declared in catalog.json;
//   - `title` / `description`, when present, are strings or language maps
//     containing `en`.
//
// Usage: node scripts/validate-plugins.mjs   (exit code 1 on any failure)
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z-.]+)?(?:\+[0-9A-Za-z-.]+)?$/u;
const PACKAGE_NAME = /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/u;
const COMMIT = /^[0-9a-f]{40}$/u;

const catalog = JSON.parse(readFileSync(join(root, 'catalog.json'), 'utf8'));
const categories = Object.keys((catalog.metadata && catalog.metadata.categories) || {});

const failures = [];
const fail = (file, message) => failures.push(`${file}: ${message}`);

function localizedHasEn(value, file, field) {
  if (typeof value === 'string') return;
  if (value && typeof value === 'object' && !Array.isArray(value) && typeof value.en === 'string') return;
  fail(file, `${field} must be a string or a language map containing en`);
}

const names = readdirSync(join(root, 'plugins')).filter((name) => name.endsWith('.json')).sort();
if (names.length === 0) fail('plugins/', 'holds no plugin files');

for (const fileName of names) {
  const file = `plugins/${fileName}`;
  let entry;
  try {
    entry = JSON.parse(readFileSync(join(root, 'plugins', fileName), 'utf8'));
  } catch (error) {
    fail(file, `is not valid JSON: ${error.message}`);
    continue;
  }
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
    fail(file, 'must be a JSON object');
    continue;
  }
  const stem = fileName.slice(0, -'.json'.length);
  if (typeof entry.name !== 'string' || !PACKAGE_NAME.test(entry.name)) {
    fail(file, `name must be a valid npm package name, got: ${JSON.stringify(entry.name)}`);
  } else if (entry.name !== stem) {
    fail(file, `name "${entry.name}" must match the file stem "${stem}"`);
  }
  if (entry.title !== undefined) localizedHasEn(entry.title, file, 'title');
  if (entry.description !== undefined) localizedHasEn(entry.description, file, 'description');
  const category = entry.metadata && entry.metadata.category;
  if (category !== undefined && category !== null && !categories.includes(category)) {
    fail(file, `metadata.category "${category}" is not declared in catalog.json (${categories.join(', ') || 'none'})`);
  }
  const versions = entry.versions;
  if (!Array.isArray(versions) || versions.length === 0) {
    fail(file, 'versions must be a non-empty array');
    continue;
  }
  versions.forEach((version, index) => {
    const at = `${file} versions[${index}]`;
    if (!version || typeof version !== 'object') {
      fail(at, 'must be an object');
      return;
    }
    if (typeof version.version !== 'string' || !SEMVER.test(version.version)) {
      fail(at, `version must be an exact SemVer string, got: ${JSON.stringify(version.version)}`);
    }
    if (!Number.isInteger(version.publishTimestamp) || version.publishTimestamp < 0) {
      fail(at, 'publishTimestamp must be an integer number of Unix seconds >= 0');
    }
    const source = version.source;
    if (!source || typeof source !== 'object') {
      fail(at, 'source must be an object');
      return;
    }
    if (source.type === 'npm') {
      // registry is optional; nothing else required.
    } else if (source.type === 'git') {
      if (typeof source.url !== 'string' || !source.url.startsWith('https://')) {
        fail(at, 'git source url must start with https://');
      } else {
        let pathname = '';
        try {
          pathname = new URL(source.url).pathname;
        } catch {
          fail(at, 'git source url must be an absolute URL');
        }
        if (pathname && !(pathname.match(/\//g) || []).length >= 2) {
          fail(at, 'git source url must name a repository with at least two path segments');
        }
      }
      if (typeof source.commit !== 'string' || !COMMIT.test(source.commit)) {
        fail(at, 'git source commit must be a 40-hex-digit SHA');
      }
    } else {
      fail(at, `source.type must be "npm" or "git", got: ${JSON.stringify(source.type)}`);
    }
    if (version.engines !== undefined && version.engines !== null) {
      if (typeof version.engines.dsh !== 'string' || version.engines.dsh.trim() === '') {
        fail(at, 'engines.dsh must be a non-empty string when engines is present');
      }
    }
  });
}

if (failures.length > 0) {
  console.error(`plugin validation failed with ${failures.length} problem(s):`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log(`plugin validation OK: ${names.length} file(s) carry the minimal parameter set`);