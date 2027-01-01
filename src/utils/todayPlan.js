import { isDue } from './reviewNotes.js';
import { isAnswered } from './questionFormats.js';

const isToday = (date) => new Date(date).toDateString() === new Date().toDateString();

// まだ学習していないサンプルを先頭から選ぶ。すべて学習済みなら、最後に学習したのが最も古いものにする
function recommendSample(history, samples) {
  const lastIndex = (title) => history.findLastIndex((s) => s.title === title);
  return [...samples].sort((a, b) => lastIndex(a.title) - lastIndex(b.title))[0] ?? null;
}

/**
 * 「今日やること」の内容を決める。初めて使う人（記録も途中の学習もない）にはnullを返す。
 * 返り値: { draft, review: { due, total } | null, reading: { doneToday, sample } | null }
 */
export function buildTodayPlan({ history, notes, draft, samples }) {
  const experienced = history.length > 0 || notes.length > 0;
  if (!experienced && !draft) return null;
  const questions = draft?.text.questions ?? [];
  return {
    draft: draft && {
      title: draft.text.title,
      phase: draft.phase,
      answered: questions.filter((q) => isAnswered(q, draft.answers[q.id])).length,
      total: questions.length,
    },
    review: notes.length > 0 ? { due: notes.filter(isDue).length, total: notes.length } : null,
    // 途中の学習があるときは、新しい文章より先に続きを勧める
    reading: experienced && !draft
      ? { doneToday: history.filter((s) => isToday(s.date)).length, sample: recommendSample(history, samples) }
      : null,
  };
}
