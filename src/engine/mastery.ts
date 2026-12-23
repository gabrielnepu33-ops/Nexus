import type {
  Galaxy,
  KnowledgeNode,
  LearningState,
  MasteryStatus,
  NodeMastery,
  Question,
  ReviewHistoryItem,
  ReviewRating,
} from '../types/nexus';
import { isQuestionDue } from './fsrs';

export interface MasteryMeta {
  status: MasteryStatus;
  label: string;
  glyph: string;
  color: string;
  description: string;
}

export const MASTERY_META: Record<MasteryStatus, MasteryMeta> = {
  unstudied: {
    status: 'unstudied',
    label: 'Não estudado',
    glyph: '○',
    color: '#64748B',
    description: 'Ainda não existem avaliações suficientes',
  },
  learning: {
    status: 'learning',
    label: 'Em aprendizagem',
    glyph: '◐',
    color: '#3B82F6',
    description: 'Conhecimento recém-adquirido',
  },
  critical: {
    status: 'critical',
    label: 'Crítico',
    glyph: '✖',
    color: '#EF4444',
    description: 'Dificuldades recorrentes',
  },
  unstable: {
    status: 'unstable',
    label: 'Instável',
    glyph: '▲',
    color: '#EAB308',
    description: 'Conhecimento parcialmente consolidado',
  },
  mastered: {
    status: 'mastered',
    label: 'Dominado',
    glyph: '●',
    color: '#22C55E',
    description: 'Bom desempenho consistente',
  },
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, clamped));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, clamped));
  const bl = Math.round(lerp(a & 255, b & 255, clamped));
  return `#${((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1)}`;
}

/**
 * Converte estado e pontuação de domínio em uma cor contínua e suave:
 * Vermelho (#EF4444) -> Laranja (#F97316) -> Amarelo (#EAB308) -> Verde (#22C55E).
 */
export function getMasteryColor(score: number | null, status: MasteryStatus): string {
  if (score === null || status === 'unstudied') return MASTERY_META.unstudied.color;
  if (status === 'learning') return MASTERY_META.learning.color;

  const s = Math.max(0, Math.min(100, score));
  if (s < 35) return lerpHex('#EF4444', '#F97316', s / 35);
  if (s < 60) return lerpHex('#F97316', '#EAB308', (s - 35) / 25);
  if (s < 85) return lerpHex('#EAB308', '#22C55E', (s - 60) / 25);
  return '#22C55E';
}

function ratingToQuality(rating: ReviewRating): number {
  switch (rating) {
    case 1:
      return 0;
    case 2:
      return 0.62;
    case 3:
      return 0.88;
    case 4:
      return 1.0;
  }
}

export function deriveStatusFromScore(
  score: number | null,
  directReviewCount: number,
  avgStability: number,
  hadRecentFailure: boolean
): MasteryStatus {
  if (score === null || directReviewCount === 0) return 'unstudied';
  if (score < 45) return 'critical';
  if (!hadRecentFailure && (directReviewCount < 2 || (directReviewCount < 3 && avgStability < 5))) {
    return 'learning';
  }
  if (score < 80) return 'unstable';
  return 'mastered';
}

function computeDirectScore(
  history: ReviewHistoryItem[],
  states: LearningState[],
  nowMs: number
): {
  score: number | null;
  accuracy: number | null;
  confidence: number;
  avgStability: number;
  hadRecentFailure: boolean;
  lastReviewedAt: string | null;
} {
  if (history.length === 0) {
    return {
      score: null,
      accuracy: null,
      confidence: 0,
      avgStability: 0,
      hadRecentFailure: false,
      lastReviewedAt: null,
    };
  }

  // Ordenar da mais recente para a mais antiga
  const sorted = [...history].sort((a, b) => Date.parse(b.reviewedAt) - Date.parse(a.reviewedAt));
  const lastReviewedAt = sorted[0].reviewedAt;

  let weightedSum = 0;
  let weightTotal = 0;
  let correctCount = 0;

  sorted.forEach((item, index) => {
    if (item.wasCorrect) correctCount += 1;
    const ageDays = Math.max(0, (nowMs - Date.parse(item.reviewedAt)) / (1000 * 60 * 60 * 24));
    // Combina recência temporal com decaimento por posição (mantém histórico sem apagar tudo num erro)
    const recencyWeight = Math.pow(0.82, index) * (1 / (1 + ageDays * 0.025));
    const quality = ratingToQuality(item.rating);
    weightedSum += quality * recencyWeight;
    weightTotal += recencyWeight;
  });

  const weightedQuality = weightTotal > 0 ? weightedSum / weightTotal : 0;
  const accuracy = Math.round((correctCount / sorted.length) * 100);

  const validStates = states.filter((s) => s.lastReviewedAt !== null);
  const avgStability =
    validStates.length > 0
      ? validStates.reduce((acc, s) => acc + s.stability, 0) / validStates.length
      : 0;

  // Confiança cresce com repetições e estabilidade FSRS
  const repConfidence = Math.min(1, sorted.length / 5);
  const stabilityConfidence = Math.min(1, avgStability / 14);
  const confidence = Math.round((repConfidence * 0.6 + stabilityConfidence * 0.4) * 100);

  // Bônus sutil para estabilidade consolidada sem inflar artificialmente notas baixas
  const rawScore = weightedQuality * 92 + Math.min(8, (avgStability / 12) * 8);
  const score = Math.round(Math.max(0, Math.min(100, rawScore)));
  const hadRecentFailure = sorted.slice(0, 2).some((r) => r.rating === 1);

  return {
    score,
    accuracy,
    confidence,
    avgStability,
    hadRecentFailure,
    lastReviewedAt,
  };
}

/**
 * Calcula o domínio de todos os nós com propagação não-destrutiva:
 * - Erros afetam diretamente o tópico avaliado
 * - Irmãos nunca são penalizados automaticamente
 * - Nós superiores recebem apenas alerta de atenção caso algum subtópico esteja crítico
 * - Tópicos sem avaliações continuam como não estudados
 */
export function computeAllNodeMasteries(
  nodes: KnowledgeNode[],
  questions: Question[],
  reviewHistory: ReviewHistoryItem[],
  learningStates: Record<string, LearningState>,
  now: Date = new Date()
): Record<string, NodeMastery> {
  const nowMs = now.getTime();
  const questionsByNode = new Map<string, Question[]>();
  const historyByNode = new Map<string, ReviewHistoryItem[]>();
  const childrenByParent = new Map<string, string[]>();

  for (const node of nodes) {
    questionsByNode.set(node.id, []);
    historyByNode.set(node.id, []);
    if (node.parentId) {
      const siblings = childrenByParent.get(node.parentId) ?? [];
      siblings.push(node.id);
      childrenByParent.set(node.parentId, siblings);
    }
  }

  for (const q of questions) {
    const list = questionsByNode.get(q.nodeId);
    if (list) list.push(q);
  }

  for (const item of reviewHistory) {
    const list = historyByNode.get(item.nodeId);
    if (list) list.push(item);
  }

  const directResults = new Map<string, NodeMastery>();

  // 1) Cálculo individual direto de cada nó
  for (const node of nodes) {
    const nodeQuestions = questionsByNode.get(node.id) ?? [];
    const nodeHistory = historyByNode.get(node.id) ?? [];
    const nodeStates = nodeQuestions
      .map((q) => learningStates[q.id])
      .filter((s): s is LearningState => Boolean(s));

    const dueDates = nodeQuestions
      .map((q) => learningStates[q.id]?.dueDate)
      .filter((d): d is string => Boolean(d))
      .sort((a, b) => Date.parse(a) - Date.parse(b));

    const dueCount = nodeQuestions.filter((q) => isQuestionDue(learningStates[q.id], now)).length;
    const direct = computeDirectScore(nodeHistory, nodeStates, nowMs);
    const status = deriveStatusFromScore(
      direct.score,
      nodeHistory.length,
      direct.avgStability,
      direct.hadRecentFailure
    );

    directResults.set(node.id, {
      nodeId: node.id,
      score: direct.score,
      status,
      color: getMasteryColor(direct.score, status),
      directReviewCount: nodeHistory.length,
      totalReviews: nodeHistory.length,
      accuracy: direct.accuracy,
      confidence: direct.confidence,
      questionCount: nodeQuestions.length,
      dueCount,
      lastReviewedAt: direct.lastReviewedAt,
      nextDueAt: dueDates[0] ?? null,
      attentionAlert: false,
      criticalChildCount: 0,
      updatedAt: now.toISOString(),
    });
  }

  // 2) Propagação suave de baixo para cima (sem penalizar irmãos nem deixar a galáxia vermelha)
  const finalMap: Record<string, NodeMastery> = {};
  const visiting = new Set<string>();

  function getDescendants(nodeId: string): string[] {
    if (visiting.has(nodeId)) return [];
    visiting.add(nodeId);
    const children = childrenByParent.get(nodeId) ?? [];
    const all: string[] = [];
    for (const childId of children) {
      all.push(childId, ...getDescendants(childId));
    }
    visiting.delete(nodeId);
    return all;
  }

  for (const node of nodes) {
    const direct = directResults.get(node.id)!;
    const descendants = getDescendants(node.id);
    const criticalDescendants = descendants.filter((id) => directResults.get(id)?.status === 'critical');
    const attentionAlert = criticalDescendants.length > 0;

    if (direct.directReviewCount > 0) {
      // Nó tem suas próprias avaliações: mantém sua nota direta e sinaliza atenção se houver filho crítico
      finalMap[node.id] = {
        ...direct,
        attentionAlert,
        criticalChildCount: criticalDescendants.length,
      };
      continue;
    }

    // Se o nó pai não foi diretamente avaliado, mas tem descendentes avaliados, exibe média ponderada suave
    const evaluatedDesc = descendants
      .map((id) => directResults.get(id))
      .filter((m): m is NodeMastery => Boolean(m && m.score !== null));

    if (evaluatedDesc.length > 0) {
      const avgScore = Math.round(
        evaluatedDesc.reduce((sum, m) => sum + (m.score ?? 0), 0) / evaluatedDesc.length
      );
      const totalReviews = evaluatedDesc.reduce((sum, m) => sum + m.directReviewCount, 0);
      const avgConfidence = Math.round(
        evaluatedDesc.reduce((sum, m) => sum + m.confidence, 0) / evaluatedDesc.length
      );
      // Nunca propaga "crítico" vermelho automaticamente para o pai inteiro a partir de um único filho
      const propagatedStatus: MasteryStatus =
        avgScore < 45 ? 'unstable' : avgScore < 80 ? 'unstable' : 'mastered';

      finalMap[node.id] = {
        ...direct,
        score: avgScore,
        status: propagatedStatus,
        color: getMasteryColor(avgScore, propagatedStatus),
        totalReviews,
        confidence: avgConfidence,
        attentionAlert,
        criticalChildCount: criticalDescendants.length,
      };
    } else {
      finalMap[node.id] = {
        ...direct,
        attentionAlert,
        criticalChildCount: criticalDescendants.length,
      };
    }
  }

  return finalMap;
}

export interface GalaxyMasterySummary {
  galaxyId: string;
  nodeCount: number;
  evaluatedNodeCount: number;
  averageScore: number | null;
  status: MasteryStatus;
  color: string;
  attentionAlert: boolean;
  criticalCount: number;
  unstableCount: number;
  learningCount: number;
  masteredCount: number;
  unstudiedCount: number;
  dueCount: number;
}

export function computeGalaxyMasteries(
  galaxies: Galaxy[],
  nodes: KnowledgeNode[],
  masteries: Record<string, NodeMastery>
): Record<string, GalaxyMasterySummary> {
  const result: Record<string, GalaxyMasterySummary> = {};

  for (const galaxy of galaxies) {
    const galaxyNodes = nodes.filter((n) => n.galaxyId === galaxy.id);
    const nodeMasteries = galaxyNodes.map((n) => masteries[n.id]).filter(Boolean);
    const evaluated = nodeMasteries.filter((m) => m.score !== null);

    const criticalCount = nodeMasteries.filter((m) => m.status === 'critical').length;
    const unstableCount = nodeMasteries.filter((m) => m.status === 'unstable').length;
    const learningCount = nodeMasteries.filter((m) => m.status === 'learning').length;
    const masteredCount = nodeMasteries.filter((m) => m.status === 'mastered').length;
    const unstudiedCount = nodeMasteries.filter((m) => m.status === 'unstudied').length;
    const dueCount = nodeMasteries.reduce((sum, m) => sum + m.dueCount, 0);

    const averageScore =
      evaluated.length > 0
        ? Math.round(evaluated.reduce((sum, m) => sum + (m.score ?? 0), 0) / evaluated.length)
        : null;

    const status: MasteryStatus =
      averageScore === null
        ? 'unstudied'
        : averageScore >= 80
          ? 'mastered'
          : averageScore >= 45
            ? 'unstable'
            : 'unstable'; // Mantém galáxia em alerta, nunca inteiramente vermelha por um único erro

    result[galaxy.id] = {
      galaxyId: galaxy.id,
      nodeCount: galaxyNodes.length,
      evaluatedNodeCount: evaluated.length,
      averageScore,
      status,
      color: averageScore === null ? MASTERY_META.unstudied.color : getMasteryColor(averageScore, status),
      attentionAlert: criticalCount > 0,
      criticalCount,
      unstableCount,
      learningCount,
      masteredCount,
      unstudiedCount,
      dueCount,
    };
  }

  return result;
}

export interface TimelinePoint {
  dateKey: string;
  label: string;
  reviews: number;
  accuracy: number;
}

export function computeRetentionTimeline(reviewHistory: ReviewHistoryItem[], days = 14, now: Date = new Date()): TimelinePoint[] {
  const buckets = new Map<string, { reviews: number; correct: number; label: string }>();
  const dayFormatter = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    buckets.set(key, { reviews: 0, correct: 0, label: dayFormatter.format(d) });
  }

  for (const item of reviewHistory) {
    const key = item.reviewedAt.slice(0, 10);
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.reviews += 1;
      if (item.wasCorrect) bucket.correct += 1;
    }
  }

  return Array.from(buckets.entries()).map(([dateKey, value]) => ({
    dateKey,
    label: value.label,
    reviews: value.reviews,
    accuracy: value.reviews > 0 ? Math.round((value.correct / value.reviews) * 100) : 0,
  }));
}
