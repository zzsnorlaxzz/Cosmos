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

export function filterNeighborhood(
  graph: Pick<GraphData, 'nodes' | 'edges'>,
  root: string,
  depth: number,
) {
  if (!graph.nodes.some(node => node.id === root)) return { nodes: [], edges: [] };
  const neighbors = new Map<string, string[]>();
  function addNeighbor(source: string, target: string) {
    const list = neighbors.get(source);
    if (list) list.push(target);
    else neighbors.set(source, [target]);
  }
  for (const { source, target } of graph.edges) {
    addNeighbor(source, target);
    if (source !== target) addNeighbor(target, source);
  }
  const included = new Set([root]);
  let frontier = [root];
  for (let step = 0; step < depth && frontier.length; step++) {
    const next: string[] = [];
    for (const id of frontier) for (const neighbor of neighbors.get(id) ?? []) {
      if (!included.has(neighbor)) {
        included.add(neighbor);
        next.push(neighbor);
      }
    }
    frontier = next;
  }
  return {
    nodes: graph.nodes.filter(node => included.has(node.id)),
    edges: graph.edges.filter(edge => included.has(edge.source) && included.has(edge.target)),
  };
}
