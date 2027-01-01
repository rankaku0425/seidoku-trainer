import { QUESTION_FORMATS } from './questionFormats.js';

const STORAGE_KEY = 'seidoku-question-formats';
const ALL_FORMATS = QUESTION_FORMATS.map((f) => f.key);

// 出題する形式。未設定や不正な値ならすべての形式
export function loadFormats() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    const valid = ALL_FORMATS.filter((f) => Array.isArray(saved) && saved.includes(f));
    return valid.length > 0 ? valid : ALL_FORMATS;
  } catch {
    return ALL_FORMATS;
  }
}

export function saveFormats(formats) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(formats));
  } catch {
    // 無視する
  }
}
