import { useCallback, useEffect, useState } from 'react';
import type { GraphData } from '../types';
export function useGraph() {
  const [graph, setGraph] = useState<GraphData | null>(null), [error, setError] = useState(''), [loading, setLoading] = useState(true);
  const load = useCallback(async (refresh = false) => {
    setLoading(true); setError('');
    try {
      const res = await fetch(refresh ? '/api/refresh' : '/api/graph', { method: refresh ? 'POST' : 'GET' });
      const data = await res.json(); if (!res.ok) throw new Error(data.error ?? '데이터를 읽지 못했습니다.');
      setGraph(data);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  return { graph, error, loading, refresh: () => load(true) };
}
