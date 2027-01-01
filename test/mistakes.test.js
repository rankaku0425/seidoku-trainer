import test from 'node:test';
import assert from 'node:assert/strict';
import { MISTAKE_CAUSES, countCauses, getMistakeCauses, getWrongNotes, normalizeOptionNotes } from '../src/utils/mistakes.js';

const note = (number, cause = 'overstated', reason = '理由') => ({ number, cause, reason });
const N = { cause: 'overstated', reason: '理由' };
const RADIO = { type: 'radio', options: ['a', 'b', 'c'], correctAnswer: 'b' };
const MULTI = { type: 'multi', options: ['a', 'b', 'c', 'd'], correctAnswer: ['a', 'd'] };
const TF = { type: 'truefalse', options: ['a', 'b'], correctAnswer: ['○', '×'] };
const normalize = (q, raw) => normalizeOptionNotes(q, q.correctAnswer, raw);

test('選択肢の理由: 選択肢の並びに整え、正解や不正な内容に付いたものは使わない', () => {
  assert.deepEqual(normalize(RADIO, [note(3), note(2), note(1), note(9)]), [N, null, N]);
  assert.deepEqual(normalize(RADIO, [note(1, 'unknown'), note(3, 'missed', ' '), null, 5]), null);
  assert.deepEqual(normalize(MULTI, [1, 2, 3, 4].map((n) => note(n))), [null, N, N, null]);
  for (const raw of [undefined, null, 'x', []]) assert.equal(normalize(RADIO, raw), null);
  assert.equal(normalize({ type: 'order', options: ['a'], correctAnswer: ['a'] }, [note(1)]), null);
});

test('内容一致の理由: 合う文を×にした原因は読み落としとする', () => {
  assert.deepEqual(normalize(TF, [note(1, null), note(2, 'reversed')]), [
    { cause: 'missed', reason: '理由' }, { cause: 'reversed', reason: '理由' },
  ]);
});

test('回答した選択肢の理由と原因だけを返す', () => {
  const notes = normalize(MULTI, [note(2), note(3, 'unfounded')]);
  assert.deepEqual(getWrongNotes(MULTI, ['a', 'c'], notes), [{ option: 'c', cause: 'unfounded', reason: '理由' }]);
  assert.deepEqual(getMistakeCauses(MULTI, ['b', 'c'], notes), ['overstated', 'unfounded']);
  assert.deepEqual(getWrongNotes(RADIO, 'b', normalize(RADIO, [note(1)])), []);
  const tf = normalize(TF, [note(1), note(2, 'reversed')]);
  assert.deepEqual(getMistakeCauses(TF, ['○', '○'], tf), ['reversed']);
  assert.deepEqual(getMistakeCauses(TF, ['×', '×'], tf), ['missed']);
  assert.deepEqual(getMistakeCauses(RADIO, 'a', null, 'missed'), ['missed']);
  assert.deepEqual(getMistakeCauses({ type: 'text' }, null, null, 'でたらめ'), []);
});

test('原因の集計: 多い順に数え、原因のない古い記録も扱える', () => {
  const counts = countCauses([{}, { causes: { missed: 1, 未知: 9 } }, { causes: { missed: 1, reversed: 3 } }]);
  assert.deepEqual(counts.map((c) => [c.key, c.count]), [['reversed', 3], ['missed', 2]]);
  assert.ok(MISTAKE_CAUSES.every((c) => c.label && c.guide && c.advice));
});
