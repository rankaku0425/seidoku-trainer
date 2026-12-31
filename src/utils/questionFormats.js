// 設問の形式ごとの回答・正解の扱い。サーバーの採点と画面の表示・復習で同じものを使う。
//
// 形式ごとのデータ（optionsは表示順、correctAnswerは正解）
//   radio     options: 選択肢             correctAnswer: 選択肢1つ        回答: 文字列（blankRefがあれば空欄補充）
//   multi     options: 選択肢             correctAnswer: 選択肢の配列     回答: 選択肢の配列（順不同）
//   truefalse options: 判定する文         correctAnswer: '○' '×' の配列  回答: '○' '×' の配列
//   order     options: 並べ替える項目     correctAnswer: 正しい順の配列   回答: 並べた順の配列
//   extract   （本文から抜き出す）        correctAnswer: 本文中の語句     回答: 文字列
//   text      （記述。AIが採点する）      correctAnswerなし               回答: 文字列
export const QUESTION_FORMATS = [
  { key: 'radio', label: '選択' },
  { key: 'blank', label: '空欄補充' },
  { key: 'multi', label: '複数選択' },
  { key: 'truefalse', label: '内容一致（○×）' },
  { key: 'order', label: '並べ替え' },
  { key: 'extract', label: '抜き出し' },
  { key: 'text', label: '記述' },
];

export function getFormat(q) {
  return q.type === 'radio' && q.blankRef ? 'blank' : q.type;
}

export function getFormatLabel(q) {
  return QUESTION_FORMATS.find((f) => f.key === getFormat(q))?.label ?? '';
}

// 正誤をプログラムで決める形式か（記述だけはAIが採点する）
export function isAutoGraded(q) {
  return q.type !== 'text';
}

export function isAnswered(q, answer) {
  switch (q.type) {
    case 'multi':
      return Array.isArray(answer) && answer.length === q.correctAnswer.length;
    case 'order':
      return Array.isArray(answer) && answer.length === q.options.length;
    case 'truefalse':
      return Array.isArray(answer) && q.options.every((_, i) => answer[i] === '○' || answer[i] === '×');
    default:
      return typeof answer === 'string' && answer.trim().length > 0;
  }
}

// 抜き出しでは、空白と、前後に付けたかぎかっこ・末尾の句点の違いを無視する
function normalizeExtract(text) {
  return String(text ?? '').replace(/\s/g, '').replace(/^「(.*)」$/, '$1').replace(/。$/, '');
}

// 正誤を判定する。correctAnswerが決まっている、記述以外の設問で使う
export function gradeAnswer(q, answer) {
  if (!isAnswered(q, answer)) return false;
  switch (q.type) {
    case 'multi':
      return new Set(answer).size === q.correctAnswer.length && q.correctAnswer.every((a) => answer.includes(a));
    case 'order':
    case 'truefalse':
      return q.correctAnswer.every((a, i) => answer[i] === a);
    case 'extract':
      return normalizeExtract(answer) === normalizeExtract(q.correctAnswer);
    default:
      return answer === q.correctAnswer;
  }
}

// 回答（または正解）を表示用の文字列にする。未回答なら空文字
export function formatAnswer(q, answer) {
  if (!Array.isArray(answer)) return typeof answer === 'string' ? answer : '';
  if (answer.length === 0) return '';
  if (q.type === 'truefalse') return q.options.map((o, i) => `${answer[i] ?? '−'} ${o}`).join('\n');
  if (q.type === 'order') return answer.map((a, i) => `${i + 1}. ${a}`).join('\n');
  return answer.map((a) => `・${a}`).join('\n');
}

// 「回答: 〇〇」の形にする。複数行になる形式では、見出しの次の行から並べる
export function labelAnswer(label, text) {
  return text.includes('\n') ? `${label}:\n${text}` : `${label}: ${text}`;
}
