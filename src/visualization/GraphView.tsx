import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import ForceGraph2D, { type ForceGraphMethods as Methods2D } from 'react-force-graph-2d';
import ForceGraph3D, { type ForceGraphMethods as Methods3D } from 'react-force-graph-3d';
import { forceCollide } from 'd3-force-3d';
import * as THREE from 'three';
import SpriteText from 'three-spritetext';
import type { GraphNode, GraphEdge } from '../types';
import { Expand, Pause, Play, RotateCcw } from 'lucide-react';

import { categoryColors, graphColors } from '../graph/palette';

export type ViewMode = '3d' | '2d';
export type GraphLayout = 'free' | 'layers';
type EdgeAttrs = Omit<GraphEdge, 'source' | 'target'>;
type RenderNode = GraphNode & { x?: number; y?: number; z?: number; fy?: number };
interface Props { nodes: GraphNode[]; edges: GraphEdge[]; categories: string[]; selectedId: string | null; onSelect: (id: string) => void; mode: ViewMode; layout: GraphLayout; layerSpacing: number; labels: boolean; }
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
export default function GraphView({ nodes, edges, categories, selectedId, onSelect, mode, layout, layerSpacing, labels }: Props) {
  const container = useRef<HTMLDivElement>(null), ref2 = useRef<Methods2D<GraphNode, EdgeAttrs> | undefined>(undefined), ref3 = useRef<Methods3D<GraphNode, EdgeAttrs> | undefined>(undefined);
  const [size, setSize] = useState({ width: 800, height: 600 }), [paused, setPaused] = useState(false);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(container.current!); return () => observer.disconnect();
  }, []);
  const data = useMemo(() => {
    const layers = new Map<number | null, GraphNode[]>();
    for (const node of nodes) layers.set(node.depth, [...layers.get(node.depth) ?? [], node]);
    const placed: RenderNode[] = nodes.map((n, index) => {
      if (layout === 'free') {
        const radius = Math.sqrt(index) * 30;
        const angle = index * 2.3999632297;
        return { ...n, x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, z: mode === '3d' ? index % 7 * 14 : 0 };
      }
      const group = layers.get(n.depth)!, idx = group.findIndex(a => a.id === n.id);
      const cat = categories.indexOf(n.category), y = n.depth === null ? -layerSpacing * 1.8 : n.depth * layerSpacing;
      return { ...n, x: mode === '2d' ? (idx - (group.length - 1) / 2) * 48 : (cat % 5 - 2) * 110 + (idx % 4) * 19,
        y: mode === '2d' ? -y : y, fy: mode === '2d' ? -y : y, z: (Math.floor(cat / 5) - 1.5) * 95 + (idx % 5) * 17 };
    });
    return { nodes: placed, links: edges.map(({ source, target, ...e }) => ({ ...e, source, target })) };
  }, [nodes, edges, mode, layout, layerSpacing, categories]);
  const color = useCallback((n: GraphNode) => n.depthStatus === 'confirmed' ? categoryColors[Math.max(0, categories.indexOf(n.category)) % categoryColors.length] : graphColors.warning, [categories]);
  const focusEdges = useMemo(() => new Set(edges.filter(e => e.source === selectedId || e.target === selectedId).map(e => e.id)), [edges, selectedId]);
  const edgeColor = useCallback((e: EdgeAttrs) => selectedId && focusEdges.has(e.id) ? graphColors.selection : graphColors[e.type], [focusEdges, selectedId]);
  const fit = useCallback(() => {
    if (mode === '2d') ref2.current?.zoomToFit(500, size.width < 600 ? 165 : 140);
    else if (ref3.current && data.nodes.length) {
      // Fit actual node coordinates. Custom world-space dashed lines must not
      // influence the library's object-geometry bounding box.
      const points = data.nodes.filter(n => Number.isFinite(n.x) && Number.isFinite(n.y) && Number.isFinite(n.z)).map(n => new THREE.Vector3(n.x!, n.y!, n.z!));
      if (!points.length) return;
      const sphere = new THREE.Box3().setFromPoints(points).getBoundingSphere(new THREE.Sphere());
      const camera = ref3.current.camera() as THREE.PerspectiveCamera;
      const vertical = camera.fov * Math.PI / 360;
      const horizontal = Math.atan(Math.tan(vertical) * size.width / Math.max(1, size.height));
      const distance = Math.max(350, sphere.radius / Math.sin(Math.min(vertical, horizontal)) * 1.2);
      const direction = new THREE.Vector3(); camera.getWorldDirection(direction).negate();
      const position = sphere.center.clone().add(direction.multiplyScalar(distance));
      ref3.current.cameraPosition(position, sphere.center, 700);
    }
  }, [mode, data, size]);
  useEffect(() => {
    const instance = mode === '2d' ? ref2.current : ref3.current;
    instance?.d3Force('charge')?.strength(layout === 'free' ? -115 : -65);
    instance?.d3Force('link')?.distance(layout === 'free' ? 78 : 50).strength((e: EdgeAttrs) => e.type === 'hard' ? 0.24 : e.type === 'soft' ? 0.06 : 0.015);
    instance?.d3Force('collision', forceCollide(18));
    instance?.d3ReheatSimulation(); setPaused(false);
    if (mode === '3d' && ref3.current) {
      const middle = layout === 'layers' ? Math.max(0, ...nodes.map(n => n.depth ?? 0)) * layerSpacing / 2 : 0;
      ref3.current.cameraPosition({ x: 650, y: middle + 120, z: 1500 }, { x: 0, y: middle, z: 0 }, 0);
    }
    const timer = window.setTimeout(fit, 1000); return () => window.clearTimeout(timer);
  }, [data, mode, fit, layout, layerSpacing, nodes]);
  useEffect(() => {
    if (!selectedId) return;
    const timer = window.setTimeout(() => {
      const node = data.nodes.find(n => n.id === selectedId); if (!node) return;
      if (mode === '2d') ref2.current?.centerAt(node.x, node.y, 600);
      else ref3.current?.cameraPosition({ x: (node.x ?? 0) + 180, y: (node.y ?? 0) + 80, z: (node.z ?? 0) + 420 }, { x: node.x ?? 0, y: node.y ?? 0, z: node.z ?? 0 }, 650);
    }, 1150);
    return () => window.clearTimeout(timer);
  }, [selectedId, mode, data]);
  const customNode = useCallback((n: GraphNode) => {
    const group = new THREE.Group();
    if (labels && (n.id === selectedId || n.outDegree >= 3 || nodes.length < 35)) {
      const label = new SpriteText(n.title, n.id === selectedId ? 12 : 8, n.id === selectedId ? graphColors.selection : graphColors.label);
      label.position.y = 14; label.fontFace = 'Malgun Gothic, sans-serif'; label.backgroundColor = graphColors.background; label.padding = 2; label.borderRadius = 2; group.add(label);
    }
    if (n.id === selectedId) group.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 12), new THREE.MeshBasicMaterial({ color: graphColors.selection, wireframe: true, transparent: true, opacity: 0.7 })));
    return group;
  }, [labels, nodes.length, selectedId]);
  const customLink = useCallback((e: EdgeAttrs) => {
    const material = e.type === 'soft' ? new THREE.LineDashedMaterial({ color: edgeColor(e).slice(0, 7), dashSize: 5, gapSize: 4, transparent: true, opacity: selectedId && focusEdges.has(e.id) ? 0.9 : 0.34 }) : new THREE.LineBasicMaterial({ color: edgeColor(e).slice(0, 7), transparent: true, opacity: e.type === 'reference' ? 0.12 : selectedId && focusEdges.has(e.id) ? 0.9 : 0.4 });
    return new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), material);
  }, [edgeColor, focusEdges, selectedId]);
  function togglePause() {
    const instance = mode === '2d' ? ref2.current : ref3.current;
    if (paused) { instance?.resumeAnimation(); instance?.d3ReheatSimulation(); } else instance?.pauseAnimation();
    setPaused(!paused);
  }
  const common = { graphData: data, width: size.width, height: size.height, backgroundColor: graphColors.background, nodeColor: color,
    nodeVal: 2, nodeRelSize: 4, nodeLabel: (n: GraphNode) => esc(n.title), linkLabel: (e: EdgeAttrs) => e.type,
    linkColor: edgeColor, linkDirectionalArrowLength: 3.8, linkDirectionalArrowRelPos: 0.88,
    d3VelocityDecay: 0.3, cooldownTicks: 140, onNodeClick: (n: GraphNode) => onSelect(n.id), onEngineStop: () => { if (!selectedId) fit(); },
    onNodeDrag: layout === 'free' ? undefined : (n: RenderNode) => { const y = n.depth === null ? -layerSpacing * 1.8 : n.depth * layerSpacing; n.y = n.fy = mode === '2d' ? -y : y; },
    onNodeDragEnd: layout === 'free' ? undefined : (n: RenderNode) => { const y = n.depth === null ? -layerSpacing * 1.8 : n.depth * layerSpacing; n.fy = mode === '2d' ? -y : y; },
  };
  return <div className="graph-canvas" ref={container} data-testid="graph-canvas" data-mode={mode} data-layout={layout} data-node-count={nodes.length}>
    {nodes.length > 0 && (mode === '3d' ? <ForceGraph3D<GraphNode, EdgeAttrs> {...common} ref={ref3} showNavInfo={false} nodeOpacity={0.95} nodeThreeObject={customNode} nodeThreeObjectExtend linkThreeObject={customLink} linkPositionUpdate={(object, { start, end }) => {
      const line = object as THREE.Line; const p = line.geometry.getAttribute('position') as THREE.BufferAttribute;
      p.setXYZ(0, start.x, start.y, start.z); p.setXYZ(1, end.x, end.y, end.z); p.needsUpdate = true; line.computeLineDistances(); line.geometry.computeBoundingSphere(); return true;
    }} /> : <ForceGraph2D<GraphNode, EdgeAttrs> {...common} ref={ref2} linkWidth={0.8} linkLineDash={e => e.type === 'soft' ? [4, 4] : []} onZoom={t => setZoom(t.k)} nodeCanvasObjectMode={() => 'after'} nodeCanvasObject={(n, ctx, scale) => {
      if (n.id === selectedId) { ctx.beginPath(); ctx.arc(n.x!, n.y!, 10, 0, Math.PI * 2); ctx.strokeStyle = graphColors.selection; ctx.lineWidth = 1.5 / scale; ctx.stroke(); }
      if (labels && (n.id === selectedId || n.outDegree >= 3 || zoom > 1.4 || nodes.length < 35)) { ctx.font = `${11 / scale}px Malgun Gothic, sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = n.id === selectedId ? graphColors.selection : graphColors.label; ctx.fillText(n.title, n.x!, n.y! + 6 + 10 / scale); }
    }} />)}
    {!nodes.length && <div className="empty-graph"><span>∅</span><h3>조건에 맞는 개념이 없습니다</h3><p>검색어나 필터를 조정해 보세요.</p></div>}
    <div className="graph-controls"><button title="전체 보기" aria-label="전체 보기" onClick={fit}><Expand size={17}/></button><button title={paused ? '물리 재실행' : '물리 정지'} aria-label={paused ? '물리 재실행' : '물리 정지'} onClick={togglePause}>{paused ? <Play size={17}/> : <Pause size={17}/>}</button><button title="배치 재실행" aria-label="배치 재실행" onClick={() => { const fg = mode === '2d' ? ref2.current : ref3.current; fg?.resumeAnimation(); fg?.d3ReheatSimulation(); setPaused(false); fit(); }}><RotateCcw size={17}/></button></div>
  </div>;
}
