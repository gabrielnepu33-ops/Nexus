import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  Galaxy,
  KnowledgeConnection,
  KnowledgeNode,
  LearningState,
  Question,
} from '../types/nexus';
import {
  buildReviewQueue,
  computeGalaxyQuestionStats,
  createEmptyWeeklySchedule,
  getRelatedReviewNodeIds,
  getScheduledGalaxiesForDay,
  sanitizeWeeklySchedule,
} from './reviewQueue';

const NOW = new Date('2026-05-10T12:00:00.000Z');

const galaxies: Galaxy[] = [
  { id: 'g1', name: 'Computação', description: '', color: '#38BDF8', centerX: 0, centerY: 0, createdAt: NOW.toISOString() },
  { id: 'g2', name: 'Biologia', description: '', color: '#22C55E', centerX: 500, centerY: 0, createdAt: NOW.toISOString() },
  { id: 'g3', name: 'História', description: '', color: '#F59E0B', centerX: -500, centerY: 0, createdAt: NOW.toISOString() },
];

const nodes: KnowledgeNode[] = [
  { id: 'n1', galaxyId: 'g1', parentId: null, name: 'Algoritmos', description: '', nodeType: 'system', category: '', tags: [], positionX: 0, positionY: 0, createdAt: '', updatedAt: '' },
  { id: 'n1_child', galaxyId: 'g1', parentId: 'n1', name: 'Grafos', description: '', nodeType: 'planet', category: '', tags: [], positionX: 40, positionY: 40, createdAt: '', updatedAt: '' },
  { id: 'n2', galaxyId: 'g2', parentId: null, name: 'Genética', description: '', nodeType: 'system', category: '', tags: [], positionX: 500, positionY: 0, createdAt: '', updatedAt: '' },
  { id: 'n3', galaxyId: 'g3', parentId: null, name: 'Roma', description: '', nodeType: 'system', category: '', tags: [], positionX: -500, positionY: 0, createdAt: '', updatedAt: '' },
  { id: 'n_isolated', galaxyId: 'g3', parentId: null, name: 'Egito', description: '', nodeType: 'planet', category: '', tags: [], positionX: -620, positionY: 80, createdAt: '', updatedAt: '' },
];

const connections: KnowledgeConnection[] = [
  { id: 'c1', sourceNodeId: 'n1', targetNodeId: 'n2', connectionType: 'related' },
  { id: 'c2', sourceNodeId: 'n2', targetNodeId: 'n3', connectionType: 'application' },
];

const questions: Question[] = [
  { id: 'q1', nodeId: 'n1', questionType: 'open', questionText: 'Q1', answerText: 'A1', difficulty: 3, createdAt: '' },
  { id: 'q2', nodeId: 'n1', questionType: 'open', questionText: 'Q2', answerText: 'A2', difficulty: 3, createdAt: '' },
  { id: 'q3', nodeId: 'n2', questionType: 'open', questionText: 'Q3', answerText: 'A3', difficulty: 3, createdAt: '' },
  { id: 'q4', nodeId: 'n3', questionType: 'open', questionText: 'Q4', answerText: 'A4', difficulty: 3, createdAt: '' },
];

const learningStates: Record<string, LearningState> = {
  // q1 vencida
  q1: { questionId: 'q1', stability: 2, difficulty: 5, dueDate: '2026-05-09T00:00:00.000Z', intervalDays: 1, repetitions: 1, lapses: 0, lastReviewedAt: '2026-05-08T00:00:00.000Z' },
  // q2 futura (não pendente)
  q2: { questionId: 'q2', stability: 10, difficulty: 4, dueDate: '2026-05-20T00:00:00.000Z', intervalDays: 10, repetitions: 2, lapses: 0, lastReviewedAt: '2026-05-10T00:00:00.000Z' },
  // q3 sem estado -> pendente
  // q4 futura (não pendente)
  q4: { questionId: 'q4', stability: 8, difficulty: 4, dueDate: '2026-05-18T00:00:00.000Z', intervalDays: 8, repetitions: 1, lapses: 0, lastReviewedAt: '2026-05-10T00:00:00.000Z' },
};

test('buildReviewQueue filtra conjunto específico de galáxias apenas pendentes', () => {
  const queue = buildReviewQueue(questions, nodes, learningStates, {
    galaxyIds: ['g1', 'g2'],
    strictGalaxySelection: true,
    onlyDue: true,
    now: NOW,
  });

  assert.deepEqual(queue.map((q) => q.id), ['q3', 'q1']);
});

test('buildReviewQueue com modo tudo inclui perguntas futuras apenas das galáxias selecionadas', () => {
  const queue = buildReviewQueue(questions, nodes, learningStates, {
    galaxyIds: ['g1', 'g3'],
    strictGalaxySelection: true,
    onlyDue: false,
    now: NOW,
  });

  const ids = new Set(queue.map((q) => q.id));
  assert.deepEqual(ids, new Set(['q1', 'q2', 'q4']));
  assert.equal(ids.has('q3'), false);
});

test('buildReviewQueue em seleção estrita vazia retorna fila vazia', () => {
  const queue = buildReviewQueue(questions, nodes, learningStates, {
    galaxyIds: [],
    strictGalaxySelection: true,
    onlyDue: false,
    now: NOW,
  });
  assert.equal(queue.length, 0);
});

test('computeGalaxyQuestionStats calcula totais e pendentes por galáxia', () => {
  const stats = computeGalaxyQuestionStats(galaxies, nodes, questions, learningStates, NOW);
  assert.deepEqual(stats.g1, { galaxyId: 'g1', nodeCount: 2, totalQuestions: 2, dueQuestions: 1 });
  assert.deepEqual(stats.g2, { galaxyId: 'g2', nodeCount: 1, totalQuestions: 1, dueQuestions: 1 });
  assert.deepEqual(stats.g3, { galaxyId: 'g3', nodeCount: 2, totalQuestions: 1, dueQuestions: 0 });
});

test('getRelatedReviewNodeIds restringe diretos à mesma galáxia e inclui conexões entre galáxias nos indiretos', () => {
  assert.deepEqual(getRelatedReviewNodeIds('n1', 'self', nodes, connections), ['n1']);

  // n1_child está na mesma galáxia (g1); n2 está em outra galáxia (g2), então só entra nos indiretos
  const direct = new Set(getRelatedReviewNodeIds('n1', 'direct', nodes, connections));
  assert.deepEqual(direct, new Set(['n1', 'n1_child']));
  assert.equal(direct.has('n2'), false);

  const indirect = new Set(getRelatedReviewNodeIds('n1', 'indirect', nodes, connections));
  assert.deepEqual(indirect, new Set(['n1', 'n1_child', 'n2', 'n3']));
  assert.equal(indirect.has('n_isolated'), false);
});

test('buildReviewQueue com nodeIds e priorityRootNodeId prioriza astro raiz seguido dos ligados', () => {
  const relatedIds = getRelatedReviewNodeIds('n1', 'indirect', nodes, connections);
  const queue = buildReviewQueue(questions, nodes, learningStates, {
    nodeIds: relatedIds,
    priorityRootNodeId: 'n1',
    onlyDue: false,
    now: NOW,
  });

  assert.equal(queue[0].nodeId, 'n1');
  assert.equal(queue[1].nodeId, 'n1');
  assert.deepEqual(new Set(queue.map((q) => q.id)), new Set(['q1', 'q2', 'q3', 'q4']));
});

test('weeklyReviewSchedule sanitiza entradas inválidas e filtra galáxias removidas', () => {
  const empty = createEmptyWeeklySchedule();
  assert.equal(Object.keys(empty).length, 7);

  const sanitized = sanitizeWeeklySchedule({
    1: ['g1', 'g1', 'g2', 42, ''],
    3: 'invalido',
    6: ['g3'],
  });
  assert.deepEqual(sanitized[1], ['g1', 'g2']);
  assert.deepEqual(sanitized[3], []);
  assert.deepEqual(sanitized[6], ['g3']);
  assert.deepEqual(sanitized[0], []);

  const validIds = new Set(['g1', 'g3']);
  assert.deepEqual(getScheduledGalaxiesForDay(sanitized, 1, validIds), ['g1']);
  assert.deepEqual(getScheduledGalaxiesForDay(sanitized, 6, validIds), ['g3']);
});
