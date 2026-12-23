import type {
  Galaxy,
  KnowledgeNode,
  LearningState,
  MasteryStatus,
  NodeInfluenceItem,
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
  }

  // Mapa rápido de nós para garantir mesma galáxia em cada vínculo hierárquico
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  for (const node of nodes) {
    if (!node.parentId) continue;
    const parent = nodeById.get(node.parentId);
    // A influência só ocorre quando pai e filho estão diretamente conectados na mesma galáxia
    if (!parent || parent.galaxyId !== node.galaxyId) continue;
    const siblings = childrenByParent.get(parent.id) ?? [];
    siblings.push(node.id);
    childrenByParent.set(parent.id, siblings);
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
      directScore: direct.score,
      childrenScore: null,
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

  // 2) Propagação recursiva de baixo para cima (lua -> planeta -> sistema solar)
  // Apenas filhos diretamente conectados (parentId) e na mesma galáxia influenciam o pai.
  const finalMap: Record<string, NodeMastery> = {};
  const computing = new Set<string>();

  function resolveNodeMastery(nodeId: string): NodeMastery {
    if (finalMap[nodeId]) return finalMap[nodeId];
    const direct = directResults.get(nodeId)!;
    if (computing.has(nodeId)) return direct; // Proteção contra ciclos

    computing.add(nodeId);
    const directChildIds = childrenByParent.get(nodeId) ?? [];
    const childMasteries = directChildIds.map((cid) => resolveNodeMastery(cid));
    computing.delete(nodeId);

    const evaluatedChildren = childMasteries.filter((m) => m.score !== null);
    const criticalChildCount = childMasteries.reduce(
      (sum, m) => sum + (m.status === 'critical' ? 1 : 0) + m.criticalChildCount,
      0
    );
    const attentionAlert = criticalChildCount > 0;
    const childrenReviews = childMasteries.reduce((sum, m) => sum + m.totalReviews, 0);

    const currentNode = nodeById.get(nodeId)!;
    const round1 = (value: number) => Math.round(value * 10) / 10;

    if (evaluatedChildren.length === 0) {
      const influences: NodeInfluenceItem[] = [];
      if (direct.score !== null) {
        influences.push({
          nodeId: currentNode.id,
          name: currentNode.name,
          nodeType: currentNode.nodeType,
          score: direct.score,
          weightPct: 100,
          contribution: round1(direct.score),
          status: direct.status,
          color: direct.color,
          isSelf: true,
          isIncluded: true,
        });
      }
      for (const childM of childMasteries) {
        const childNode = nodeById.get(childM.nodeId);
        if (!childNode) continue;
        influences.push({
          nodeId: childNode.id,
          name: childNode.name,
          nodeType: childNode.nodeType,
          score: null,
          weightPct: 0,
          contribution: 0,
          status: childM.status,
          color: childM.color,
          isIncluded: false,
        });
      }
      influences.sort((a, b) => {
        if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1;
        return a.name.localeCompare(b.name, 'pt-BR');
      });

      const leaf: NodeMastery = {
        ...direct,
        directScore: direct.score,
        childrenScore: null,
        influences,
        totalReviews: direct.directReviewCount + childrenReviews,
        attentionAlert,
        criticalChildCount,
      };
      finalMap[nodeId] = leaf;
      return leaf;
    }

    const exactChildrenAvg =
      evaluatedChildren.reduce((sum, m) => sum + (m.score ?? 0), 0) / evaluatedChildren.length;
    const childrenScore = Math.round(exactChildrenAvg);
    const childrenAvgConfidence = Math.round(
      evaluatedChildren.reduce((sum, m) => sum + m.confidence, 0) / evaluatedChildren.length
    );

    const buildInfluences = (hasDirect: boolean): NodeInfluenceItem[] => {
      const selfWeight = hasDirect ? 0.5 : 0;
      const childrenPoolWeight = hasDirect ? 0.5 : 1;
      const childWeight = childrenPoolWeight / evaluatedChildren.length;
      const items: NodeInfluenceItem[] = [];

      if (hasDirect && direct.score !== null) {
        items.push({
          nodeId: currentNode.id,
          name: currentNode.name,
          nodeType: currentNode.nodeType,
          score: direct.score,
          weightPct: round1(selfWeight * 100),
          contribution: round1(direct.score * selfWeight),
          status: direct.status,
          color: direct.color,
          isSelf: true,
          isIncluded: true,
        });
      }

      for (const childM of childMasteries) {
        const childNode = nodeById.get(childM.nodeId);
        if (!childNode) continue;
        if (childM.score !== null) {
          items.push({
            nodeId: childNode.id,
            name: childNode.name,
            nodeType: childNode.nodeType,
            score: childM.score,
            weightPct: round1(childWeight * 100),
            contribution: round1(childM.score * childWeight),
            status: childM.status,
            color: childM.color,
            isIncluded: true,
          });
        } else {
          items.push({
            nodeId: childNode.id,
            name: childNode.name,
            nodeType: childNode.nodeType,
            score: null,
            weightPct: 0,
            contribution: 0,
            status: childM.status,
            color: childM.color,
            isIncluded: false,
          });
        }
      }

      items.sort((a, b) => {
        if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1;
        if (a.isIncluded !== b.isIncluded) return a.isIncluded ? -1 : 1;
        if (b.contribution !== a.contribution) return b.contribution - a.contribution;
        return a.name.localeCompare(b.name, 'pt-BR');
      });

      return items;
    };

    if (direct.score !== null) {
      // Nó tem revisões próprias E filhos avaliados: 50% própria nota + 50% média exata dos filhos diretos
      const blendedScore = Math.round(direct.score * 0.5 + exactChildrenAvg * 0.5);
      const blendedConfidence = Math.round(direct.confidence * 0.5 + childrenAvgConfidence * 0.5);

      // Mantém "crítico" se a própria nota direta já for crítica; caso contrário não deixa o pai vermelho só por causa de filhos
      let nextStatus = direct.status;
      if (direct.status !== 'critical') {
        if (direct.status === 'learning' && blendedScore >= 45 && blendedScore < 80) {
          nextStatus = 'learning';
        } else {
          nextStatus = blendedScore >= 80 ? 'mastered' : 'unstable';
        }
      }

      const blended: NodeMastery = {
        ...direct,
        score: blendedScore,
        directScore: direct.score,
        childrenScore,
        influences: buildInfluences(true),
        status: nextStatus,
        color: getMasteryColor(blendedScore, nextStatus),
        totalReviews: direct.directReviewCount + childrenReviews,
        confidence: blendedConfidence,
        attentionAlert,
        criticalChildCount,
      };
      finalMap[nodeId] = blended;
      return blended;
    }

    // Nó sem revisões próprias: assume 100% da média dos filhos diretos avaliados na mesma galáxia
    const propagatedStatus: MasteryStatus = childrenScore >= 80 ? 'mastered' : 'unstable';
    const propagated: NodeMastery = {
      ...direct,
      score: childrenScore,
      directScore: null,
      childrenScore,
      influences: buildInfluences(false),
      status: propagatedStatus,
      color: getMasteryColor(childrenScore, propagatedStatus),
      totalReviews: childrenReviews,
      confidence: childrenAvgConfidence,
      attentionAlert,
      criticalChildCount,
    };
    finalMap[nodeId] = propagated;
    return propagated;
  }

  for (const node of nodes) {
    resolveNodeMastery(node.id);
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
