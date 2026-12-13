import { readdir, readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { parseNote } from '../src/parser/markdown';
import { buildGraph } from '../src/graph/builder';
import type { FieldMapping } from '../src/types';
import type { NoteBundle } from '../src/data/portable';

export async function markdownFiles(root: string): Promise<string[]> {
  const result: string[] = [];
  async function walk(directory: string) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (entry.isSymbolicLink() || entry.name.startsWith('.')) continue;
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) await walk(file);
      else if (entry.isFile() && /\.md$/i.test(entry.name)) result.push(file);
    }
  }
  await walk(await realpath(root));
  return result.sort((a, b) => a.localeCompare(b, 'ko'));
}
export async function readVault(root: string, mapping: FieldMapping) {
  const started = performance.now();
  const canonicalRoot = await realpath(root), files = await markdownFiles(canonicalRoot);
  const notes = await Promise.all(files.map(async file => parseNote(path.relative(canonicalRoot, file), await readFile(file, 'utf8'), mapping)));
  const readMs = performance.now() - started;
  const graph = buildGraph(notes, canonicalRoot); graph.timings.readMs = readMs;
  return { notes, graph };
}
export async function hashVault(root: string) {
  const canonicalRoot = await realpath(root), hashes: Record<string, string> = {};
  for (const file of await markdownFiles(canonicalRoot)) hashes[path.relative(canonicalRoot, file).replace(/\\/g, '/')] = createHash('sha256').update(await readFile(file)).digest('hex');
  return hashes;
}
export async function exportVault(root: string, mapping: FieldMapping): Promise<NoteBundle> {
  const canonicalRoot = await realpath(root), files = await markdownFiles(canonicalRoot);
  return { format: 'cosmos-notes', version: 1, mapping, notes: await Promise.all(files.map(async file => ({ relativePath: path.relative(canonicalRoot, file).replace(/\\/g, '/'), markdown: await readFile(file, 'utf8') }))) };
}
