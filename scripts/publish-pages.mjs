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
let previous = [];
try { previous = JSON.parse(await readFile(path.join(root, '.pages-manifest.json'), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
for (const name of names) {
  const destination = path.resolve(root, name);
  if (!destination.startsWith(root + path.sep)) throw new Error('Invalid publish path');
  await mkdir(path.dirname(destination), { recursive: true });
  await copyFile(path.join(out, name), destination);
}
// Remove only explicitly listed obsolete generated files, each checked against site/assets.
const assetsRoot = path.resolve(root, 'site/assets') + path.sep;
for (const name of previous) {
  if (names.includes(name)) continue;
  const target = path.resolve(root, name);
  if (typeof name !== 'string' || !name.startsWith('site/assets/') || !target.startsWith(assetsRoot)) throw new Error('Invalid old asset path');
  try { await unlink(target); } catch (e) { if (e.code !== 'ENOENT') throw e; }
}
await writeFile(path.join(root, '.pages-manifest.json'), JSON.stringify(names.sort(), null, 2) + '\n');
await writeFile(path.join(root, '.nojekyll'), '');
console.log(`Published ${names.length} static files. Commit index.html, favicon.svg, site/, .pages-manifest.json and .nojekyll with source changes.`);
