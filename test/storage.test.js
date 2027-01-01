import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { addReviewNotes, loadNotes, recordReview } from '../src/utils/reviewNotes.js';
import { loadHistory, saveSession } from '../src/utils/growthHistory.js';
import { loadFormats, saveFormats } from '../src/utils/questionSettings.js';
import { clearDraft, loadDraft, saveDraft } from '../src/utils/sessionDraft.js';
import { createBackup, parseBackup, restoreBackup } from '../src/utils/backup.js';
import { buildTodayPlan } from '../src/utils/todayPlan.js';

let store;
let failKey; // このキーへの保存を容量不足として失敗させる
globalThis.localStorage = {
  getItem: (k) => store[k] ?? null,
  setItem: (k, v) => {
    if (k === failKey) throw new Error('QuotaExceededError');
    store[k] = String(v);
  },
  removeItem: (k) => { delete store[k]; },
};
beforeEach(() => { store = {}; failKey = null; });

const Q = (id, question = id) => ({ id, type: 'radio', question, options: ['あ', 'い'], category: 'structure' });
const TEXT = { title: '文章', content: '本文。', sentences: ['本文。'], questions: [Q('q1'), Q('q2'), Q('q3')] };
const item = (id, correct) => ({ id, correct, actual: 'あ', evidence: null, optionNotes: [null, { cause: 'missed', reason: '理由' }] });
const study = (title = '文章') => {
  saveSession({ title, correctCount: 1, totalCount: 2, categories: { structure: { correct: 1, total: 2 } }, causes: { missed: 1 } });
  addReviewNotes({ ...TEXT, title }, { questions: TEXT.questions, feedbackItems: [item('q1', false)] });
};
const reload = () => parseBackup(JSON.stringify(createBackup()));

test('復習ノート: 間違えた設問と、正解でも自信がなかった設問を加える', () => {
  addReviewNotes(TEXT, {
    questions: TEXT.questions,
    feedbackItems: [item('q1', false), item('q2', true), item('q3', true)],
    unsureIds: ['q1', 'q2'],
  });
  assert.deepEqual(loadNotes().map((n) => [n.question.id, n.unsure]), [['q1', false], ['q2', true]]);
  assert.equal(loadNotes()[1].question.correctAnswer, 'あ');
});

test('途中保存: 採点中は回答済みとして保存し、壊れた内容は読まない', () => {
  const draft = { text: TEXT, answers: { q1: 'あ' }, hintUsedIds: [], unsureIds: ['q1'], feedback: null };
  saveDraft({ ...draft, phase: 'submitting' });
  assert.equal(loadDraft().phase, 'question');
  assert.deepEqual(loadDraft().answers, { q1: 'あ' });
  saveDraft({ ...draft, phase: 'feedback' });
  assert.equal(loadDraft(), null, '採点結果がない');
  store['seidoku-draft'] = '{"text":';
  assert.equal(loadDraft(), null);
  clearDraft();
  assert.equal(loadDraft(), null);
});

test('書き出し: 別の端末に読み込むと、記録と設定が元どおりになる', () => {
  study();
  saveFormats(['radio']);
  const before = createBackup();
  const backup = reload();
  assert.equal(backup.skipped, 0);
  store = {};
  assert.equal(restoreBackup(backup, 'replace'), true);
  assert.deepEqual(loadHistory(), before.history);
  assert.deepEqual(loadNotes(), before.notes);
  assert.deepEqual(loadFormats(), ['radio']);
});

test('読み込み: 追加では重複させず、今の記録と設定を残す', () => {
  study('A');
  const backup = reload();
  store = {};
  study('B');
  saveFormats(['text']);
  // 同じ文章・同じ設問の復習が進んでいる場合
  const note = loadNotes()[0];
  store['seidoku-review-notes'] = JSON.stringify([{ ...note, nextReviewAt: '2020-01-01T00:00:00Z' }]);
  recordReview(note.id, true);

  restoreBackup(backup, 'merge');
  restoreBackup(backup, 'merge');
  assert.deepEqual(loadHistory().map((s) => s.title).sort(), ['A', 'B']);
  assert.deepEqual(loadNotes().map((n) => n.stage), [1]);
  assert.deepEqual(loadFormats(), ['text']);
});

test('読み込み: 違うファイルは断り、壊れた記録だけを除く', () => {
  assert.throws(() => parseBackup('これはJSONではない'), /読み取れません/);
  assert.throws(() => parseBackup('{"history":[],"notes":[]}'), /精読トレーナー/);
  assert.throws(() => parseBackup('{"app":"seidoku-trainer","version":99,"history":[],"notes":[]}'), /新しい形式/);
  study();
  const data = createBackup();
  data.history.push({ id: 'x', title: '日付なし' });
  data.notes.push({ ...data.notes[0], question: { ...Q('q9'), options: 'あ' } }, null);
  const backup = parseBackup(JSON.stringify(data));
  assert.deepEqual([backup.history.length, backup.notes.length, backup.skipped], [1, 1, 3]);
});

test('読み込み: 容量不足のときは元の記録に戻す', () => {
  study('A');
  const backup = reload();
  store = {};
  saveSession({ title: 'B', correctCount: 0, totalCount: 1, categories: {} });
  failKey = 'seidoku-review-notes';
  assert.equal(restoreBackup(backup, 'replace'), false);
  assert.deepEqual(loadHistory().map((s) => s.title), ['B']);
});

test('今日やること: 初回は出さず、途中の学習・復習・未学習のサンプルを案内する', () => {
  const samples = [{ title: 'A' }, { title: 'B' }];
  const plan = (over) => buildTodayPlan({ history: [], notes: [], draft: null, samples, ...over });
  assert.equal(plan(), null);

  const draft = { text: TEXT, phase: 'question', answers: { q1: 'あ' } };
  assert.deepEqual(plan({ draft }), { draft: { title: '文章', phase: 'question', answered: 1, total: 3 }, review: null, reading: null });

  const now = new Date().toISOString();
  const old = '2020-01-01T00:00:00Z';
  assert.deepEqual(plan({ history: [{ title: 'A', date: old }] }).reading, { doneToday: 0, sample: { title: 'B' } });
  const all = plan({
    history: [{ title: 'B', date: old }, { title: 'A', date: now }],
    notes: [{ nextReviewAt: old }, { nextReviewAt: '2999-01-01T00:00:00Z' }],
  });
  assert.deepEqual(all.reading, { doneToday: 1, sample: { title: 'B' } }, '全部学習済みなら一番前に学習したもの');
  assert.deepEqual(all.review, { due: 1, total: 2 });
});
