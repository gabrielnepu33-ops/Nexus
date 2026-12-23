import test from 'node:test';
import assert from 'node:assert/strict';
import type { KnowledgeNode, LearningState, Question, ReviewHistoryItem } from '../types/nexus';
import { computeAllNodeMasteries, getMasteryColor } from './mastery';
import { scheduleReview } from './fsrs';

const BASE_TIME = new Date('2026-06-15T12:00:00Z');

function makeNode(id: string, parentId: string | null, name: string): KnowledgeNode {
  return {
    id,
    galaxyId: 'g1',
    parentId,
    name,
    description: '',
    nodeType: parentId ? 'planet' : 'system',
    category: 'Teste',
    tags: [],
    positionX: 0,
    positionY: 0,
    createdAt: BASE_TIME.toISOString(),
    updatedAt: BASE_TIME.toISOString(),
  };
}

test('erro em um subtópico não penaliza irmãos nem torna o pai inteiro crítico', () => {
  const nodes = [
    makeNode('parent', null, 'Genética'),
    makeNode('sib_ok', 'parent', 'DNA'),
    makeNode('sib_bad', 'parent', 'Transcrição'),
    makeNode('sib_empty', 'parent', 'Epigenética'),
  ];

  const questions: Question[] = [
    { id: 'q1', nodeId: 'sib_ok', questionText: '?', answerText: '!', questionType: 'open', difficulty: 1, createdAt: BASE_TIME.toISOString() },
    { id: 'q2', nodeId: 'sib_bad', questionText: '?', answerText: '!', questionType: 'open', difficulty: 2, createdAt: BASE_TIME.toISOString() },
  ];

  const history: ReviewHistoryItem[] = [];
  const states: Record<string, LearningState> = {};

  for (let i = 0; i < 4; i++) {
    const t = new Date(BASE_TIME.getTime() - (10 - i * 2) * 86400_000);
    states.q1 = scheduleReview(states.q1, 'q1', 4, t);
    history.push({ id: `ok_${i}`, questionId: 'q1', nodeId: 'sib_ok', rating: 4, wasCorrect: true, responseTimeMs: 3000, reviewedAt: t.toISOString() });

    states.q2 = scheduleReview(states.q2, 'q2', 1, t);
    history.push({ id: `bad_${i}`, questionId: 'q2', nodeId: 'sib_bad', rating: 1, wasCorrect: false, responseTimeMs: 5000, reviewedAt: t.toISOString() });
  }

  const masteries = computeAllNodeMasteries(nodes, questions, history, states, BASE_TIME);

  // Irmão bom continua dominado
  assert.equal(masteries.sib_ok.status, 'mastered');
  assert.ok((masteries.sib_ok.score ?? 0) >= 85);

  // Filho com erros vira crítico
  assert.equal(masteries.sib_bad.status, 'critical');
  assert.ok((masteries.sib_bad.score ?? 100) < 40);

  // Irmão sem revisões permanece não estudado
  assert.equal(masteries.sib_empty.status, 'unstudied');
  assert.equal(masteries.sib_empty.score, null);

  // Pai recebe alerta de atenção, mas NÃO vira crítico vermelho automaticamente
  assert.equal(masteries.parent.attentionAlert, true);
  assert.equal(masteries.parent.criticalChildCount, 1);
  assert.notEqual(masteries.parent.status, 'critical');
});

test('getMasteryColor retorna cinza para não estudado, azul para aprendizagem e verde para alto domínio', () => {
  assert.equal(getMasteryColor(null, 'unstudied'), '#64748B');
  assert.equal(getMasteryColor(75, 'learning'), '#3B82F6');
  assert.equal(getMasteryColor(95, 'mastered'), '#22C55E');
  assert.notEqual(getMasteryColor(20, 'critical'), getMasteryColor(70, 'unstable'));
});
