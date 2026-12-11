// Assembles index.json (plugin market index, format 1) from catalog.json and
// the per-plugin files in plugins/. Run by the build-index workflow on every
// push to master that touches the catalog sources; also runnable locally:
//
//   node scripts/build-index.mjs
//
// The plugins keep one JSON file each (name, titles, descriptions in every
// language, versions with install sources); this script only merges them into
// the single document DSH reads, so editing a plugin never touches the index.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const catalog = JSON.parse(readFileSync(join(root, 'catalog.json'), 'utf8'));

const pluginsDir = join(root, 'plugins');
const names = readdirSync(pluginsDir).filter((name) => name.endsWith('.json')).sort();
if (names.length === 0) throw new Error('plugins/ holds no plugin files');

const plugins = names.map((fileName) => {
  const entry = JSON.parse(readFileSync(join(pluginsDir, fileName), 'utf8'));
  const expected = fileName.slice(0, -'.json'.length);
  if (!entry || entry.name !== expected) {
    throw new Error(`${fileName}: plugin name ${JSON.stringify(entry && entry.name)} must match the file name`);
  }
  return entry;
});

const index = {
  format: catalog.format,
  title: catalog.title,
  description: catalog.description,
  metadata: catalog.metadata,
  plugins,
};

writeFileSync(join(root, 'index.json'), `${JSON.stringify(index, null, 2)}\n`);
console.log(`index.json rebuilt from ${plugins.length} plugin file(s): ${names.join(', ')}`);