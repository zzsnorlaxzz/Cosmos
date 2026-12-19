// Publishes only compiled UI code + fictional demo. Never reads the Vault/config/local.json.
import { readdir, readFile, writeFile, mkdir, copyFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'dist-pages');
const names = [];
async function walk(directory, relative = '') {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) throw new Error('Unexpected build symlink');
    const name = relative ? `${relative}/${entry.name}` : entry.name;
    if (entry.isDirectory()) await walk(path.join(directory, entry.name), name);
    else names.push(name);
  }
}
await walk(out);
for (const name of names) if (!['index.html', 'favicon.svg'].includes(name) && !name.startsWith('site/assets/')) throw new Error(`Unexpected build artifact: ${name}`);
const manifestPath = path.join(root, '.pages-manifest.json');
let manifest = [];
try { manifest = JSON.parse(await readFile(manifestPath, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
// Older manifests record only the current build.
const previous = Array.isArray(manifest) ? { current: manifest, retained: [] } : manifest;
const active = new Set(names);
const sameBuild = previous.current.length === active.size && previous.current.every(name => active.has(name));
const retained = (sameBuild ? previous.retained : previous.current)
  .filter(name => typeof name === 'string' && name.startsWith('site/assets/') && !active.has(name))
  .sort();
const keep = new Set([...names, ...retained]);
for (const name of names) {
  const destination = path.resolve(root, name);
  if (!destination.startsWith(root + path.sep)) throw new Error('Invalid publish path');
  await mkdir(path.dirname(destination), { recursive: true });
  await copyFile(path.join(out, name), destination);
}
// Remove only explicitly listed obsolete generated files, each checked against site/assets.
const assetsRoot = path.resolve(root, 'site/assets') + path.sep;
for (const name of new Set([...previous.current, ...previous.retained])) {
  if (keep.has(name)) continue;
  if (typeof name !== 'string' || !name.startsWith('site/assets/')) throw new Error('Invalid old asset path');
  const target = path.resolve(root, name);
  if (!target.startsWith(assetsRoot)) throw new Error('Invalid old asset path');
  try { await unlink(target); } catch (e) { if (e.code !== 'ENOENT') throw e; }
}
await writeFile(manifestPath, JSON.stringify({ current: names.sort(), retained }, null, 2) + '\n');
await writeFile(path.join(root, '.nojekyll'), '');
console.log(`Published ${names.length} static files. Commit index.html, favicon.svg, site/, .pages-manifest.json and .nojekyll with source changes.`);
