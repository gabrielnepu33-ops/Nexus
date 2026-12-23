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

test('propagação bottom-up: lua influencia planeta, planeta influencia sistema e ignora outra galáxia', () => {
  const sys: KnowledgeNode = { ...makeNode('sys', null, 'IA'), nodeType: 'system', galaxyId: 'g1' };
  const planet: KnowledgeNode = { ...makeNode('planet', 'sys', 'Redes Neurais'), nodeType: 'planet', galaxyId: 'g1' };
  const moonGood: KnowledgeNode = { ...makeNode('moon_ok', 'planet', 'Ativação'), nodeType: 'moon', galaxyId: 'g1' };
  const moonBad: KnowledgeNode = { ...makeNode('moon_bad', 'planet', 'Backprop'), nodeType: 'moon', galaxyId: 'g1' };
  const otherGalaxyChild: KnowledgeNode = {
    ...makeNode('other_g', 'planet', 'Outro Domínio'),
    nodeType: 'moon',
    galaxyId: 'g2',
  };

  const questions: Question[] = [
    { id: 'qp', nodeId: 'planet', questionText: '?', answerText: '!', questionType: 'open', difficulty: 2, createdAt: BASE_TIME.toISOString() },
    { id: 'qm1', nodeId: 'moon_ok', questionText: '?', answerText: '!', questionType: 'open', difficulty: 2, createdAt: BASE_TIME.toISOString() },
    { id: 'qm2', nodeId: 'moon_bad', questionText: '?', answerText: '!', questionType: 'open', difficulty: 2, createdAt: BASE_TIME.toISOString() },
    { id: 'qog', nodeId: 'other_g', questionText: '?', answerText: '!', questionType: 'open', difficulty: 2, createdAt: BASE_TIME.toISOString() },
  ];

  const history: ReviewHistoryItem[] = [];
  const states: Record<string, LearningState> = {};

  for (let i = 0; i < 4; i++) {
    const t = new Date(BASE_TIME.getTime() - (8 - i * 2) * 86400_000);
    // Planeta direto: 4x Fácil (~100%)
    states.qp = scheduleReview(states.qp, 'qp', 4, t);
    history.push({ id: `p_${i}`, questionId: 'qp', nodeId: 'planet', rating: 4, wasCorrect: true, responseTimeMs: 2000, reviewedAt: t.toISOString() });
    // Lua boa: 4x Fácil (~100%)
    states.qm1 = scheduleReview(states.qm1, 'qm1', 4, t);
    history.push({ id: `m1_${i}`, questionId: 'qm1', nodeId: 'moon_ok', rating: 4, wasCorrect: true, responseTimeMs: 2000, reviewedAt: t.toISOString() });
    // Lua ruim: 4x Novamente (~0%)
    states.qm2 = scheduleReview(states.qm2, 'qm2', 1, t);
    history.push({ id: `m2_${i}`, questionId: 'qm2', nodeId: 'moon_bad', rating: 1, wasCorrect: false, responseTimeMs: 4000, reviewedAt: t.toISOString() });
    // Nó em OUTRA galáxia com 4x Novamente (não pode influenciar planeta de g1!)
    states.qog = scheduleReview(states.qog, 'qog', 1, t);
    history.push({ id: `og_${i}`, questionId: 'qog', nodeId: 'other_g', rating: 1, wasCorrect: false, responseTimeMs: 4000, reviewedAt: t.toISOString() });
  }

  const masteries = computeAllNodeMasteries(
    [sys, planet, moonGood, moonBad, otherGalaxyChild],
    questions,
    history,
    states,
    BASE_TIME
  );

  // Luas: média = (100 + 0) / 2 = 50% (outro_g em g2 é ignorado!)
  assert.equal(masteries.planet.directScore, 100);
  assert.equal(masteries.planet.childrenScore, 50);
  assert.equal(masteries.planet.score, 75); // 50% própria (100) + 50% filhos diretos (50)
  assert.equal(masteries.planet.status, 'unstable'); // nunca vira crítico por causa do filho
  assert.equal(masteries.planet.criticalChildCount, 1); // apenas moon_bad (g2 ignorado)

  // Sistema solar sem revisões próprias herda diretamente a nota já composta do planeta filho (75%)
  assert.equal(masteries.sys.directScore, null);
  assert.equal(masteries.sys.childrenScore, 75);
  assert.equal(masteries.sys.score, 75);
  assert.equal(masteries.sys.attentionAlert, true);

  // Detalhamento individual de influência no planeta: própria (50%) + 2 luas da mesma galáxia (25% cada)
  const planetInfluences = masteries.planet.influences ?? [];
  assert.equal(planetInfluences.length, 3); // g2 é ignorado
  const selfInf = planetInfluences.find((i) => i.isSelf);
  const okInf = planetInfluences.find((i) => i.nodeId === 'moon_ok');
  const badInf = planetInfluences.find((i) => i.nodeId === 'moon_bad');
  assert.equal(selfInf?.weightPct, 50);
  assert.equal(selfInf?.contribution, 50);
  assert.equal(okInf?.weightPct, 25);
  assert.equal(okInf?.contribution, 25);
  assert.equal(badInf?.weightPct, 25);
  assert.equal(badInf?.contribution, 0);

  // No sistema solar sem revisões próprias, o planeta filho responde por 100% da nota (75 pts)
  const sysInfluences = masteries.sys.influences ?? [];
  assert.equal(sysInfluences.length, 1);
  assert.equal(sysInfluences[0].nodeId, 'planet');
  assert.equal(sysInfluences[0].weightPct, 100);
  assert.equal(sysInfluences[0].contribution, 75);
});


