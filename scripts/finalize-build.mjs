import { copyFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const directory = process.argv[2];
if (!['dist', 'dist-pages'].includes(directory)) throw new Error('Expected a project build directory');
const out = path.join(root, directory);
await copyFile(path.join(out, 'app.html'), path.join(out, 'index.html'));
await unlink(path.join(out, 'app.html'));
