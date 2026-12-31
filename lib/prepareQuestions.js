// AIが作った設問と本文の記法を検証・整形する。
// AIの出力は指示に反することがあるため、成立しない設問は画面に出さずここで取り除く
import { getFormat } from '../src/utils/questionFormats.js';
import { BLANK_PATTERN, fillBlanks, toPlainText, stripMarkerSyntax } from '../src/utils/textUtils.js';

const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];
const MARKER_PATTERN = '【([①②③④⑤⑥⑦⑧⑨⑩])([^】]+)】';
const MAX_BLANK_LENGTH = 15;
const EXTRACT_LENGTH = { min: 2, max: 40 };

const FORMAT_INSTRUCTIONS = {
  radio: `- 選択（"type": "radio"）: 正解が1つの選択問題。選択肢は3〜5個
       指示語が指す内容、下線部と同じ意味の語句、文や段落の働き、筆者の意図などを問う
       "options"に選択肢、"correctAnswer"に正解の選択肢を一字一句そのまま書く`,
  blank: `- 空欄補充（"type": "radio" と "blankRef"）: 本文の語句を隠し、入る接続詞や言葉を選ばせる。1〜3問まで
       markedContentの隠す語句を {{A|しかし}} の形で囲み（ルビは付けない）、"blankRef"に"A"と書く。空欄1か所につき1問とし、A、B、Cの順に使う
       設問文では空欄を「[ A ]」と書く（例: 「[ A ]に入る接続詞として最も適切なものはどれですか？」）。隠した語句を設問文・ヒントに書かない
       前後の文脈から答えが1つに決まる箇所を選び、他の選択肢は入れると明らかに文脈に合わないものにする（「しかし」と「だが」のように、どちらも入る選択肢は不可）
       "options"に選択肢3〜5個、"correctAnswer"に隠した語句をそのまま書く。【①】の中や、下線部と重なる場所は空欄にしない`,
  multi: `- 複数選択（"type": "multi"）: 当てはまるものを2つまたは3つ選ばせる。選択肢は4〜6個
       "options"に選択肢、"correctAnswer"に正解の選択肢の配列を一字一句そのまま書く。設問文に選ぶ数を書く`,
  truefalse: `- 内容一致（"type": "truefalse"）: 3〜5個の文について、本文の内容と合えば○、合わなければ×を付けさせる
       "statements"に { "text": "判定する文", "correct": trueまたはfalse } の配列を書く。○と×を必ず両方含め、本文だけで判断できる文にする`,
  order: `- 並べ替え（"type": "order"）: 論の展開や出来事を短くまとめた3〜5個の項目を、本文での順に並べ替えさせる
       "items"に項目を【正しい順】で書く（表示時にシステムが順番を混ぜる）。項目に番号や、順番が分かる言葉（まず・最後に等）を付けない`,
  extract: `- 抜き出し（"type": "extract"）: 本文中の語句を抜き出させる
       "correctAnswer"に本文の語句を一字一句そのまま書く（${EXTRACT_LENGTH.min}〜${EXTRACT_LENGTH.max}字）。答えが1か所に決まる問いにし、空欄にした語句は含めない
       字数はシステムが設問文に付け加えるため、書かない`,
  text: `- 記述（"type": "text"）: 自分の言葉で説明させる
       記述のうち1問以上は「〜を40字以内で説明しなさい」のように文字数を指定し、質問文に条件を明記して"charLimit"に数値を設定する`,
};

const FORMAT_EXAMPLES = {
  text: `{ "type": "text", "question": "この文章の要旨を40字以内でまとめなさい。", "hint": null, "markerRef": null, "charLimit": { "min": null, "max": 40 }, "category": "expression" }`,
  radio: `{ "type": "radio", "question": "下線部①の「語句」とはどういう意味ですか？", "hint": "ヒント（不要ならnull）", "options": ["選択肢1", "選択肢2", "選択肢3"], "correctAnswer": "選択肢2", "markerRef": 1, "category": "vocabulary" }`,
  blank: `{ "type": "radio", "blankRef": "A", "question": "[ A ]に入る接続詞として最も適切なものはどれですか？", "hint": null, "options": ["しかし", "つまり", "例えば"], "correctAnswer": "しかし", "markerRef": null, "category": "reference" }`,
  multi: `{ "type": "multi", "question": "筆者の考えに合うものを2つ選びなさい。", "hint": null, "options": ["選択肢1", "選択肢2", "選択肢3", "選択肢4"], "correctAnswer": ["選択肢1", "選択肢4"], "markerRef": null, "category": "main_idea" }`,
  truefalse: `{ "type": "truefalse", "question": "本文の内容と合うものには○、合わないものには×を付けなさい。", "hint": null, "statements": [{ "text": "文1", "correct": true }, { "text": "文2", "correct": false }, { "text": "文3", "correct": false }], "markerRef": null, "category": "main_idea" }`,
  order: `{ "type": "order", "question": "筆者の論の進め方に合うように並べ替えなさい。", "hint": null, "items": ["1番目の内容", "2番目の内容", "3番目の内容"], "markerRef": null, "category": "structure" }`,
  extract: `{ "type": "extract", "question": "筆者が最も大切だと考えているものを、本文中から抜き出しなさい。", "hint": null, "correctAnswer": "本文中の語句", "markerRef": null, "category": "main_idea" }`,
};

export function buildFormatInstructions(formats) {
  return formats.map((f) => `     ${FORMAT_INSTRUCTIONS[f]}`).join('\n');
}

export function buildFormatExamples(formats) {
  return formats.map((f) => `    ${FORMAT_EXAMPLES[f]}`).join(',\n');
}

function cleanList(list) {
  return (Array.isArray(list) ? list : []).map((o) => (typeof o === 'string' ? o.trim() : '')).filter(Boolean);
}

const hasDuplicates = (list) => new Set(list).size !== list.length;

// 正しい順と必ず異なる並びにする
function shuffleItems(items) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.some((item, i) => item !== items[i]) ? shuffled : [...shuffled.slice(1), shuffled[0]];
}

// 形式ごとに検証し、使えるデータだけに整える。成立しない設問はnull
function normalizeQuestion(q, blanks, visibleText) {
  if (!q || typeof q.question !== 'string' || !q.question.trim()) return null;
  const base = {
    type: q.type,
    question: q.question,
    hint: typeof q.hint === 'string' && q.hint.trim() ? q.hint : null,
    markerRef: Number.isInteger(q.markerRef) ? q.markerRef : null,
    charLimit: null,
    category: q.category,
  };

  switch (q.type) {
    case 'text': {
      const min = Number.isInteger(q.charLimit?.min) ? q.charLimit.min : null;
      const max = Number.isInteger(q.charLimit?.max) ? q.charLimit.max : null;
      return { ...base, charLimit: min == null && max == null ? null : { min, max } };
    }
    case 'radio': {
      const options = [...new Set(cleanList(q.options))];
      const answer = typeof q.correctAnswer === 'string' ? q.correctAnswer.trim() : '';
      if (options.length < 2) return null;
      if (q.blankRef == null) {
        // 正解が選択肢の中になければnullにし、採点時に選択肢の中から決める
        return { ...base, options, correctAnswer: options.includes(answer) ? answer : null };
      }
      // 空欄補充の正解は、本文で実際に隠した語句と一致しなければならない
      const hidden = blanks.get(q.blankRef);
      if (!hidden || hidden !== answer || !options.includes(answer)) return null;
      return { ...base, blankRef: q.blankRef, options, correctAnswer: answer };
    }
    case 'multi': {
      const options = [...new Set(cleanList(q.options))];
      const answers = [...new Set(cleanList(q.correctAnswer))];
      if (answers.length < 2 || answers.length >= options.length || !answers.every((a) => options.includes(a))) return null;
      return { ...base, options, correctAnswer: answers };
    }
    case 'truefalse': {
      const statements = (Array.isArray(q.statements) ? q.statements : [])
        .filter((s) => typeof s?.text === 'string' && s.text.trim() && typeof s.correct === 'boolean')
        .map((s) => ({ text: s.text.trim(), correct: s.correct }));
      const options = statements.map((s) => s.text);
      if (options.length < 2 || hasDuplicates(options)) return null;
      return { ...base, options, correctAnswer: statements.map((s) => (s.correct ? '○' : '×')) };
    }
    case 'order': {
      const items = cleanList(q.items);
      if (items.length < 3 || hasDuplicates(items)) return null;
      return { ...base, options: shuffleItems(items), correctAnswer: items };
    }
    case 'extract': {
      const answer = (typeof q.correctAnswer === 'string' ? toPlainText(q.correctAnswer) : '').replace(/\s/g, '').replace(/。$/, '');
      if (answer.length < EXTRACT_LENGTH.min || answer.length > EXTRACT_LENGTH.max) return null;
      if (!visibleText.includes(answer)) return null; // 本文にない、または空欄で隠れている
      return {
        ...base,
        question: `${q.question.trim()}（本文から${answer.length}字で抜き出す）`,
        correctAnswer: answer,
        charLimit: { min: answer.length, max: answer.length },
      };
    }
    default:
      return null;
  }
}

/**
 * 設問・本文・注釈をまとめて整える。
 * - 成立しない設問と、指定されていない形式の設問を除く
 * - 対応する設問がない空欄と下線部を本文から外し、下線部は①から振り直す
 * - 設問IDをq1から振り直す
 */
export function finalizePreparedReading({ markedContent, questions, annotations }, content, formats) {
  // 下線部の中の空欄は表示が崩れるため、もとの語句に戻す。空欄の中の下線部・ルビも外す
  let text = (markedContent || content)
    .replace(new RegExp(MARKER_PATTERN, 'g'), (full) => fillBlanks(full))
    .replace(/\}\}《[^》]*》/g, '}}') // 空欄に付いたふりがなは答えが分かるため外す
    .replace(BLANK_PATTERN, (_, label, word) => `{{${label}|${toPlainText(word)}}}`);

  const found = [...text.matchAll(BLANK_PATTERN)].map((m) => ({ label: m[1], word: m[2] }));
  const blanks = new Map(
    found
      .filter(({ label, word }) => found.filter((b) => b.label === label).length === 1
        && word.length <= MAX_BLANK_LENGTH && !word.includes('。'))
      .map(({ label, word }) => [label, word])
  );
  const visibleText = stripMarkerSyntax(text.replace(BLANK_PATTERN, '〓'))
    .replace(/([\u4E00-\u9FFF々]+)《([^》]+)》/g, '$1').replace(/\s/g, '');

  const usedBlanks = new Set();
  const valid = (Array.isArray(questions) ? questions : [])
    .map((q) => normalizeQuestion(q, blanks, visibleText))
    .filter((q) => q && formats.includes(getFormat(q)))
    .filter((q) => {
      if (!q.blankRef) return true;
      if (usedBlanks.has(q.blankRef)) return false;
      usedBlanks.add(q.blankRef);
      return true;
    })
    .map((q, i) => ({ ...q, id: `q${i + 1}` }));
  if (valid.length === 0) throw new Error('有効な設問がありません');

  text = text.replace(BLANK_PATTERN, (full, label, word) => (usedBlanks.has(label) ? full : word));
  const hiddenWords = [...usedBlanks].map((label) => blanks.get(label));

  return {
    ...reconcileMarkers(text, valid),
    // 空欄の答えが注釈から分かってしまわないようにする
    annotations: (Array.isArray(annotations) ? annotations : []).filter((a) =>
      typeof a?.term === 'string' && typeof a?.explanation === 'string'
      && !hiddenWords.some((w) => a.term.includes(w) || w.includes(a.term))),
  };
}

// どの設問からも参照されていない①〜⑩を本文から取り除き、残ったマーカーを①から連番に振り直す
// （設問のmarkerRefも合わせて付け替える）。
function reconcileMarkers(markedContent, questions) {
  const usedRefs = new Set(questions.map((q) => q.markerRef).filter((r) => r != null));
  const markerMap = new Map(); // 元の番号 -> 新しい番号（未使用なら null）
  let nextNumber = 1;
  for (const match of markedContent.matchAll(new RegExp(MARKER_PATTERN, 'g'))) {
    const oldNumber = CIRCLED.indexOf(match[1]) + 1;
    if (!markerMap.has(oldNumber)) {
      markerMap.set(oldNumber, usedRefs.has(oldNumber) ? nextNumber++ : null);
    }
  }

  return {
    markedContent: markedContent.replace(new RegExp(MARKER_PATTERN, 'g'), (full, circle, word) => {
      const newNumber = markerMap.get(CIRCLED.indexOf(circle) + 1);
      return newNumber == null ? word : `【${CIRCLED[newNumber - 1]}${word}】`;
    }),
    questions: questions.map((q) => (
      q.markerRef == null ? q : { ...q, markerRef: markerMap.get(q.markerRef) ?? null }
    )),
  };
}
