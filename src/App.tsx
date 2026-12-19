import { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { Search, SlidersHorizontal, RefreshCw, Maximize2, Settings2, ChevronDown, ArrowUpRight, ArrowUp, ArrowDown, X, Orbit, Network, CircleHelp, TriangleAlert, Check, ExternalLink, PanelLeftClose, FolderOpen, Plus, Pencil } from 'lucide-react';
import { useGraph } from './hooks/useGraph';
import { buildGradeHierarchy } from './algorithms/gradeHierarchy';
import { filterGraph, filterNeighborhood } from './graph/filter';
import NotePreview from './components/NotePreview';
import NoteIndex, { propertyText } from './components/NoteIndex';
import GraphBoundary from './components/GraphBoundary';
import DataPanel from './components/DataPanel';
import MarkdownEditor, { type ConceptEditorHandle } from './components/MarkdownEditor';
import type { EdgeType, GraphNode } from './types';
import { categoryColors as colors } from './graph/palette';
import type { GraphLayout, ViewMode } from './visualization/GraphView';
const GraphView = lazy(() => import('./visualization/GraphView'));
const edgeLabels: Record<EdgeType, string> = { hard: '직접 선수', soft: '권장 선수', reference: '일반 참조' };
const depthLabels = { confirmed: '확정', cycle: '순환', missing: '선수 누락', blocked: '선수 계층 미확정', invalid: '데이터 오류' };
function readSettings() {
  try { const s = JSON.parse(localStorage.getItem('cosmos-layout') ?? '{}'); return { spacing: Number.isFinite(s.spacing) && s.spacing >= 50 && s.spacing <= 160 ? s.spacing as number : 90, labels: s.labels !== false }; }
  catch { return { spacing: 90, labels: true }; }
}
export default function App() {
  const { graph, error, loading, refresh, source, importFiles, exportNotes, showDemo, folderName, openFolder, noteMarkdown, saveNote } = useGraph();
  const [mode, setMode] = useState<ViewMode>('2d'), [query, setQuery] = useState(''), [selectedId, setSelectedId] = useState<string | null>(null);
  const [chosenLayout, setLayout] = useState<GraphLayout | null>(null);
  const layout = chosenLayout ?? (source === 'demo' ? 'free' : 'grades');
  const gradeLayers = useMemo(() => graph ? buildGradeHierarchy(graph) : new Map(), [graph]);
  const [view, setView] = useState<'graph' | 'table' | 'list'>('graph');
  const [nearbyDepth, setNearbyDepth] = useState<number | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string[]>([]), [schoolLevel, setSchoolLevel] = useState(''), [grade, setGrade] = useState('');
  const [maxDepth, setMaxDepth] = useState(10000), [edgeTypes, setEdgeTypes] = useState<EdgeType[]>(['hard', 'soft']), [errorsOnly, setErrorsOnly] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false), [diagnosticsOpen, setDiagnosticsOpen] = useState(false), [leftOpen, setLeftOpen] = useState(() => !window.matchMedia('(max-width: 850px)').matches);
  const [dataOpen, setDataOpen] = useState(false);
  const [editing, setEditing] = useState<{ path: string | null; markdown?: string; focusHierarchy?: boolean } | null>(null);
  const [graphPicking, setGraphPicking] = useState(false);
  const editor = useRef<ConceptEditorHandle>(null);
  const [settings, setSettings] = useState(readSettings), [notice, setNotice] = useState('');
  const [preview, setPreview] = useState(false);
  const categories = useMemo(() => [...new Set(graph?.nodes.map(n => n.category) ?? [])].sort((a, b) => a.localeCompare(b, 'ko')), [graph]);
  const schools = useMemo(() => [...new Set(graph?.nodes.flatMap(n => n.schoolLevel ? [n.schoolLevel] : []) ?? [])].sort(), [graph]);
  const grades = useMemo(() => [...new Set(graph?.nodes.flatMap(n => n.grade ? [n.grade] : []) ?? [])].sort((a,b) => a.localeCompare(b, 'ko')), [graph]);
  const filtered = useMemo(() => graph ? filterGraph(graph, { query: '', categories: categoryFilter, schoolLevel, grade, maxDepth, edges: edgeTypes, errorsOnly }) : { nodes: [], edges: [] }, [graph, categoryFilter, schoolLevel, grade, maxDepth, edgeTypes, errorsOnly]);
  const showingNearby = nearbyDepth !== null && !!selectedId && !graphPicking;
  const visible = useMemo(() => nearbyDepth !== null && selectedId && !graphPicking
    ? filterNeighborhood(filtered, selectedId, nearbyDepth) : filtered, [filtered, graphPicking, nearbyDepth, selectedId]);
  const searchResults = useMemo(() => query.trim() ? graph?.nodes.filter(n => [n.title, ...n.aliases, n.relativePath].some(v => v.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))).slice(0, 12) ?? [] : [], [query, graph]);
  const refreshLabel = source === 'folder' ? '작업 폴더 새로고침' : 'Vault 새로고침';
  const selected = graph?.nodes.find(n => n.id === selectedId);
  const canEdit = !!graph && source !== 'local';
  const nodeMap = useMemo(() => new Map(graph?.nodes.map(n => [n.id, n]) ?? []), [graph]);
  const diagnostics = graph?.diagnostics ?? [];
  const categoryCount = useMemo(() => Object.fromEntries(categories.map(c => [c, graph?.nodes.filter(n => n.category === c).length ?? 0])), [graph, categories]);
  const foundations = useMemo(() => graph?.nodes.filter(n => n.depth === 0).sort((a,b) => b.outDegree - a.outDegree).slice(0, 5) ?? [], [graph]);
  function select(id: string) { setSelectedId(id); setPreview(false); setNotice(''); }
  function editSelected(focusHierarchy = false) {
    if (!selected) return;
    const markdown = noteMarkdown(selected.relativePath);
    if (markdown !== undefined) setEditing({ path: selected.relativePath, markdown, focusHierarchy });
  }
  function resetFilters() { setCategoryFilter([]); setSchoolLevel(''); setGrade(''); setMaxDepth(10000); setErrorsOnly(false); setEdgeTypes(['hard', 'soft']); }
  function navigate(target: string) {
    let clean = target.split('#')[0].split('|')[0].replace(/\\/g, '/').normalize('NFC');
    try { clean = decodeURIComponent(clean); } catch { /* Invalid URI remains unmatched. */ }
    clean = clean.replace(/\.md$/i, '');
    const norm = (value: string) => { const parts: string[] = []; for (const part of value.split('/')) { if (part === '..') parts.pop(); else if (part && part !== '.') parts.push(part); } return parts.join('/').toLocaleLowerCase(); };
    const relative = selected ? norm(`${selected.relativePath.split('/').slice(0, -1).join('/')}/${clean}`) : norm(clean);
    let candidates = graph?.nodes.filter(n => norm(n.id.replace(/\.md$/i, '')) === relative) ?? [];
    if (!candidates.length) candidates = graph?.nodes.filter(n => norm(n.id.replace(/\.md$/i, '')) === norm(clean)) ?? [];
    if (!candidates.length && !clean.includes('/')) candidates = graph?.nodes.filter(n => n.title.toLocaleLowerCase() === clean.toLocaleLowerCase() || n.aliases.some(a => a.toLocaleLowerCase() === clean.toLocaleLowerCase())) ?? [];
    if (candidates.length === 1) select(candidates[0].id); else setNotice(candidates.length ? '동일 이름의 노트가 여럿입니다. 검색에서 경로를 확인하세요.' : '연결 대상 노트를 찾을 수 없습니다.');
  }
  function saveSettings(next: typeof settings) { setSettings(next); try { localStorage.setItem('cosmos-layout', JSON.stringify(next)); } catch { setNotice('브라우저에서 설정 저장을 허용하지 않았습니다.'); } }
  const linksList = (ids: string[], empty: string) => ids.length ? <div className="relation-list">{ids.map(id => <button key={id} onClick={() => select(id)}><span className="small-dot" style={{ background: colors[categories.indexOf(nodeMap.get(id)?.category ?? '') % colors.length] }}/><span>{nodeMap.get(id)?.title ?? id}</span><ArrowUpRight size={13}/></button>)}</div> : <p className="relation-empty">{empty}</p>;
  return <div className="app-shell">
    <header className="topbar"><a className="brand" href={import.meta.env.BASE_URL} aria-label="Cosmos 홈"><div className="brand-symbol"><Orbit size={27} strokeWidth={1.3}/></div><span>COSMOS<small>OF LEARNING</small></span></a><span className="app-divider"/><span className="app-name">Graph Explorer <span className="version">MVP</span></span>
      <div className="search-wrap"><Search size={16}/><input aria-label="노드 검색" placeholder="개념을 검색하세요…" value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') setQuery(''); if (e.key === 'Enter' && searchResults.length) { select(searchResults[0].id); setQuery(''); } }}/><kbd>↵</kbd>
        {query.trim() && <div className="search-results">{searchResults.length ? searchResults.map(n => <button key={n.id} onClick={() => { select(n.id); setQuery(''); }}><span>{n.title}<small>{n.relativePath}</small></span><ArrowUpRight size={14}/></button>) : <p>검색 결과가 없습니다.</p>}</div>}
      </div>
      <div className="view-switch" aria-label="차원 선택"><button className={mode === '2d' ? 'active' : ''} onClick={() => setMode('2d')} aria-pressed={mode === '2d'}>2D</button><button className={mode === '3d' ? 'active' : ''} onClick={() => setMode('3d')} aria-pressed={mode === '3d'}>3D</button></div>
      <button className="icon-button mobile-filter" aria-label="필터 열기" onClick={() => setLeftOpen(!leftOpen)}><SlidersHorizontal size={17}/></button>
      <button className={`icon-button ${loading ? 'rotating' : ''}`} aria-label={refreshLabel} title={refreshLabel} disabled={loading || !!editing} onClick={() => void refresh()}><RefreshCw size={17}/></button>
      <button className="icon-button fullscreen-button" aria-label="전체화면" onClick={() => { const action = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); void action.catch(() => setNotice('이 브라우저에서는 전체화면을 사용할 수 없습니다.')); }}><Maximize2 size={17}/></button>
      <button className={`icon-button ${settingsOpen ? 'is-on' : ''}`} aria-label="설정" onClick={() => setSettingsOpen(!settingsOpen)}><Settings2 size={18}/></button>
    </header>
    <div className={`workspace ${leftOpen ? '' : 'left-closed'} ${graphPicking ? 'picking-connection' : ''}`}>
      <aside className="filters-panel" aria-label="필터"><div className="panel-title"><span><SlidersHorizontal size={15}/>탐색 필터</span><button className="text-button" onClick={resetFilters}>초기화</button><button className="icon-button mobile-filter" aria-label="필터 닫기" onClick={() => setLeftOpen(false)}><X size={16}/></button></div>
        <div className="filter-scroll"><div className="filter-block"><div className="section-caption">교육과정 <ChevronDown size={13}/></div><label className="field-label">학교급<select aria-label="학교급" value={schoolLevel} onChange={e => setSchoolLevel(e.target.value)}><option value="">전체 학교급</option>{schools.map(s => <option key={s}>{s}</option>)}</select></label><label className="field-label">학년 / 학년군<select aria-label="학년" value={grade} onChange={e => setGrade(e.target.value)}><option value="">전체 학년</option>{grades.map(g => <option key={g}>{g}</option>)}</select></label></div>
        <div className="filter-block categories"><div className="section-caption">범주 <span>{categories.length}</span></div><button className={`category-row all-row ${!categoryFilter.length ? 'chosen' : ''}`} onClick={() => setCategoryFilter([])}><span className="check-box">{!categoryFilter.length && <Check size={10}/>}</span><span>모든 범주</span><small>{graph?.nodes.length ?? '—'}</small></button>{categories.map((c,i) => <button className={`category-row ${categoryFilter.includes(c) ? 'chosen' : ''}`} key={c} onClick={() => setCategoryFilter(prev => prev.includes(c) ? prev.filter(v => v !== c) : [...prev, c])} aria-pressed={categoryFilter.includes(c)}><span className="check-box">{categoryFilter.includes(c) && <Check size={10}/>}</span><span className="small-dot" style={{ background: colors[i % colors.length] }}/><span className="category-name">{c.replace(/^\d+\s*/, '')}</span><small>{categoryCount[c]}</small></button>)}</div>
        <div className="filter-block"><div className="section-caption">계층 높이 <span>0 — {Math.min(maxDepth, graph?.analysis.maxDepth ?? 0)}</span></div><input aria-label="최대 계층" className="range" type="range" min="0" max={graph?.analysis.maxDepth ?? 10} value={Math.min(maxDepth, graph?.analysis.maxDepth ?? 10)} onChange={e => setMaxDepth(Number(e.target.value))}/><div className="range-labels"><span>기초</span><span>심화</span></div></div>
        <div className="filter-block"><div className="section-caption">관계 유형</div>{(['hard','soft','reference'] as EdgeType[]).map(t => <label className="edge-option" key={t}><input type="checkbox" checked={edgeTypes.includes(t)} onChange={() => setEdgeTypes(prev => prev.includes(t) ? prev.filter(v => v !== t) : [...prev,t])}/><span className={`edge-sample ${t}`}/>{edgeLabels[t]}</label>)}<label className="error-option"><input type="checkbox" checked={errorsOnly} onChange={e => setErrorsOnly(e.target.checked)}/>경고가 있는 노드만</label></div></div>
        <div className="vault-badge"><span className="live-dot"/><span>{source === 'local' ? 'LOCAL VAULT' : source === 'files' ? 'MY NOTES' : source === 'folder' ? '작업 폴더' : 'EXAMPLE'}<small>{source === 'local' ? '읽기 전용으로 연결됨' : source === 'files' ? '수정하고 파일로 내려받기' : source === 'folder' ? '기기에서 편집할 수 있음' : '실제 노트가 아닌 가상 예제'}</small></span><Check size={14}/></div>
      </aside>
      <main className="graph-stage"><div className="stage-heading">
          <h1>{view === 'graph' ? '개념 그래프' : '개념 노트'}</h1>
          <div className="graph-view-tools">
            <label>보기<select aria-label="개념 보기" value={view} disabled={!!editing} onChange={event => {
              setView(event.target.value as typeof view);
              setNearbyDepth(null);
            }}><option value="graph">그래프</option><option value="table">표</option><option value="list">목록</option></select></label>
            {view === 'graph' && <><label>배치<select aria-label="그래프 배치" value={layout} onChange={event => setLayout(event.target.value as GraphLayout)}>
              <option value="free">자유 배치</option><option value="layers">계층 배치</option><option value="grades">학년 → 선수 단계</option>
            </select></label>
            <button type="button" aria-pressed={showingNearby} disabled={!selectedId || graphPicking} title={selectedId ? '선택한 개념의 주변 관계 보기' : '개념을 선택하면 주변 그래프를 볼 수 있습니다.'}
              onClick={() => setNearbyDepth(showingNearby ? null : 1)}><Network size={14}/>주변 그래프</button>
            {showingNearby && <label>범위<select aria-label="주변 그래프 범위" value={nearbyDepth ?? 1} onChange={event => setNearbyDepth(Number(event.target.value))}>
              <option value={1}>1단계</option><option value={2}>2단계</option><option value={3}>3단계</option>
            </select></label>}</>}
          </div>
        </div>
        <div className="source-toolbar"><span data-testid="data-source">{source === 'demo' ? '가상 예제 · 실제 Vault 아님' : source === 'files' ? '내 노트 · 기기 안에서만 사용' : source === 'folder' ? '작업 폴더 · ' + folderName : '내 Vault · 로컬 연결'}</span><button disabled={!!editing} onClick={() => setDataOpen(true)}><FolderOpen size={13}/>내 노트</button>{canEdit && <button disabled={loading || !!editing} onClick={() => setEditing({ path: null })}><Plus size={14}/>개념 추가</button>}</div>
        <button className="panel-toggle" aria-label="필터 패널 토글" title="필터 패널 토글" onClick={() => setLeftOpen(!leftOpen)}><PanelLeftClose size={15}/></button>
        {graphPicking && <div className="graph-pick" role="status">
          <span>그래프에서 연결할 개념을 누르세요.</span>
          <button type="button" onClick={() => setGraphPicking(false)}>취소</button>
        </div>}
        {graph && view === 'graph' && <GraphBoundary key={mode} fallback2D={() => setMode('2d')}><Suspense fallback={<div className="loading-state">그래프 렌더러를 준비하고 있습니다…</div>}><GraphView nodes={visible.nodes} edges={visible.edges} categories={categories} selectedId={selectedId} onSelect={id => {
          const node = nodeMap.get(id);
          if (graphPicking && node) editor.current?.selectGraphNode(node);
          else select(id);
        }} mode={mode} layout={layout} gradeLayers={gradeLayers} layerSpacing={settings.spacing} labels={settings.labels}/></Suspense></GraphBoundary>}
        {graph && view !== 'graph' && <NoteIndex nodes={visible.nodes} view={view} selectedId={selectedId} onSelect={select}/>}
        {!graph && <div className="loading-state">{error || '로컬 Vault를 읽고 있습니다…'}{error && <button className="primary-button" onClick={() => void refresh()}>다시 시도</button>}</div>}
        {graph && view === 'graph' && <>{layout !== 'free' && <div className="axis-hint"><ArrowUp size={14}/><span>심화</span><i/><span>기초</span></div>}<div className="canvas-bottom"><span><span className="live-dot"/> {visible.nodes.length}개 개념 표시</span><span>{mode === '3d' ? '드래그 회전 · 우클릭 이동 · 스크롤 확대' : '드래그 이동 · 스크롤 확대 · 클릭 선택'}</span></div></>}
        {selectedId && !filtered.nodes.some(n => n.id === selectedId) && <div className="graph-notice">선택한 개념이 현재 필터에서 숨겨져 있습니다. <button onClick={resetFilters}>필터 초기화</button></div>}
        {(notice || (error && graph)) && <div className="toast" role="status">{notice || error}<button aria-label="알림 닫기" onClick={() => setNotice('')}><X size={14}/></button></div>}
      </main>
      <aside className={editing ? 'details-panel editing-panel' : 'details-panel'} aria-label={editing ? '개념 편집' : '노드 정보'}>
        {editing ? <MarkdownEditor ref={editor} graphPicking={graphPicking} onGraphPicking={picking => { if (picking) setView('graph'); setGraphPicking(picking); }} focusHierarchy={editing.focusHierarchy}
          saveToFolder={source === 'folder'} initialPath={editing.path} initialMarkdown={editing.markdown} nodes={graph?.nodes ?? []} onClose={() => { setGraphPicking(false); setEditing(null); }}
          onSave={async (path, filename, markdown) => {
            const savedPath = await saveNote(path, filename, markdown);
            select(savedPath);
            return savedPath;
          }}/> : <>
        <div className="panel-title"><span><Network size={15}/>{selected ? '개념 살펴보기' : '탐색 가이드'}</span>{selected && <div className="note-header-actions">
          {canEdit && <button className="note-edit-button" disabled={loading} onClick={() => editSelected()}><Pencil size={14}/>개념 편집</button>}
          <button className="icon-button small" aria-label="선택 해제" onClick={() => { setSelectedId(null); setNearbyDepth(null); }}><X size={15}/></button>
        </div>}</div>
        <div className="details-scroll">{selected ? <>
          <div className="node-hero"><div className="eyebrow" style={{ color: colors[categories.indexOf(selected.category) % colors.length] }}>{selected.category.replace(/^\d+\s*/, '')}</div><h2 data-testid="selected-title">{selected.title}</h2><div className="chips"><span>{selected.schoolLevel ?? '학교급 미상'}</span><span>{selected.grade ?? '학년 미상'}</span>{selected.depthStatus !== 'confirmed' && <span className="warning-chip">{depthLabels[selected.depthStatus]}</span>}</div><p className="note-path">{selected.relativePath}</p></div>
          <div className="node-metrics"><div><span>계층 높이</span><strong>{selected.depth ?? '—'}<small> LEVEL</small></strong></div><div><span>직접 후속</span><strong>{selected.outDegree}<small> 개념</small></strong></div></div>
          {gradeLayers.has(selected.id) && <div className="detail-section">
            <div className="section-caption">학년 내 선수 단계 <b>{gradeLayers.get(selected.id)?.stage ?? '미확정'}</b></div>
          </div>}
          {selected.metadata && Object.keys(selected.metadata).length > 0 && <section className="detail-section" aria-labelledby="obsidian-properties">
            <h3 id="obsidian-properties" className="section-caption">Obsidian 속성</h3>
            <dl className="note-properties">{Object.entries(selected.metadata).map(([key, value]) =>
              <div key={key}><dt>{key}</dt><dd>{propertyText(value)}</dd></div>)}</dl>
          </section>}
          <div className="detail-section"><div className="section-caption">개념 미리보기<button className="text-button" onClick={() => setPreview(!preview)}>{preview ? '요약 보기' : '원문 보기'}</button></div>{preview ? <NotePreview node={selected} onLink={navigate}/> : <NotePreview node={{ ...selected, body: selected.description || '본문 요약이 없습니다.' }} onLink={navigate}/>}</div>
          <div className="detail-section"><div className="section-caption"><span><ArrowDown size={12}/>직접 선수 개념</span><span>{selected.hardPrerequisites.length}{canEdit && <button className="text-button" disabled={loading} onClick={() => editSelected(true)}>계층 수정</button>}</span></div>{linksList(selected.hardPrerequisites, '직접 선수 개념이 없는 기초 개념입니다.')}</div>
          <div className="detail-section"><div className="section-caption">권장 선수 개념 <span>{selected.softPrerequisites.length}</span></div>{linksList(selected.softPrerequisites, '지정된 권장 선수가 없습니다.')}</div>
          <div className="detail-section"><div className="section-caption"><span><ArrowUp size={12}/>직접 후속 개념</span><span>{selected.outDegree}</span></div>{linksList(graph?.edges.filter(e => e.type === 'hard' && e.source === selected.id).map(e => e.target) ?? [], '지정된 직접 후속 개념이 없습니다.')}</div>
          <div className="detail-section"><div className="section-caption">중요도</div><p className="muted small-copy">구조적 중요도: 미산출{selected.manualImportance !== null ? ` · 직접 지정: ${selected.manualImportance}` : ''}<br/>현재 MVP는 연결 수를 중요도로 대체하지 않습니다.</p></div>
          {diagnostics.filter(d => d.nodeId === selected.id).length > 0 && <div className="node-warnings"><TriangleAlert size={14}/><div>{diagnostics.filter(d => d.nodeId === selected.id).map((d,i) => <p key={i}>{d.message}</p>)}</div></div>}
          {selected.obsidianUri && <a className="obsidian-button" href={selected.obsidianUri}><ExternalLink size={14}/>Obsidian에서 열기<ArrowUpRight size={14}/></a>}
        </> : <>
          <div className="welcome"><div className="welcome-orbit"><Orbit size={42} strokeWidth={0.8}/><span className="orbit-star">✦</span></div><h2>개념을 선택하세요</h2><p>그래프에서 노드를 누르거나 제목을 검색하세요. 개념 설명과 선수·후속 관계를 볼 수 있습니다.</p></div>
          <div className="detail-section"><div className="section-caption">그래프 읽는 법</div><div className="guide-item"><span className="guide-number">01</span><p><strong>{layout === 'layers' ? '아래에서 위로' : '화살표 방향'}</strong><small>{layout === 'layers' ? '선수 개념에서 다음 개념으로 계층이 높아집니다.' : '선수 개념에서 후속 개념으로 이어집니다.'}</small></p></div><div className="guide-item"><span className="guide-number">02</span><p><strong>색으로 보는 범주</strong><small>같은 범주의 개념은 같은 색을 가집니다.</small></p></div><div className="guide-item"><span className="guide-number">03</span><p><strong>선으로 보는 관계</strong><small>실선은 필수, 점선은 권장 선수입니다.</small></p></div></div>
          <div className="detail-section"><div className="section-caption">기초 개념에서 시작하기 <ArrowUpRight size={13}/></div>{linksList(foundations.map(n => n.id), '표시할 기초 개념이 없습니다.')}</div>
          <div className="local-note"><CircleHelp size={15}/><p><strong>학년 → 선수 단계</strong><br/>같은 학년 안에서 필수 선수 관계를 따라 단계가 높아집니다.</p></div>
        </>}</div></>}
      </aside>
    </div>
    <footer className="statusbar"><span className="status-label"><span className="live-dot"/> {loading ? '갱신 중' : source === 'demo' ? '예제' : source === 'files' ? '내 노트' : source === 'folder' ? '작업 폴더' : 'LOCAL'} </span><span>전체 <b>{graph?.nodes.length ?? '—'}</b> 노드</span><span>표시 <b>{visible.nodes.length}</b></span><span>간선 <b>{visible.edges.length}</b> / {graph?.edges.length ?? '—'}</span><span>최대 계층 <b>{graph?.analysis.maxDepth ?? '—'}</b></span><button className={diagnostics.length ? 'diagnostics-button has-warning' : 'diagnostics-button'} onClick={() => setDiagnosticsOpen(!diagnosticsOpen)}><TriangleAlert size={12}/> 진단 <b>{diagnostics.length}</b></button><span className="updated">마지막 갱신 {graph ? new Date(graph.updatedAt).toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour12: false }) : '—'}</span><span className="read-only">{source === 'folder' ? '로컬 편집' : canEdit ? '파일로 저장' : 'READ ONLY'}</span></footer>
    {dataOpen && <DataPanel source={source} loading={loading} error={error} onClose={() => setDataOpen(false)} onOpenFolder={async () => {
      const ok = await openFolder();
      if (ok) { setSelectedId(null); setNearbyDepth(null); setQuery(''); resetFilters(); }
      return ok;
    }} onFiles={async files => { const ok = await importFiles(files); if (ok) { setSelectedId(null); setNearbyDepth(null); setQuery(''); resetFilters(); } return ok; }} onExport={exportNotes} onDemo={() => { showDemo(); setSelectedId(null); setNearbyDepth(null); resetFilters(); }}/ >}
    {settingsOpen && <section className="settings-popover" aria-label="설정 패널"><div className="panel-title"><span><Settings2 size={15}/>표시 설정</span><button className="icon-button small" aria-label="설정 닫기" onClick={() => setSettingsOpen(false)}><X size={15}/></button></div><label>계층 간격 <b>{settings.spacing}</b><input aria-label="계층 간격" type="range" min="50" max="160" value={settings.spacing} onChange={e => saveSettings({ ...settings, spacing: Number(e.target.value) })}/></label><label className="edge-option"><input type="checkbox" checked={settings.labels} onChange={e => saveSettings({ ...settings, labels: e.target.checked })}/>주요 노드 라벨 표시</label><p className="muted small-copy">설정은 이 브라우저에 저장됩니다.<br/>계층은 필터를 적용해도 유지됩니다.</p></section>}
    {diagnosticsOpen && <div className="modal-backdrop" onClick={() => setDiagnosticsOpen(false)}><section className="diagnostics-modal" role="dialog" aria-modal="true" aria-label="데이터 진단" onClick={e => e.stopPropagation()}><div className="panel-title"><span><TriangleAlert size={16}/>데이터 진단</span><button className="icon-button" aria-label="진단 닫기" onClick={() => setDiagnosticsOpen(false)}><X size={17}/></button></div><div className="diagnostic-stats"><span><b>{graph?.nodes.length ?? 0}</b> 노드</span><span><b>{graph?.edges.length ?? 0}</b> 간선</span><span><b>{graph?.analysis.cycles.length ?? 0}</b> 순환</span><span><b>{graph?.analysis.components.length ?? 0}</b> 연결 집단</span></div><p className="muted small-copy">원본 관계를 보존합니다. 항목을 누르면 해당 개념을 선택합니다.</p><div className="diagnostic-list">{diagnostics.length ? diagnostics.map((d,i) => <button key={i} onClick={() => { if (d.nodeId) select(d.nodeId); setDiagnosticsOpen(false); }}><span className={`diagnostic-marker ${d.severity}`}>!</span><span><strong>{nodeMap.get(d.nodeId ?? '')?.title ?? '그래프'}</strong><small>{d.message}</small></span><ArrowUpRight size={15}/></button>) : <p>발견된 데이터 경고가 없습니다.</p>}</div></section></div>}
  </div>;
}
