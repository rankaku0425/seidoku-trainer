import test from 'node:test';
import assert from 'node:assert/strict';
import { HOME, canShow } from '../src/utils/navigation.js';

const at = (idx, over = {}) => ({ ...HOME, idx, ...over });
const reading = (idx, step, over = {}) => at(idx, { screen: 'reading', step, sid: 'a', ...over });
const session = (status) => ({ sid: 'a', status });
const env = (hasDraft = true, noteIds = []) => ({ hasDraft: () => hasDraft, hasNote: (id) => noteIds.includes(id) });

test('戻る: 回答中は本文へ戻れ、採点後は本文を飛ばして選択画面に戻る', () => {
  assert.ok(canShow(reading(1, 'preview'), reading(2, 'question'), session('active'), env()));
  assert.ok(!canShow(reading(1, 'preview'), reading(2, 'question'), session('graded'), env()));
  assert.ok(!canShow(reading(1, 'preview'), at(2, { screen: 'result', sid: 'a' }), session('done'), env()));
});

test('進む: 途中の学習が残っていれば戻れる。別の学習と終えた結果は開かない', () => {
  assert.ok(canShow(reading(1, 'preview'), at(0), session('active'), env(true)));
  assert.ok(!canShow(reading(1, 'preview'), at(0), session('active'), env(false)));
  assert.ok(!canShow(reading(1, 'preview', { sid: 'b' }), at(0), session('active'), env()));
  assert.ok(!canShow(at(2, { screen: 'result', sid: 'a' }), at(0), session('done'), env()));
});

test('上に開いた画面: 閉じると下の画面が残り、なくなった設問は開かない', () => {
  const graded = session('graded');
  assert.ok(canShow(reading(1, 'preview'), reading(2, 'preview', { overlay: 'dashboard' }), graded, env()));
  const result = at(2, { screen: 'result', sid: 'a' });
  assert.ok(canShow(result, { ...result, idx: 3, overlay: 'review' }, session('done'), env()));
  const note = at(2, { overlay: 'review', noteId: 'n' });
  assert.ok(canShow(note, at(1, { overlay: 'review' }), null, env(false, ['n'])));
  assert.ok(!canShow(note, at(1, { overlay: 'review' }), null, env()));
  assert.ok(!canShow(at(1, { modal: 'fulltext' }), at(0), null, env()));
});
