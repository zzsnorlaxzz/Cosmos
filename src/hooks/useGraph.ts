import { useCallback, useEffect, useRef, useState } from 'react';
import type { GraphData } from '../types';
import { bundleFromFiles, graphFromBundle, parseBundle, type NoteBundle } from '../data/portable';
import { demoBundle } from '../data/demo';
export type DataSource = 'local' | 'demo' | 'files';
const staticSite = import.meta.env.MODE === 'pages';
export function useGraph() {
  const [graph, setGraph] = useState<GraphData | null>(null), [error, setError] = useState(''), [loading, setLoading] = useState(true);
  const [source, setSource] = useState<DataSource>(staticSite ? 'demo' : 'local');
  const bundle = useRef<NoteBundle | null>(null), operation = useRef(0);
  const showDemo = useCallback(() => {
    operation.current++; bundle.current = demoBundle;
    setGraph(graphFromBundle(demoBundle)); setSource('demo'); setError(''); setLoading(false);
  }, []);
  const load = useCallback(async (refresh = false) => {
    const id = ++operation.current; setLoading(true); setError('');
    try {
      const res = await fetch(refresh ? '/api/refresh' : '/api/graph', { method: refresh ? 'POST' : 'GET' });
      const data = await res.json(); if (!res.ok) throw new Error(data.error ?? '데이터를 읽지 못했습니다.');
      if (id !== operation.current) return;
      bundle.current = null; setGraph(data); setSource('local');
    } catch { if (id === operation.current) setError('로컬 Vault에 연결하지 못했습니다. 서버를 확인하거나 내 노트에서 파일을 선택하세요.'); }
    finally { if (id === operation.current) setLoading(false); }
  }, []);
  useEffect(() => { if (staticSite) showDemo(); else void load(); }, [showDemo, load]);
  const importFiles = useCallback(async (files: File[]) => {
    const id = ++operation.current; setLoading(true); setError('');
    try {
      const imported = await bundleFromFiles(files), next = graphFromBundle(imported);
      if (id !== operation.current) return false;
      bundle.current = imported; setGraph(next); setSource('files'); return true;
    } catch (e) { if (id === operation.current) setError(e instanceof Error ? e.message : String(e)); return false; }
    finally { if (id === operation.current) setLoading(false); }
  }, []);
  const refresh = useCallback(async () => {
    if (source === 'local') return load(true);
    if (bundle.current) { setGraph(graphFromBundle(bundle.current)); setError(''); }
  }, [source, load]);
  const exportNotes = useCallback(async () => {
    try {
      let data = bundle.current;
      if (source === 'local') {
        const res = await fetch('/api/export'); if (!res.ok) throw new Error('노트를 내보내지 못했습니다. 서버를 확인하세요.');
        data = parseBundle(await res.text());
      }
      if (!data) throw new Error('내려받을 노트가 없습니다.');
      const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = url; a.download = source === 'demo' ? 'cosmos-example.json' : 'cosmos-my-notes.json'; a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000); return true;
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); return false; }
  }, [source]);
  return { graph, error, loading, source, refresh, importFiles, exportNotes, showDemo, staticSite };
}
