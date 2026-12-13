import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { loadConfig, projectRoot } from '../server/config';
import { readVault } from '../server/reader';
const { vaultPath, mapping } = await loadConfig();
const { notes, graph } = await readVault(vaultPath, mapping);
const count = (values: string[]) => Object.fromEntries([...new Set(values)].sort().map(value => [value, values.filter(v => v === value).length]));
const fields: Record<string, { count: number; types: Record<string, number> }> = {};
for (const note of notes) for (const [key, value] of Object.entries(note.metadata)) {
  const field = fields[key] ??= { count: 0, types: {} };
  field.count++; const type = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value;
  field.types[type] = (field.types[type] ?? 0) + 1;
}
const report = {
  count: notes.length, fields,
  folders: count(notes.map(n => n.category)), grades: count(notes.map(n => n.grade ?? '미상')),
  schoolLevels: count(notes.map(n => n.schoolLevel ?? '미상')),
  titleDiffersFromFilename: notes.filter(n => n.title !== path.posix.basename(n.id, '.md')).length,
  aliases: notes.filter(n => n.aliases.length).length,
  mathNotes: notes.filter(n => /\$|\\\(|\\\[/.test(n.body)).length,
  edges: count(graph.edges.map(e => e.type)), depth: count(graph.nodes.map(n => n.depth === null ? '미확정' : String(n.depth))),
  diagnostics: count(graph.diagnostics.map(d => d.code)), components: graph.analysis.components.length,
  cycles: graph.analysis.cycles.length, maxDepth: graph.analysis.maxDepth, timings: graph.timings,
};
await mkdir(path.join(projectRoot, 'local'), { recursive: true });
await writeFile(path.join(projectRoot, 'local/analysis.json'), JSON.stringify(report, null, 2));
await writeFile(path.join(projectRoot, 'local/diagnostics.json'), JSON.stringify(graph.diagnostics, null, 2));
console.log(JSON.stringify(report, null, 2));
