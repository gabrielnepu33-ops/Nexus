import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeRetrievability,
  formatIntervalLabel,
  isQuestionDue,
  previewRatingIntervals,
  scheduleReview,
} from './fsrs';

test('primeira avaliação FSRS programa intervalos crescentes por dificuldade', () => {
  const now = new Date('2026-06-01T12:00:00Z');
  const again = scheduleReview(undefined, 'q1', 1, now);
  const hard = scheduleReview(undefined, 'q1', 2, now);
  const good = scheduleReview(undefined, 'q1', 3, now);
  const easy = scheduleReview(undefined, 'q1', 4, now);

  assert.equal(again.lapses, 1);
  assert.equal(good.lapses, 0);
  assert.ok(again.intervalDays < hard.intervalDays);
  assert.ok(hard.intervalDays < good.intervalDays);
  assert.ok(good.intervalDays < easy.intervalDays);
  assert.ok(Date.parse(easy.dueDate) > Date.parse(good.dueDate));
});

test('erro posterior não zera totalmente a estabilidade consolidada', () => {
  const t0 = new Date('2026-06-01T12:00:00Z');
  let state = scheduleReview(undefined, 'q2', 3, t0);
  state = scheduleReview(state, 'q2', 4, new Date(t0.getTime() + 4 * 86400_000));
  state = scheduleReview(state, 'q2', 4, new Date(t0.getTime() + 14 * 86400_000));

  const stabilityBeforeLapse = state.stability;
  assert.ok(stabilityBeforeLapse > 5);

  const afterLapse = scheduleReview(state, 'q2', 1, new Date(t0.getTime() + 28 * 86400_000));
  assert.equal(afterLapse.lapses, 1);
  assert.ok(afterLapse.stability < stabilityBeforeLapse);
  assert.ok(afterLapse.stability > 1, 'Parte da memória consolidada deve permanecer');
});

test('retrievability decai suavemente com o tempo decorrido', () => {
  const r0 = computeRetrievability(0, 10);
  const r10 = computeRetrievability(10, 10);
  const r40 = computeRetrievability(40, 10);

  assert.equal(r0, 1);
  assert.ok(Math.abs(r10 - 0.9) < 0.01);
  assert.ok(r40 < r10);
});

test('isQuestionDue e formatIntervalLabel funcionam corretamente', () => {
  const now = new Date('2026-06-10T12:00:00Z');
  assert.equal(isQuestionDue(undefined, now), true);

  const futureState = scheduleReview(undefined, 'q3', 3, now);
  assert.equal(isQuestionDue(futureState, now), false);

  const later = new Date(now.getTime() + 10 * 86400_000);
  assert.equal(isQuestionDue(futureState, later), true);

  const previews = previewRatingIntervals(undefined, 'q3', now);
  assert.equal(previews[1], '10 min');
  assert.equal(previews[2], '1 dia');
  assert.equal(previews[3], '3 dias');
  assert.equal(previews[4], '7 dias');
  assert.equal(formatIntervalLabel(65), '2 meses');
});
