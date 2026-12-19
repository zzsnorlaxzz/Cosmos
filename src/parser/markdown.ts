import { parseDocument } from 'yaml';
import { basename, normalizePath } from './paths';
import type { ParsedNote, FieldMapping, RawLink, EdgeType } from '../types';

export { normalizePath } from './paths';
const strings = (value: unknown): string[] => typeof value === 'string' ? [value] : Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
const pick = (meta: Record<string, unknown>, keys: string[]) => keys.map(k => meta[k]).find(v => v !== undefined && v !== null);
const isNonBlank = (value: unknown) => typeof value === 'string' && value.trim().length > 0;
const hasText = (value: unknown) => Array.isArray(value)
  ? value.length > 0 && value.every(isNonBlank)
  : isNonBlank(value);

export function extractLinks(body: string, mapping: FieldMapping): { links: RawLink[]; unmarked: string[] } {
  const links: RawLink[] = [], unmarked: string[] = [];
  let section = '', sectionLevel = 0, fence: string | null = null;
  const visible = body.replace(/<!--[\s\S]*?-->/g, comment => comment.replace(/[^\r\n]/g, ' '));
  for (const original of visible.split(/\r?\n/)) {
    const f = original.match(/^\s*(`{3,}|~{3,})/);
    if (f) { if (!fence) fence = f[1]; else if (f[1][0] === fence[0] && f[1].length >= fence.length) fence = null; continue; }
    if (fence || /^ {4}/.test(original)) continue;
    const line = original.replace(/(`+).*?\1/g, '');
    const heading = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (heading && (heading[1].length <= sectionLevel || mapping.prerequisiteSections.includes(heading[2]))) {
      section = heading[2]; sectionLevel = heading[1].length;
    }
    const matches = [...line.matchAll(/!?\[\[([^\]]+)\]\]|(?<!!)\[[^\]]*\]\(\s*(<[^>]+>|[^\s)]+)(?:\s+"[^"]*")?\s*\)/g)];
    for (let i = 0; i < matches.length; i++) {
      const match = matches[i];
      let target = (match[1] ? match[1].split('|')[0] : match[2].replace(/^<|>$/g, '')).trim();
      if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(target)) continue;
      try { target = decodeURIComponent(target); } catch { /* Preserve invalid URI for diagnostics. */ }
      target = target.split('#')[0].trim();
      if (!target || (!match[1] && !/\.md$/i.test(target))) continue;
      const suffix = line.slice(match.index! + match[0].length, matches[i + 1]?.index ?? line.length);
      const marked = (markers: string[]) => markers.some(m => suffix.includes(`(${m})`));
      let type: EdgeType = 'reference';
      if (mapping.prerequisiteSections.includes(section)) {
        if (marked(mapping.hardMarkers)) type = 'hard';
        else if (marked(mapping.softMarkers)) type = 'soft';
        else unmarked.push(target);
      }
      links.push({ target: normalizePath(target), type, evidence: original.trim() });
    }
  }
  return { links, unmarked };
}

export function parseNote(relativePath: string, text: string, mapping: FieldMapping): ParsedNote {
  const id = normalizePath(relativePath), diagnostics: ParsedNote['diagnostics'] = [];
  let metadata: Record<string, unknown> = {}, body = text.replace(/^\uFEFF/, ''), valid = true;
  const issue = (code: string, message: string, severity: 'error' | 'warning' = 'warning') => diagnostics.push({ code, nodeId: id, message, severity });
  if (body.startsWith('---\n') || body.startsWith('---\r\n')) {
    const fm = body.match(/^---\r?\n([\s\S]*?)\r?\n(?:---|\.\.\.)\s*(?:\r?\n|$)/);
    if (!fm) { issue('yaml', 'YAML frontmatter의 닫는 구분자가 없습니다.', 'error'); valid = false; }
    else {
      body = body.slice(fm[0].length);
      try {
        const doc = parseDocument(fm[1], { uniqueKeys: true });
        if (doc.errors.length) throw new Error(doc.errors.map(e => e.message.split('\n')[0]).join('; '));
        const value = doc.toJS({ maxAliasCount: 50 });
        if (value !== null && (typeof value !== 'object' || Array.isArray(value))) throw new Error('frontmatter는 키-값 객체여야 합니다.');
        metadata = value ?? {};
      } catch (error) { valid = false; issue('yaml', `YAML 오류: ${String(error)}`, 'error'); }
    }
  }
  for (const key of mapping.required) {
    const value = metadata[key];
    if (value != null && value !== '' && (!Array.isArray(value) || value.length)) continue;
    const alternative = mapping.requiredAlternatives?.some(rule => rule.field === key
      && metadata[rule.statusField] === rule.statusValue && hasText(metadata[rule.substitute]));
    if (!alternative) issue('missing-metadata', `필수 메타데이터 누락: ${key}`);
  }
  const title = strings(pick(metadata, mapping.title))[0] || body.match(/^#\s+(.+)$/m)?.[1] || basename(id);
  const gradeValue = pick(metadata, mapping.grade);
  const grade = typeof gradeValue === 'number' ? String(gradeValue) : strings(gradeValue)[0] ?? null;
  const schoolLevel = strings(pick(metadata, mapping.schoolLevel))[0] ?? Object.entries(mapping.schoolPrefixes).find(([prefix]) => grade?.startsWith(prefix))?.[1] ?? null;
  const { links, unmarked } = extractLinks(body, mapping);
  for (const target of unmarked) issue('unmarked-prerequisite', `선수 관계 표지가 없어 reference로 보존: ${target}`);
  for (const [keys, type] of [[mapping.hardPrerequisites, 'hard'], [mapping.softPrerequisites, 'soft']] as const) {
    for (const key of keys) {
      if (metadata[key] !== undefined && typeof metadata[key] !== 'string' && !Array.isArray(metadata[key])) {
        issue('invalid-relation', `관계 필드 ${key}는 문자열 또는 문자열 배열이어야 합니다.`, 'error');
        if (type === 'hard') valid = false;
      }
      if (Array.isArray(metadata[key]) && (metadata[key] as unknown[]).some(v => typeof v !== 'string')) {
        issue('invalid-relation', `관계 필드 ${key}에 문자열이 아닌 항목이 있습니다.`, 'error'); if (type === 'hard') valid = false;
      }
      for (const item of strings(metadata[key])) links.push({ target: normalizePath(item.replace(/^\[\[|\]\]$/g, '').split('|')[0].split('#')[0]), type, evidence: `frontmatter:${key}` });
    }
  }
  const importance = pick(metadata, mapping.manualImportance);
  if (importance !== undefined && (typeof importance !== 'number' || !Number.isFinite(importance))) issue('invalid-importance', '지정 중요도는 유한한 숫자여야 합니다.');
  return {
    id, relativePath: id, title, aliases: strings(pick(metadata, mapping.aliases)),
    category: strings(pick(metadata, mapping.category))[0] ?? (id.includes('/') ? id.split('/')[0] : '미분류'),
    schoolLevel, grade, tags: strings(pick(metadata, mapping.tags)), metadata, body,
    description: body.split(/^#{1,6}\s/m)[0].trim().slice(0, 400),
    manualImportance: typeof importance === 'number' && Number.isFinite(importance) ? importance : null,
    links, diagnostics, valid,
  };
}
