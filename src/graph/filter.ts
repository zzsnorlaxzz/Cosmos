import type { GraphData, Filters } from '../types';
export function filterGraph(graph: GraphData, filters: Filters) {
  const errorIds = new Set(graph.diagnostics.map(d => d.nodeId));
  const query = filters.query.toLocaleLowerCase();
  const nodes = graph.nodes.filter(n =>
    (!query || [n.title, ...n.aliases, n.relativePath].some(t => t.toLocaleLowerCase().includes(query))) &&
    (!filters.categories.length || filters.categories.includes(n.category)) &&
    (!filters.schoolLevel || n.schoolLevel === filters.schoolLevel) &&
    (!filters.grade || n.grade === filters.grade) &&
    (n.depth === null || n.depth <= filters.maxDepth) &&
    (!filters.errorsOnly || errorIds.has(n.id))
  );
  const ids = new Set(nodes.map(n => n.id));
  return { nodes, edges: graph.edges.filter(e => ids.has(e.source) && ids.has(e.target) && filters.edges.includes(e.type)) };
}
