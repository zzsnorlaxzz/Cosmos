export type EdgeType = 'hard' | 'soft' | 'reference';
export type DepthStatus = 'confirmed' | 'cycle' | 'missing' | 'blocked' | 'invalid';
export interface Diagnostic { code: string; severity: 'error' | 'warning'; nodeId?: string; target?: string; message: string; }
export interface RawLink { target: string; type: EdgeType; evidence: string; }
export interface ParsedNote {
  id: string; title: string; aliases: string[]; relativePath: string;
  category: string; schoolLevel: string | null; grade: string | null; tags: string[];
  body: string; description: string; metadata: Record<string, unknown>;
  manualImportance: number | null; links: RawLink[]; diagnostics: Diagnostic[]; valid: boolean;
}
export interface GraphNode extends Omit<ParsedNote, 'links' | 'diagnostics' | 'valid'> {
  hardPrerequisites: string[]; softPrerequisites: string[]; references: string[];
  depth: number | null; depthStatus: DepthStatus; inDegree: number; outDegree: number;
  importance: number | null; obsidianUri: string; longestPrerequisitePath: string[];
}
export interface GraphEdge { id: string; source: string; target: string; type: EdgeType; evidence: string; }
export interface GraphData {
  nodes: GraphNode[]; edges: GraphEdge[]; diagnostics: Diagnostic[];
  analysis: { topologicalOrder: string[]; scc: string[][]; cycles: string[][]; components: string[][]; isolated: string[]; maxDepth: number; };
  updatedAt: string; timings: { readMs: number; buildMs: number; importanceMs: number | null; };
}
export interface FieldMapping {
  title: string[]; aliases: string[]; category: string[]; grade: string[]; schoolLevel: string[];
  tags: string[]; manualImportance: string[]; hardPrerequisites: string[]; softPrerequisites: string[];
  required: string[]; prerequisiteSections: string[]; hardMarkers: string[]; softMarkers: string[];
  requiredAlternatives?: Array<{ field: string; substitute: string; statusField: string; statusValue: string }>;
  schoolPrefixes: Record<string, string>;
}
export interface Filters { query: string; categories: string[]; schoolLevel: string; grade: string; maxDepth: number; edges: EdgeType[]; errorsOnly: boolean; }
