// 途中の学習を1件だけ保存し、画面を閉じても続きから再開できるようにする
const STORAGE_KEY = 'seidoku-draft';
const PHASES = ['preview', 'question', 'feedback'];

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

// { savedAt, text, phase, answers, hintUsedIds, unsureIds, feedback }
export function loadDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(STORAGE_KEY));
    const valid = isObject(d) && isObject(d.text) && isObject(d.answers)
      && typeof d.text.title === 'string' && typeof d.text.content === 'string'
      && Array.isArray(d.text.sentences) && Array.isArray(d.text.questions) && d.text.questions.length > 0
      && Array.isArray(d.hintUsedIds) && Array.isArray(d.unsureIds)
      && PHASES.includes(d.phase) && (d.phase !== 'feedback' || Array.isArray(d.feedback?.feedbackItems));
    return valid ? d : null;
  } catch {
    return null;
  }
}

export function saveDraft({ phase, ...draft }) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      ...draft,
      // 採点中に閉じた場合は、回答し終えたところから再開する
      phase: phase === 'submitting' ? 'question' : phase,
      savedAt: new Date().toISOString(),
    }));
  } catch {
    // 容量不足や、localStorageが使えない環境では保存しない
  }
}

export function clearDraft() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // 無視する
  }
}
