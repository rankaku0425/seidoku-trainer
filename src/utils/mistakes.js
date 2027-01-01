// 間違いの原因と、選択肢ごとの「なぜ違うのか」の扱い。サーバーの採点と画面の表示・復習で同じものを使う
export const MISTAKE_CAUSES = [
  { key: 'missed', label: '読み落とし', guide: '本文に書いてあることを見落としている', advice: '答えを選ぶ前に、根拠になる文を本文で探しましょう。' },
  { key: 'overstated', label: '言い過ぎ', guide: '「すべて」「必ず」など、本文より強い・広い言い方になっている', advice: '「すべて」「必ず」「だけ」などの強い言葉が、本文にもあるか確かめましょう。' },
  { key: 'unfounded', label: '本文にない内容', guide: '本文に書かれていないこと、または想像で補ったこと', advice: '自分の知識や想像ではなく、本文に書いてあることだけで判断しましょう。' },
  { key: 'reversed', label: '関係の取り違え', guide: '原因と結果、順序、対比、肯定と否定などを逆にしている', advice: '「なぜなら」「しかし」などを手がかりに、原因と結果や順序を整理しましょう。' },
  { key: 'reference', label: '指示語・接続語の取り違え', guide: '「これ」「それ」が指すものや、文のつながりを取り違えている', advice: '指示語は直前の文に戻り、指す内容を当てはめて読み直しましょう。' },
  { key: 'vocabulary', label: '語句の取り違え', guide: '語句の意味を誤って捉えている', advice: '知っている語句でも、前後の文に合う意味かどうかを確かめましょう。' },
  { key: 'partial', label: '要点の不足', guide: '一部の内容だけで、全体や大切な要素が足りない', advice: '設問が求めている内容をすべて含んでいるか、答えた後に見直しましょう。' },
  { key: 'condition', label: '条件の見落とし', guide: '字数や「抜き出す」などの設問の条件を満たしていない', advice: '字数や答え方の条件に印を付けてから、答えを書きましょう。' },
];

export function getCause(key) {
  return MISTAKE_CAUSES.find((c) => c.key === key) ?? null;
}

// 選択肢（または判定する文）ごとに違う理由を示せる形式か
export function hasOptionNotes(q) {
  return ['radio', 'multi', 'truefalse'].includes(q.type);
}

/**
 * 回答のうち間違っていた選択肢と、その理由を返す。
 * notesはoptionsと同じ並びの { cause, reason } またはnull（正解の選択肢と、理由が得られなかったもの）
 */
export function getWrongNotes(q, answer, notes) {
  if (!hasOptionNotes(q) || !Array.isArray(notes)) return [];
  const isWrong = (option, i) => {
    if (q.type === 'truefalse') return answer?.[i] !== q.correctAnswer[i];
    return q.type === 'multi' ? (answer ?? []).includes(option) : answer === option;
  };
  return q.options.flatMap((option, i) => (notes[i] && isWrong(option, i) ? [{ option, ...notes[i] }] : []));
}

/**
 * AIが書いた理由を確かめ、optionsと同じ並びに整える。
 * 正解の選択肢に付いた理由、番号や原因が不正なものは使わない。1つも残らなければnull
 */
export function normalizeOptionNotes(q, correctAnswer, raw) {
  if (!hasOptionNotes(q) || !Array.isArray(raw)) return null;
  const notes = q.options.map((option, i) => {
    const note = raw.find((n) => n?.number === i + 1);
    const reason = typeof note?.reason === 'string' ? note.reason.trim() : '';
    if (!reason) return null;
    if (q.type === 'truefalse') {
      // 本文に合う文を×にした場合は、本文にある内容を見落としている
      const cause = correctAnswer[i] === '○' ? 'missed' : note.cause;
      return getCause(cause) ? { cause, reason } : null;
    }
    const isCorrect = q.type === 'multi' ? correctAnswer.includes(option) : correctAnswer === option;
    return !isCorrect && getCause(note.cause) ? { cause: note.cause, reason } : null;
  });
  return notes.some(Boolean) ? notes : null;
}

// 間違えた設問の原因（重複なし）。選択肢の理由があればその原因、なければ採点時にAIが選んだ原因
export function getMistakeCauses(q, answer, notes, cause = null) {
  const causes = getWrongNotes(q, answer, notes).map((n) => n.cause);
  if (causes.length > 0) return [...new Set(causes)];
  return getCause(cause) ? [cause] : [];
}

// 学習記録にある原因を数え、多い順に返す
export function countCauses(sessions) {
  return MISTAKE_CAUSES
    .map((c) => ({ ...c, count: sessions.reduce((sum, s) => sum + (s.causes?.[c.key] ?? 0), 0) }))
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count);
}
