import { useCallback, useEffect, useRef, useState } from 'react';
import type { GraphData } from '../types';
import { bundleFromFiles, graphFromBundle, parseBundle, type NoteBundle } from '../data/portable';
import { demoBundle } from '../data/demo';
import { buildGraph } from '../graph/builder';
import { markdownFilename, pickLocalFolder, readLocalFolder, writeLocalNote } from '../data/localFolder';
export type DataSource = 'local' | 'demo' | 'files' | 'folder';
type FolderSession = { directory: FileSystemDirectoryHandle; notes: Awaited<ReturnType<typeof readLocalFolder>> };
const staticSite = import.meta.env.MODE === 'pages';
function downloadFile(name: string, file: Blob) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function useGraph() {
  const [graph, setGraph] = useState<GraphData | null>(null), [error, setError] = useState(''), [loading, setLoading] = useState(true);
  const [source, setSource] = useState<DataSource>(staticSite ? 'demo' : 'local');
  const folder = useRef<FolderSession | null>(null);
  const [folderName, setFolderName] = useState('');
  const bundle = useRef<NoteBundle | null>(null), operation = useRef(0);
  const showDemo = useCallback(() => {
    operation.current++; bundle.current = demoBundle; folder.current = null; setFolderName('');
    setGraph(graphFromBundle(demoBundle)); setSource('demo'); setError(''); setLoading(false);
  }, []);
  const load = useCallback(async (refresh = false) => {
    const id = ++operation.current; setLoading(true); setError('');
    try {
      const res = await fetch(refresh ? '/api/refresh' : '/api/graph', { method: refresh ? 'POST' : 'GET' });
      const data = await res.json(); if (!res.ok) throw new Error(data.error ?? '데이터를 읽지 못했습니다.');
      if (id !== operation.current) return;
      bundle.current = null; folder.current = null; setFolderName(''); setGraph(data); setSource('local');
    } catch { if (id === operation.current) setError('로컬 Vault에 연결하지 못했습니다. 서버를 확인하거나 내 노트에서 파일을 선택하세요.'); }
    finally { if (id === operation.current) setLoading(false); }
  }, []);
  useEffect(() => { if (staticSite) showDemo(); else void load(); }, [showDemo, load]);
  const importFiles = useCallback(async (files: File[]) => {
    const id = ++operation.current; setLoading(true); setError('');
    try {
      const imported = await bundleFromFiles(files), next = graphFromBundle(imported);
      if (id !== operation.current) return false;
      bundle.current = imported; folder.current = null; setFolderName(''); setGraph(next); setSource('files'); return true;
    } catch (e) { if (id === operation.current) setError(e instanceof Error ? e.message : String(e)); return false; }
    finally { if (id === operation.current) setLoading(false); }
  }, []);
  const loadFolder = useCallback(async (choose: boolean) => {
    const id = ++operation.current;
    setLoading(true); setError('');
    try {
      const directory = choose ? await pickLocalFolder() : folder.current?.directory;
      if (!directory) return false;
      const notes = await readLocalFolder(directory);
      const next: NoteBundle = { format: 'cosmos-notes', version: 1, notes: notes.map(({ relativePath, markdown }) => ({ relativePath, markdown })) };
      const nextGraph = notes.length ? graphFromBundle(next) : buildGraph([]);
      if (id !== operation.current) return false;
      folder.current = { directory, notes };
      bundle.current = next;
      setFolderName(directory.name); setGraph(nextGraph); setSource('folder');
      return true;
    } catch (e) {
      if (id === operation.current && !(e instanceof DOMException && e.name === 'AbortError')) {
        setError(e instanceof Error ? e.message : '작업 폴더를 열 수 없습니다.');
      }
      return false;
    } finally {
      if (id === operation.current) setLoading(false);
    }
  }, []);
  const saveFolderNote = useCallback(async (path: string | null, filename: string, markdown: string) => {
    const session = folder.current;
    if (!session) throw new Error('편집할 작업 폴더를 먼저 여세요.');
    const previous = path === null ? undefined : session.notes.find(note => note.relativePath === path);
    if (path !== null && !previous) throw new Error('작업 폴더에서 이 노트를 찾을 수 없습니다.');
    const relativePath = path ?? markdownFilename(filename);
    const note = { relativePath, markdown };
    const next: NoteBundle = {
      format: 'cosmos-notes', version: 1,
      notes: [...session.notes.filter(n => n !== previous).map(({ relativePath, markdown }) => ({ relativePath, markdown })), note],
    };
    // Validate and analyze before writing so a save cannot leave the graph unreadable.
    const nextGraph = graphFromBundle(next);
    const saved = await writeLocalNote(session.directory, note, previous);
    session.notes = [...session.notes.filter(n => n !== previous), saved];
    bundle.current = next; setGraph(nextGraph);
    return relativePath;
  }, []);
  const saveNote = useCallback(async (path: string | null, filename: string, markdown: string) => {
    if (source === 'folder') return saveFolderNote(path, filename, markdown);
    const current = bundle.current;
    if (!current || (source !== 'demo' && source !== 'files')) throw new Error('편집할 노트를 먼저 여세요.');
    const relativePath = path ?? markdownFilename(filename);
    if (path !== null && !current.notes.some(note => note.relativePath === path)) {
      throw new Error('편집할 노트를 찾을 수 없습니다.');
    }
    const notes = current.notes.filter(note => note.relativePath !== path);
    const next = { ...current, notes: [...notes, { relativePath, markdown }] };
    const nextGraph = graphFromBundle(next);
    downloadFile(relativePath.split('/').at(-1)!, new Blob([markdown], { type: 'text/markdown;charset=utf-8' }));
    bundle.current = next;
    setGraph(nextGraph);
    return relativePath;
  }, [source, saveFolderNote]);
  const refresh = useCallback(async () => {
    if (source === 'local') return load(true);
    if (source === 'folder') return loadFolder(false);
    if (bundle.current) { setGraph(graphFromBundle(bundle.current)); setError(''); }
  }, [source, load, loadFolder]);
  const exportNotes = useCallback(async () => {
    try {
      let data = bundle.current;
      if (source === 'local') {
        const res = await fetch('/api/export'); if (!res.ok) throw new Error('노트를 내보내지 못했습니다. 서버를 확인하세요.');
        data = parseBundle(await res.text());
      }
      if (!data?.notes.length) throw new Error('내려받을 노트가 없습니다.');
      downloadFile(source === 'demo' ? 'cosmos-example.json' : 'cosmos-my-notes.json',
        new Blob([JSON.stringify(data)], { type: 'application/json' }));
      return true;
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); return false; }
  }, [source]);
  return {
    graph, error, loading, source, refresh, importFiles, exportNotes, showDemo, staticSite,
    folderName, openFolder: () => loadFolder(true), saveNote,
    noteMarkdown: (path: string) => bundle.current?.notes.find(note => note.relativePath === path)?.markdown,
  };
}
