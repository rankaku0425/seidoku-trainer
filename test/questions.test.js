import test from 'node:test';
import assert from 'node:assert/strict';
import { finalizePreparedReading, buildFormatInstructions, buildFormatExamples } from '../lib/prepareQuestions.js';
import { QUESTION_FORMATS, formatAnswer, gradeAnswer, isAnswered } from '../src/utils/questionFormats.js';
import { splitMarkedSentences, toPlainText, toSpeechText } from '../src/utils/textUtils.js';
import { getReadingCues } from '../src/utils/readingCues.js';

const ALL = QUESTION_FORMATS.map((f) => f.key);
const CONTENT = '猫は好きだ。しかし、犬は苦手である。';
const TEXT = { type: 'text', question: '記述', category: 'expression' };
const prepare = (questions, markedContent = CONTENT, formats = ALL, annotations = []) =>
  finalizePreparedReading({ questions, markedContent, annotations }, CONTENT, formats);
const only = (q, markedContent) => {
  const { questions } = prepare([q, TEXT], markedContent);
  return questions.length === 2 ? questions[0] : null;
};
const BLANKED = '猫は好きだ。{{A|しかし}}、犬は苦手である。';
const BLANK_Q = { type: 'radio', blankRef: 'A', question: '[ A ]は？', options: ['つまり', 'しかし'], correctAnswer: 'しかし' };

test('選択: 重複と空を除き、選択肢にない正解はnullにする', () => {
  const q = only({ type: 'radio', question: 'q', options: ['あ', ' い ', 'い', ''], correctAnswer: 'い' });
  assert.deepEqual(q.options, ['あ', 'い']);
  assert.equal(q.correctAnswer, 'い');
  assert.equal(only({ type: 'radio', question: 'q', options: ['あ', 'い'], correctAnswer: 'う' }).correctAnswer, null);
  assert.equal(only({ type: 'radio', question: 'q', options: ['あ'], correctAnswer: 'あ' }), null);
});

test('空欄補充: 本文で隠した語句と正解が一致するものだけを使う', () => {
  assert.equal(only(BLANK_Q, BLANKED).correctAnswer, 'しかし');
  assert.equal(only(BLANK_Q), null, '本文に空欄がない');
  assert.equal(only({ ...BLANK_Q, correctAnswer: 'つまり' }, BLANKED), null, '隠した語句と違う');
  assert.equal(only({ ...BLANK_Q, options: ['つまり', 'また'] }, BLANKED), null, '選択肢に正解がない');
  assert.equal(only(BLANK_Q, `${BLANKED}{{A|また}}`), null, '同じ記号が2か所');
});

test('空欄補充: 使わない空欄は語句に戻し、答えの分かる注釈とふりがなを外す', () => {
  assert.equal(prepare([TEXT], BLANKED).markedContent, CONTENT);
  const r = prepare([BLANK_Q, BLANK_Q], '猫は好きだ。{{A|しかし}}《しかし》、犬は苦手である。', ALL, [
    { term: 'しかし', explanation: '逆接' }, { term: '苦手', explanation: '不得意' }, { term: null },
  ]);
  assert.equal(r.questions.length, 1);
  assert.equal(r.markedContent, BLANKED);
  assert.deepEqual(r.annotations.map((a) => a.term), ['苦手']);
});

test('空欄と下線部が重なったら空欄を外し、下線部は①から振り直す', () => {
  const r = prepare(
    [{ ...TEXT, markerRef: 3 }, BLANK_Q],
    '【①猫】は好きだ。【③{{A|しかし}}、犬】は苦手である。'
  );
  assert.equal(r.markedContent, '猫は好きだ。【①しかし、犬】は苦手である。');
  assert.deepEqual(r.questions.map((q) => [q.type, q.markerRef]), [['text', 1]]);
});

test('複数選択: 正解がすべて選択肢にあり、2つ以上で全部ではない', () => {
  const q = { type: 'multi', question: 'q', options: ['a', 'b', 'c'], correctAnswer: ['c', 'a'] };
  const n = only(q);
  assert.ok(gradeAnswer(n, ['a', 'c']) && !gradeAnswer(n, ['a', 'b']) && !gradeAnswer(n, ['a', 'a']) && !gradeAnswer(n, ['a']));
  for (const correctAnswer of [['a'], ['a', 'x'], ['a', 'b', 'c'], 'a']) assert.equal(only({ ...q, correctAnswer }), null);
});

test('内容一致: 真偽が決まっている文だけを使う', () => {
  const n = only({ type: 'truefalse', question: 'q', statements: [{ text: 'a', correct: true }, { text: 'b', correct: false }, { text: 'c' }] });
  assert.deepEqual([n.options, n.correctAnswer], [['a', 'b'], ['○', '×']]);
  assert.ok(gradeAnswer(n, ['○', '×']) && !gradeAnswer(n, ['○', '○']) && !isAnswered(n, ['○', null]));
  assert.equal(formatAnswer(n, ['○', '×']), '○ a\n× b');
});

test('並べ替え: 正しい順では表示しない', () => {
  for (let i = 0; i < 100; i++) {
    const n = only({ type: 'order', question: 'q', items: ['a', 'b', 'c'] });
    assert.notDeepEqual(n.options, n.correctAnswer);
    assert.deepEqual([...n.options].sort(), ['a', 'b', 'c']);
    assert.ok(gradeAnswer(n, ['a', 'b', 'c']) && !gradeAnswer(n, n.options));
  }
  assert.equal(only({ type: 'order', question: 'q', items: ['a', 'a', 'b'] }), null);
});

test('抜き出し: 本文に見えている語句だけを使い、字数を付ける', () => {
  const n = only({ type: 'extract', question: 'q', correctAnswer: '犬は苦手' }, '猫は好きだ。しかし、【①犬《いぬ》は苦手】である。');
  assert.deepEqual(n.charLimit, { min: 4, max: 4 });
  assert.match(n.question, /4字/);
  assert.ok(gradeAnswer(n, ' 「犬は苦手」') && !gradeAnswer(n, '犬は苦'));
  assert.equal(only({ type: 'extract', question: 'q', correctAnswer: '鳥が苦手' }), null);
  const hidden = prepare([BLANK_Q, { type: 'extract', question: 'q', correctAnswer: 'しかし' }], BLANKED);
  assert.deepEqual(hidden.questions.map((q) => q.type), ['radio'], '空欄で隠れた語句は抜き出せない');
});

test('指定していない形式・壊れた設問は除き、1つも残らなければ失敗する', () => {
  assert.throws(() => prepare([TEXT], CONTENT, ['radio']));
  assert.throws(() => prepare([null, 5, {}, { type: 'unknown', question: 'q' }]));
  assert.throws(() => prepare(undefined));
  assert.deepEqual(prepare([null, BLANK_Q, TEXT], BLANKED, ['text']).markedContent, CONTENT);
  assert.deepEqual(prepare([null, { ...TEXT, id: 'x' }, { ...TEXT, id: 'x' }]).questions.map((q) => q.id), ['q1', 'q2']);
});

test('すべての形式に指示と例があり、例はJSONとして正しい', () => {
  assert.ok(!buildFormatInstructions(ALL).includes('undefined'));
  assert.equal(JSON.parse(`[${buildFormatExamples(ALL)}]`).length, ALL.length);
});

test('読み上げと着眼点では空欄の答えを明かさない', () => {
  assert.equal(toSpeechText(BLANKED), '猫は好きだ。空欄A、犬は苦手である。');
  assert.equal(toPlainText('【①云《い》う】{{A|語}}'), '云う語');
  assert.ok(!getReadingCues(toSpeechText('{{A|しかし}}、犬。')).join().includes('しかし'));
  assert.equal(splitMarkedSentences('あ【①い。う】え。お').join('|'), 'あ【①い。う】え。|お');
});
