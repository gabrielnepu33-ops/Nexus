import type {
  Galaxy,
  KnowledgeConnection,
  KnowledgeNode,
  LearningState,
  Question,
} from '../types/nexus';
import { isQuestionDue } from './fsrs';

export type NodeReviewScope = 'self' | 'direct' | 'indirect';

export interface ReviewQueueFilter {
  /** Lista de galáxias permitidas. Se omitida ou vazia com strictGalaxySelection=false, inclui todas. */
  galaxyIds?: string[];
  /** Se verdadeiro, array vazio de galaxyIds resulta em fila vazia (útil na revisão personalizada). */
  strictGalaxySelection?: boolean;
  /** Foco opcional em um único astro */
  nodeId?: string | null;
  /** Lista explícita de astros permitidos (ex.: astro selecionado + ligados diretos/indiretos) */
  nodeIds?: string[];
  /** Astro principal para priorizar no início da fila quando houver múltiplos astros ligados */
  priorityRootNodeId?: string | null;
  /** Quando verdadeiro, mantém apenas perguntas pendentes/vencidas no FSRS */
  onlyDue: boolean;
  now?: Date;
}

export interface GalaxyQuestionStats {
  galaxyId: string;
  nodeCount: number;
  totalQuestions: number;
  dueQuestions: number;
}

/**
 * Retorna os IDs dos astros alcançáveis a partir de `rootNodeId` conforme o escopo:
 * - 'self': apenas o astro selecionado
 * - 'direct': o astro selecionado + ligados diretamente na mesma galáxia (pai, filhos diretos e conexões na mesma galáxia)
 * - 'indirect': o astro selecionado + ligados direta e indiretamente, incluindo conexões pontilhadas entre galáxias
 */
export function getRelatedReviewNodeIds(
  rootNodeId: string,
  scope: NodeReviewScope,
  nodes: KnowledgeNode[],
  connections: KnowledgeConnection[]
): string[] {
  const nodeMap = new Map<string, KnowledgeNode>(nodes.map((n) => [n.id, n]));
  const rootNode = nodeMap.get(rootNodeId);
  if (!rootNode) return [];
  if (scope === 'self') return [rootNodeId];

  const adjacency = new Map<string, Set<string>>();
  const addEdge = (a: string, b: string) => {
    if (a === b || !nodeMap.has(a) || !nodeMap.has(b)) return;
    let setA = adjacency.get(a);
    if (!setA) {
      setA = new Set<string>();
      adjacency.set(a, setA);
    }
    setA.add(b);

    let setB = adjacency.get(b);
    if (!setB) {
      setB = new Set<string>();
      adjacency.set(b, setB);
    }
    setB.add(a);
  };

  for (const n of nodes) {
    if (n.parentId) {
      addEdge(n.id, n.parentId);
    }
  }
  for (const c of connections) {
    addEdge(c.sourceNodeId, c.targetNodeId);
  }

  if (scope === 'direct') {
    const directNeighbors = adjacency.get(rootNodeId);
    if (!directNeighbors) return [rootNodeId];
    const sameGalaxyDirect = Array.from(directNeighbors).filter(
      (neighborId) => nodeMap.get(neighborId)?.galaxyId === rootNode.galaxyId
    );
    return [rootNodeId, ...sameGalaxyDirect];
  }

  // BFS para coletar astros ligados direta e indiretamente em ordem de proximidade
  const visited = new Set<string>([rootNodeId]);
  const queue: string[] = [rootNodeId];
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    const neighbors = adjacency.get(current);
    if (!neighbors) continue;
    for (const nextId of neighbors) {
      if (!visited.has(nextId)) {
        visited.add(nextId);
        queue.push(nextId);
      }
    }
  }

  return queue;
}

/**
 * Filtra e ordena a fila de perguntas para revisão padrão ou personalizada por conjunto de galáxias.
 */
export function buildReviewQueue(
  questions: Question[],
  nodes: KnowledgeNode[],
  learningStates: Record<string, LearningState>,
  filter: ReviewQueueFilter
): Question[] {
  const now = filter.now ?? new Date();
  const nodeMap = new Map<string, KnowledgeNode>(nodes.map((n) => [n.id, n]));
  const galaxySet = filter.galaxyIds ? new Set(filter.galaxyIds) : null;
  const nodeSet = filter.nodeIds ? new Set(filter.nodeIds) : null;

  if (filter.strictGalaxySelection && (!galaxySet || galaxySet.size === 0)) {
    return [];
  }

  const filtered = questions.filter((q) => {
    if (nodeSet && !nodeSet.has(q.nodeId)) return false;
    if (!nodeSet && filter.nodeId && q.nodeId !== filter.nodeId) return false;
    if (galaxySet && galaxySet.size > 0) {
      const node = nodeMap.get(q.nodeId);
      if (!node || !galaxySet.has(node.galaxyId)) return false;
    }
    if (filter.onlyDue && !isQuestionDue(learningStates[q.id], now)) return false;
    return true;
  });

  // Prioriza o astro selecionado (quando indicado) e perguntas vencidas há mais tempo
  filtered.sort((a, b) => {
    if (filter.priorityRootNodeId) {
      const aRoot = a.nodeId === filter.priorityRootNodeId ? 0 : 1;
      const bRoot = b.nodeId === filter.priorityRootNodeId ? 0 : 1;
      if (aRoot !== bRoot) return aRoot - bRoot;
    }
    const da = learningStates[a.id]?.dueDate ? Date.parse(learningStates[a.id].dueDate) : 0;
    const db = learningStates[b.id]?.dueDate ? Date.parse(learningStates[b.id].dueDate) : 0;
    return da - db;
  });

  return filtered;
}

/**
 * Calcula quantidades totais e pendentes de perguntas por galáxia para a seleção personalizada.
 */
export function computeGalaxyQuestionStats(
  galaxies: Galaxy[],
  nodes: KnowledgeNode[],
  questions: Question[],
  learningStates: Record<string, LearningState>,
  now: Date = new Date()
): Record<string, GalaxyQuestionStats> {
  const nodeToGalaxy = new Map<string, string>();
  const stats: Record<string, GalaxyQuestionStats> = {};

  for (const g of galaxies) {
    stats[g.id] = {
      galaxyId: g.id,
      nodeCount: 0,
      totalQuestions: 0,
      dueQuestions: 0,
    };
  }

  for (const n of nodes) {
    nodeToGalaxy.set(n.id, n.galaxyId);
    if (stats[n.galaxyId]) {
      stats[n.galaxyId].nodeCount += 1;
    }
  }

  for (const q of questions) {
    const galId = nodeToGalaxy.get(q.nodeId);
    if (!galId || !stats[galId]) continue;
    stats[galId].totalQuestions += 1;
    if (isQuestionDue(learningStates[q.id], now)) {
      stats[galId].dueQuestions += 1;
    }
  }

  return stats;
}

export type WeekdayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type WeeklyReviewSchedule = Record<WeekdayIndex, string[]>;

/** Ordem de exibição da semana começando na segunda-feira (padrão de rotina de estudos). */
export const WEEKDAY_ORDER: WeekdayIndex[] = [1, 2, 3, 4, 5, 6, 0];

export function createEmptyWeeklySchedule(): WeeklyReviewSchedule {
  return {
    0: [],
    1: [],
    2: [],
    3: [],
    4: [],
    5: [],
    6: [],
  };
}

export function sanitizeWeeklySchedule(raw: unknown): WeeklyReviewSchedule {
  const result = createEmptyWeeklySchedule();
  if (!raw || typeof raw !== 'object') return result;
  const obj = raw as Record<string, unknown>;
  for (const day of WEEKDAY_ORDER) {
    const val = obj[String(day)];
    if (!Array.isArray(val)) continue;
    const seen = new Set<string>();
    const clean: string[] = [];
    for (const item of val) {
      if (typeof item === 'string' && item.trim() && !seen.has(item)) {
        seen.add(item);
        clean.push(item);
      }
    }
    result[day] = clean;
  }
  return result;
}

export function getScheduledGalaxiesForDay(
  schedule: WeeklyReviewSchedule,
  day: WeekdayIndex,
  validGalaxyIds?: Set<string>
): string[] {
  const list = schedule[day] ?? [];
  if (!validGalaxyIds) return [...list];
  return list.filter((id) => validGalaxyIds.has(id));
}

export function getWeekdayIndexFromDate(date: Date = new Date()): WeekdayIndex {
  return date.getDay() as WeekdayIndex;
}

