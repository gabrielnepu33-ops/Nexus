import test from 'node:test';
import assert from 'node:assert/strict';
import type { Galaxy, KnowledgeNode, LearningState, Question, ReviewHistoryItem } from '../types/nexus';
import {
  buildCalendarDayMap,
  buildMonthGrid,
  buildYearCalendar,
  countMonthScheduledReviews,
  countYearScheduledReviews,
  formatShortDateKey,
  getScheduledDateKey,
  parseLocalDateKey,
  rescheduleLearningState,
  toLocalDateKey,
} from './calendar';
import { isQuestionDue, scheduleReview } from './fsrs';

test('toLocalDateKey e parseLocalDateKey convertem datas locais de forma simétrica', () => {
  const d = new Date(2026, 11, 24, 15, 30, 0);
  const key = toLocalDateKey(d);
  assert.equal(key, '2026-12-24');
  assert.equal(formatShortDateKey(key), '24/12/2026');

  const parsed = parseLocalDateKey(key);
  assert.ok(parsed);
  assert.equal(parsed.getFullYear(), 2026);
  assert.equal(parsed.getMonth(), 11);
  assert.equal(parsed.getDate(), 24);
  assert.equal(parseLocalDateKey('2026-02-30'), null);
});

test('buildYearCalendar gera 12 meses completos e destaca ano bissexto', () => {
  const today = new Date(2024, 1, 29);
  const yearGrid = buildYearCalendar(2024, today);
  assert.equal(yearGrid.length, 12);

  const febDays = yearGrid[1].filter((c) => c.inCurrentMonth);
  assert.equal(febDays.length, 29);
  assert.equal(febDays[28].dateKey, '2024-02-29');
  assert.equal(febDays[28].isToday, true);

  const decGrid = buildMonthGrid(2026, 11, new Date(2026, 11, 24));
  assert.equal(decGrid.length % 7, 0);
  assert.equal(decGrid.filter((c) => c.inCurrentMonth).length, 31);
});

test('rescheduleLearningState move data de revisão preservando estabilidade e dificuldade FSRS', () => {
  const reviewedAt = new Date(2026, 11, 20, 10, 0, 0);
  const prevState = scheduleReview(undefined, 'q1', 3, reviewedAt);
  const nextState = rescheduleLearningState(prevState, 'q1', '2026-12-29', new Date(2026, 11, 24));

  assert.equal(nextState.stability, prevState.stability);
  assert.equal(nextState.difficulty, prevState.difficulty);
  assert.equal(nextState.repetitions, prevState.repetitions);
  assert.equal(nextState.lapses, prevState.lapses);
  assert.equal(nextState.lastReviewedAt, prevState.lastReviewedAt);
  assert.equal(getScheduledDateKey(nextState, new Date(2026, 11, 24)), '2026-12-29');
});

test('reagendamento de pergunta nunca estudada para data futura adia vencimento em isQuestionDue', () => {
  const now = new Date(2026, 11, 24, 9, 0, 0);
  const movedFuture = rescheduleLearningState(undefined, 'q_new', '2026-12-30', now);
  assert.equal(getScheduledDateKey(movedFuture, now), '2026-12-30');
  assert.equal(isQuestionDue(movedFuture, now), false);
  assert.equal(isQuestionDue(movedFuture, new Date(2026, 11, 30, 8, 0, 0)), true);
});

test('buildCalendarDayMap agrupa revisões, atrasadas, não estudadas e histórico por galáxia', () => {
  const today = new Date(2026, 11, 24, 12, 0, 0);
  const galaxies: Galaxy[] = [
    { id: 'g1', name: 'Tech', description: '', color: '#38BDF8', centerX: 0, centerY: 0, createdAt: '' },
    { id: 'g2', name: 'Bio', description: '', color: '#34D399', centerX: 0, centerY: 0, createdAt: '' },
  ];
  const nodes: KnowledgeNode[] = [
    {
      id: 'n1',
      galaxyId: 'g1',
      parentId: null,
      name: 'IA',
      description: '',
      nodeType: 'system',
      category: '',
      tags: [],
      positionX: 0,
      positionY: 0,
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 'n2',
      galaxyId: 'g2',
      parentId: null,
      name: 'DNA',
      description: '',
      nodeType: 'planet',
      category: '',
      tags: [],
      positionX: 0,
      positionY: 0,
      createdAt: '',
      updatedAt: '',
    },
  ];
  const questions: Question[] = [
    { id: 'q1', nodeId: 'n1', questionText: 'O que é IA?', answerText: '', questionType: 'open', difficulty: 2, createdAt: '' },
    { id: 'q2', nodeId: 'n1', questionText: 'O que é ML?', answerText: '', questionType: 'open', difficulty: 2, createdAt: '' },
    { id: 'q3', nodeId: 'n2', questionText: 'O que é DNA?', answerText: '', questionType: 'open', difficulty: 2, createdAt: '' },
  ];
  const learningStates: Record<string, LearningState> = {
    q1: {
      questionId: 'q1',
      stability: 3,
      difficulty: 5,
      dueDate: new Date(2026, 11, 21, 0, 0, 0).toISOString(),
      intervalDays: 3,
      repetitions: 1,
      lapses: 0,
      lastReviewedAt: new Date(2026, 11, 18, 0, 0, 0).toISOString(),
    },
    q3: {
      questionId: 'q3',
      stability: 5,
      difficulty: 5,
      dueDate: new Date(2027, 0, 5, 0, 0, 0).toISOString(),
      intervalDays: 12,
      repetitions: 1,
      lapses: 0,
      lastReviewedAt: new Date(2026, 11, 24, 0, 0, 0).toISOString(),
    },
  };
  const reviewHistory: ReviewHistoryItem[] = [
    {
      id: 'r1',
      questionId: 'q3',
      nodeId: 'n2',
      rating: 3,
      wasCorrect: true,
      responseTimeMs: 1200,
      reviewedAt: new Date(2026, 11, 24, 8, 30, 0).toISOString(),
    },
  ];

  const dayMap = buildCalendarDayMap({
    questions,
    nodes,
    galaxies,
    learningStates,
    reviewHistory,
    today,
  });

  assert.equal(dayMap['2026-12-21'].items.length, 1);
  assert.equal(dayMap['2026-12-21'].overdueCount, 1);
  assert.equal(dayMap['2026-12-24'].items.length, 1);
  assert.equal(dayMap['2026-12-24'].unstudiedCount, 1);
  assert.equal(dayMap['2026-12-24'].completedCount, 1);
  assert.equal(dayMap['2027-01-05'].items.length, 1);
  assert.equal(countMonthScheduledReviews(dayMap, 2026, 11), 2);
  assert.equal(countYearScheduledReviews(dayMap, 2026), 2);
  assert.equal(countYearScheduledReviews(dayMap, 2027), 1);

  const techOnly = buildCalendarDayMap({
    questions,
    nodes,
    galaxies,
    learningStates,
    reviewHistory,
    galaxyFilterId: 'g1',
    today,
  });
  assert.equal(techOnly['2027-01-05'], undefined);
  assert.equal(countYearScheduledReviews(techOnly, 2026), 2);
});
