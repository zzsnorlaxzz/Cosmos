import { isMap, parseDocument } from 'yaml';
import { basename } from '../parser/paths';

export function splitConceptMarkdown(markdown: string) {
  const bom = markdown.startsWith('\uFEFF') ? '\uFEFF' : '';
  const text = markdown.slice(bom.length);
  if (!text.startsWith('---\n')) {
    return { prefix: bom, body: text, yaml: '', bom };
  }
  const match = text.match(/^---\n([\s\S]*?)\n?(?:^---|^\.\.\.)[ \t]*(?:\n|$)/m);
  if (!match) return null;
  return { prefix: bom + match[0], body: text.slice(match[0].length), yaml: match[1], bom };
}

export function readConceptMarkdown(markdown: string, path: string | null) {
  const parts = splitConceptMarkdown(markdown);
  if (!parts) return null;
  const doc = parseDocument(parts.yaml, { uniqueKeys: true });
  if (doc.errors.length || (doc.contents && !isMap(doc.contents))) return null;
  const getText = (key: string) => {
    const value = doc.get(key);
    return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
  };
  const titleKey = doc.get('title') != null ? 'title' : '제목';
  const value = doc.get(titleKey);
  const title = typeof value === 'string' ? value : undefined;
  return {
    ...parts,
    doc,
    title: title ?? (parts.body.match(/^#\s+(.+)$/m)?.[1] || (path ? basename(path) : '')),
    titleKey,
    category: getText('유형'),
    grade: getText('학년'),
  };
}

export function filenameFromTitle(title: string) {
  return title.replace(/[<>:"/\\|?*\x00-\x1f\x7f]/g, ' ').trim().replace(/^\.+|\.+$/g, '').trim();
}
