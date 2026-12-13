import type { GraphEdge, GraphNode } from '../types';

export function stronglyConnected(ids: string[], adjacency: Map<string, string[]>): string[][] {
  // Iterative Kosaraju: no recursive call-stack limit on long curricula.
  const seen = new Set<string>(), order: string[] = [], reverse = new Map(ids.map(id => [id, [] as string[]]));
  for (const [id, targets] of adjacency) for (const target of targets) reverse.get(target)!.push(id);
  for (const root of ids) {
    if (seen.has(root)) continue;
    const stack: [string, boolean][] = [[root, false]];
    while (stack.length) {
      const [id, done] = stack.pop()!;
      if (done) { order.push(id); continue; }
      if (seen.has(id)) continue;
      seen.add(id); stack.push([id, true]);
      for (const target of adjacency.get(id) ?? []) if (!seen.has(target)) stack.push([target, false]);
    }
  }
  seen.clear(); const result: string[][] = [];
  for (const root of order.reverse()) {
    if (seen.has(root)) continue;
    const component: string[] = [], stack = [root]; seen.add(root);
    while (stack.length) {
      const id = stack.pop()!; component.push(id);
      for (const target of reverse.get(id) ?? []) if (!seen.has(target)) { seen.add(target); stack.push(target); }
    }
    result.push(component);
  }
  return result;
}

export function analyzeHierarchy(nodes: GraphNode[], edges: GraphEdge[]) {
  const ids = nodes.map(n => n.id), byId = new Map(nodes.map(n => [n.id, n]));
  const adjacency = new Map(ids.map(id => [id, [] as string[]]));
  const undirected = new Map(ids.map(id => [id, new Set<string>()]));
  for (const edge of edges) {
    if (edge.type === 'hard') adjacency.get(edge.source)!.push(edge.target);
    undirected.get(edge.source)!.add(edge.target); undirected.get(edge.target)!.add(edge.source);
  }
  const scc = stronglyConnected(ids, adjacency);
  const cycles = scc.filter(group => group.length > 1 || adjacency.get(group[0])!.includes(group[0]));
  const cyclic = new Set(cycles.flat());
  for (const id of cyclic) { byId.get(id)!.depthStatus = 'cycle'; byId.get(id)!.depth = null; }
  const indegree = new Map(nodes.map(n => [n.id, n.hardPrerequisites.length]));
  const queue = nodes.filter(n => indegree.get(n.id) === 0).map(n => n.id), topologicalOrder: string[] = [];
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const id = queue[cursor], node = byId.get(id)!;
    topologicalOrder.push(id);
    const parents = node.hardPrerequisites.map(p => byId.get(p)!);
    if (node.depthStatus === 'confirmed') {
      if (parents.some(n => n.depth === null)) node.depthStatus = 'blocked';
      else {
        const parent = parents.reduce<GraphNode | null>((best, p) => !best || p.depth! > best.depth! ? p : best, null);
        node.depth = parent ? parent.depth! + 1 : 0;
        node.longestPrerequisitePath = [...(parent?.longestPrerequisitePath ?? []), id];
      }
    }
    for (const target of adjacency.get(id)!) {
      indegree.set(target, indegree.get(target)! - 1);
      if (indegree.get(target) === 0) queue.push(target);
    }
  }
  for (const node of nodes) if (node.depth === null && node.depthStatus === 'confirmed') node.depthStatus = 'blocked';
  const components: string[][] = [], seen = new Set<string>();
  for (const root of ids) {
    if (seen.has(root)) continue;
    const group: string[] = [], stack = [root]; seen.add(root);
    while (stack.length) {
      const id = stack.pop()!; group.push(id);
      for (const next of undirected.get(id)!) if (!seen.has(next)) { seen.add(next); stack.push(next); }
    }
    components.push(group);
  }
  return { topologicalOrder, scc, cycles, components, isolated: ids.filter(id => undirected.get(id)!.size === 0), maxDepth: Math.max(0, ...nodes.map(n => n.depth ?? 0)) };
}
