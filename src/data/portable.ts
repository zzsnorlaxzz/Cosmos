import { parseNote } from '../parser/markdown';
import { buildGraph } from '../graph/builder';
import { normalizePath } from '../parser/paths';
import mapping from '../../config/fields.json';
import type { FieldMapping } from '../types';

export interface NoteFile { relativePath: string; markdown: string; }
export interface NoteBundle { format: 'cosmos-notes'; version: 1; notes: NoteFile[]; mapping?: FieldMapping; }
export const MAX_BYTES = 20 * 1024 * 1024;
export const MAX_NOTES = 2000;

export function validateNotes(input: unknown): NoteFile[] {
  if (!Array.isArray(input) || !input.length || input.length > MAX_NOTES) throw new Error(`Markdown 노트 1~${MAX_NOTES}개를 선택하세요.`);
  const seen = new Set<string>(); let bytes = 0;
  return input.map(note => {
    if (!note || typeof note.relativePath !== 'string' || typeof note.markdown !== 'string') throw new Error('노트 파일의 경로 또는 본문 형식이 올바르지 않습니다.');
    const relativePath = normalizePath(note.relativePath);
    if (!/\.md$/i.test(relativePath) || /^\/|^[a-z]:/i.test(relativePath) || relativePath.split('/').some(p => !p || p === '..' || p.startsWith('.'))) throw new Error('노트 경로는 폴더 안의 상대 Markdown 경로여야 합니다.');
    const key = relativePath.toLocaleLowerCase(); if (seen.has(key)) throw new Error('같은 경로의 파일이 두 개 있습니다. 폴더 선택으로 불러오세요.');
    seen.add(key); bytes += new TextEncoder().encode(note.markdown).length;
    if (bytes > MAX_BYTES) throw new Error('한 번에 불러올 수 있는 전체 용량은 20MB입니다.');
    return { relativePath, markdown: note.markdown };
  });
}

export function validateMapping(input: unknown): FieldMapping {
  if (!input || typeof input !== 'object') throw new Error('필드 매핑 형식이 올바르지 않습니다.');
  const value = input as Record<string, unknown>;
  for (const key of Object.keys(mapping).filter(k => k !== 'schoolPrefixes')) {
    if (!Array.isArray(value[key]) || (value[key] as unknown[]).some(v => typeof v !== 'string')) throw new Error(`필드 매핑 오류: ${key}`);
  }
  if (!value.schoolPrefixes || typeof value.schoolPrefixes !== 'object' || Array.isArray(value.schoolPrefixes) || Object.values(value.schoolPrefixes).some(v => typeof v !== 'string')) throw new Error('학교급 접두어 매핑이 올바르지 않습니다.');
  const alternatives = value.requiredAlternatives;
  if (alternatives !== undefined && (!Array.isArray(alternatives) || alternatives.some(rule =>
    !rule || typeof rule !== 'object' || ['field', 'substitute', 'statusField', 'statusValue'].some(key =>
      typeof rule[key] !== 'string' || !rule[key].trim()
    )
  ))) throw new Error('필드 매핑 오류: requiredAlternatives');
  return value as unknown as FieldMapping;
}

export function parseBundle(text: string): NoteBundle {
  if (new TextEncoder().encode(text).length > MAX_BYTES) throw new Error('파일은 20MB 이하여야 합니다.');
  let value; try { value = JSON.parse(text); } catch { throw new Error('JSON 파일을 읽지 못했습니다. Cosmos에서 내려받은 JSON 또는 Markdown 파일을 선택하세요.'); }
  if (value?.format !== 'cosmos-notes' || value.version !== 1) throw new Error('Cosmos 노트 묶음 형식이 아닙니다. Markdown 파일을 직접 선택해도 됩니다.');
  return { format: 'cosmos-notes', version: 1, notes: validateNotes(value.notes), mapping: value.mapping ? validateMapping(value.mapping) : mapping };
}

export function graphFromBundle(bundle: NoteBundle) {
  const fields = bundle.mapping ?? mapping;
  return buildGraph(validateNotes(bundle.notes).map(n => parseNote(n.relativePath, n.markdown, fields)));
}

export async function bundleFromFiles(files: File[]): Promise<NoteBundle> {
  if (!files.length) throw new Error('파일을 선택하세요.');
  if (files.reduce((sum, f) => sum + f.size, 0) > MAX_BYTES) throw new Error('선택한 파일의 전체 용량은 20MB 이하여야 합니다.');
  if (files.length === 1 && /\.json$/i.test(files[0].name)) return parseBundle(await files[0].text());
  const markdown = files.filter(f => /\.md$/i.test(f.name) && !(f.webkitRelativePath ?? '').split('/').some(p => p.startsWith('.')));
  if (markdown.length > MAX_NOTES) throw new Error(`한 번에 ${MAX_NOTES}개 이하의 노트를 선택하세요.`);
  if (files.some(f => /\.json$/i.test(f.name))) throw new Error('JSON 묶음은 하나만 선택하거나, Markdown 파일들만 선택하세요.');
  const notes = await Promise.all(markdown.map(async file => ({ relativePath: file.webkitRelativePath ? file.webkitRelativePath.split('/').slice(1).join('/') : file.name, markdown: await file.text() })));
  return { format: 'cosmos-notes', version: 1, notes: validateNotes(notes), mapping };
}
