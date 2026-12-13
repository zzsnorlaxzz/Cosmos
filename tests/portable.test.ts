import { test, expect } from 'vitest';
import { bundleFromFiles, graphFromBundle, parseBundle, validateNotes, MAX_NOTES } from '../src/data/portable';
import { demoBundle } from '../src/data/demo';
import { absoluteNotePath } from '../src/parser/paths';
import { exportVault, hashVault, readVault } from '../server/reader';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import mapping from '../config/fields.json';

test('portable JSON roundtrip recomputes hierarchy, preserves metadata/LaTeX and omits absolute paths', () => {
  const bundle = parseBundle(JSON.stringify(demoBundle)), graph = graphFromBundle(bundle);
  expect(graph.nodes).toHaveLength(7); expect(graph.analysis.maxDepth).toBe(4);
  expect(graph.nodes.every(n => n.obsidianUri === '')).toBe(true);
  expect(graph.nodes.some(n => n.body.includes('$a^2+b^2=c^2$'))).toBe(true);
  expect(graph.edges.filter(e => e.type === 'soft')).toHaveLength(1);
});
test.each(['{}', '{', '{"format":"cosmos-notes","version":99,"notes":[]}', '{"format":"cosmos-notes","version":1,"notes":[{}]}'])('rejects invalid bundles: %s', text => expect(() => parseBundle(text)).toThrow());
test.each(['/secret.md', 'C:/secret.md', '../secret.md', 'a/../b.md', '.obsidian/x.md', 'a.txt'])('rejects unsafe/non-note paths: %s', relativePath => expect(() => validateNotes([{ relativePath, markdown: '' }])).toThrow());
test('rejects duplicate paths and invalid mapping without merging notes', () => {
  expect(() => validateNotes([{ relativePath: 'A.md', markdown: '' }, { relativePath: 'a.md', markdown: '' }])).toThrow();
  expect(() => parseBundle(JSON.stringify({ ...demoBundle, mapping: {} }))).toThrow();
  expect(() => validateNotes(Array.from({ length: MAX_NOTES + 1 }, (_, i) => ({ relativePath: `${i}.md`, markdown: '' })))).toThrow();
});
test('folder import preserves relative folders, ignores hidden notes, and supports Korean filenames', async () => {
  const a = new File(['## 선수'], '가상.md'); Object.defineProperty(a, 'webkitRelativePath', { value: '노드/기초/가상.md' });
  const b = new File(['숨김'], 'hidden.md'); Object.defineProperty(b, 'webkitRelativePath', { value: '노드/.obsidian/hidden.md' });
  const bundle = await bundleFromFiles([a, b]); expect(bundle.notes.map(n => n.relativePath)).toEqual(['기초/가상.md']);
});
test('individual Markdown files and JSON file are read in memory', async () => {
  expect((await bundleFromFiles([new File(['설명'], '가상.md')])).notes[0].relativePath).toBe('가상.md');
  expect((await bundleFromFiles([new File([JSON.stringify(demoBundle)], 'notes.json')])).notes).toHaveLength(7);
});
test('Windows and POSIX Obsidian paths stay absolute', () => {
  expect(absoluteNotePath('C:\\Vault', '폴더/A.md')).toBe('C:/Vault/폴더/A.md');
  expect(absoluteNotePath('/vault', 'A.md')).toBe('/vault/A.md');
});
test('read-only export retains original Markdown and reloads with identical hierarchy', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'cosmos-export-'));
  try {
    await writeFile(path.join(root, 'A.md'), '---\n학년: 초3\n---\n기초');
    await writeFile(path.join(root, 'B.md'), '## 선수\n- [[A]] (필수)');
    const before = await hashVault(root), original = (await readVault(root, mapping)).graph;
    const bundle = await exportVault(root, mapping), imported = graphFromBundle(parseBundle(JSON.stringify(bundle)));
    expect(imported.nodes.map(n => [n.id, n.depth])).toEqual(original.nodes.map(n => [n.id, n.depth]));
    expect(bundle.notes[0].markdown).toContain('학년: 초3'); expect(await hashVault(root)).toEqual(before);
  } finally {
    const resolved = path.resolve(root);
    if (path.dirname(resolved) !== path.resolve(os.tmpdir()) || !path.basename(resolved).startsWith('cosmos-export-')) throw new Error('Unexpected temporary path');
    await rm(resolved, { recursive: true, force: true });
  }
});
