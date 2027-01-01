const STORAGE_KEY = 'seidoku-review-notes';
const MAX_NOTES = 100;

// 正解するたびに次の復習までの日数を延ばし、最後まで正解したらノートから外す
export const REVIEW_INTERVALS = [1, 3, 7, 14];

function dateAfterDays(days) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

export function loadNotes() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// 保存した順のノートをまとめて保存する。返り値: 保存できたか
export function replaceNotes(notes) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes.slice(-MAX_NOTES)));
    return true;
  } catch {
    return false; // 容量不足や、localStorageが使えない環境
  }
}

export function isDue(note) {
  return new Date(note.nextReviewAt) <= new Date();
}

export const byReviewDate = (notes) => [...notes].sort((a, b) => new Date(a.nextReviewAt) - new Date(b.nextReviewAt));

// 同じ文章の同じ設問か
export function isSameNote(a, b) {
  return a.markedContent === b.markedContent && a.question.question === b.question.question;
}

// 復習が必要か（間違えた、または正解でも自信がなかった）
export function needsReview(feedbackItem, unsureIds = []) {
  return !feedbackItem.correct || unsureIds.includes(feedbackItem.id);
}

/**
 * 復習が必要な設問をノートに加える。同じ文章の同じ設問があれば置き換え、最初の間隔に戻す。
 * 返り値: 保存できたか
 */
export function addReviewNotes(text, result) {
  const questions = result.questions ?? [];
  const added = (result.feedbackItems ?? []).filter((fi) => needsReview(fi, result.unsureIds)).flatMap((fi) => {
    const question = questions.find((q) => q.id === fi.id);
    if (!question) return [];
    return [{
      id: `${Date.now()}-${fi.id}-${Math.random().toString(36).slice(2, 8)}`,
      savedAt: new Date().toISOString(),
      stage: 0,
      nextReviewAt: dateAfterDays(REVIEW_INTERVALS[0]),
      title: text.title,
      source: text.source ?? '',
      leadText: text.leadText ?? null,
      markedContent: text.markedContent ?? text.content,
      // 選択問題の正解は採点時に決まることがあるため、採点で使った正解を残す
      question: question.type === 'radio' ? { ...question, correctAnswer: fi.actual } : question,
      evidence: fi.evidence ?? null,
      optionNotes: fi.optionNotes ?? null,
      unsure: fi.correct === true, // 正解だが自信がなかった設問
    }];
  });
  if (added.length === 0) return true;

  const kept = loadNotes().filter((n) => !added.some((a) => isSameNote(a, n)));
  return replaceNotes([...kept, ...added]);
}

/**
 * 復習の結果を反映する。
 * 返り値: 'graduated'（全段階を終えて外した） | 'advanced' | 'early'（予定日前の正解。予定は変えない） | 'reset'
 */
export function recordReview(id, correct) {
  const notes = loadNotes();
  const note = notes.find((n) => n.id === id);
  if (!note) return null;

  if (!correct) {
    replaceNotes(notes.map((n) => (n.id === id ? { ...n, stage: 0, nextReviewAt: dateAfterDays(REVIEW_INTERVALS[0]) } : n)));
    return 'reset';
  }
  if (!isDue(note)) return 'early';

  const stage = note.stage + 1;
  if (stage >= REVIEW_INTERVALS.length) {
    removeNote(id);
    return 'graduated';
  }
  replaceNotes(notes.map((n) => (n.id === id ? { ...n, stage, nextReviewAt: dateAfterDays(REVIEW_INTERVALS[stage]) } : n)));
  return 'advanced';
}

export function removeNote(id) {
  replaceNotes(loadNotes().filter((n) => n.id !== id));
}
