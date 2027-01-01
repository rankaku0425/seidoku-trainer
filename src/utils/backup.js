import { loadHistory, replaceHistory } from './growthHistory.js';
import { loadNotes, isSameNote, replaceNotes, REVIEW_INTERVALS } from './reviewNotes.js';
import { loadFormats, saveFormats } from './questionSettings.js';
import { isFocusEnabled, setFocusEnabled } from './weakSkills.js';

const APP_ID = 'seidoku-trainer';
const VERSION = 1;

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const isString = (v) => typeof v === 'string';
const isOptional = (v, check) => v == null || check(v);
const isStrings = (v) => Array.isArray(v) && v.every(isString);
const isCount = (v) => Number.isInteger(v) && v >= 0;
const isDate = (v) => isString(v) && !Number.isNaN(Date.parse(v));

function isValidSession(s) {
  return isObject(s) && isString(s.id) && isDate(s.date) && isString(s.title)
    && isCount(s.correctCount) && isCount(s.totalCount)
    && isObject(s.categories)
    && isOptional(s.causes, (c) => isObject(c) && Object.values(c).every(isCount))
    && Object.values(s.categories).every((c) => isObject(c) && isCount(c.correct) && isCount(c.total));
}

function isValidQuestion(q) {
  if (!isObject(q) || !isString(q.id) || !isString(q.question)) return false;
  if (![q.category, q.blankRef].every((v) => isOptional(v, isString))) return false;
  if (!isOptional(q.charLimit, (c) => isObject(c) && [c.min, c.max].every((n) => isOptional(n, isCount)))) return false;
  switch (q.type) {
    case 'radio':
      return isStrings(q.options) && isString(q.correctAnswer);
    case 'multi':
      return isStrings(q.options) && isStrings(q.correctAnswer);
    case 'truefalse':
    case 'order':
      return isStrings(q.options) && isStrings(q.correctAnswer) && q.options.length === q.correctAnswer.length;
    case 'extract':
      return isString(q.correctAnswer);
    default:
      return q.type === 'text';
  }
}

function isValidNote(n) {
  return isObject(n) && isString(n.id) && isDate(n.savedAt) && isDate(n.nextReviewAt)
    && isCount(n.stage) && n.stage < REVIEW_INTERVALS.length
    && isString(n.title) && isString(n.markedContent)
    && [n.leadText, n.evidence, n.source].every((v) => isOptional(v, isString))
    && isValidQuestion(n.question)
    && isOptional(n.optionNotes, (notes) => Array.isArray(notes)
      && notes.every((o) => isOptional(o, (v) => isObject(v) && isString(v.cause) && isString(v.reason))));
}

export function createBackup() {
  return {
    app: APP_ID,
    version: VERSION,
    exportedAt: new Date().toISOString(),
    history: loadHistory(),
    notes: loadNotes(),
    settings: { formats: loadFormats(), focusWeak: isFocusEnabled() },
  };
}

/**
 * 書き出したファイルの中身を確かめて読む。壊れた記録は除き、その数を skipped で返す。
 * このアプリのファイルでなければ例外を投げる（messageは画面に表示する）
 */
export function parseBackup(fileText) {
  let data;
  try {
    data = JSON.parse(fileText);
  } catch {
    throw new Error('ファイルを読み取れませんでした。書き出したファイルを選んでください。');
  }
  if (!isObject(data) || data.app !== APP_ID || !Array.isArray(data.history) || !Array.isArray(data.notes)) {
    throw new Error('精読トレーナーから書き出したファイルではありません。');
  }
  if (!(data.version <= VERSION)) {
    throw new Error('新しい形式のファイルです。ページを再読み込みしてから、もう一度お試しください。');
  }
  const history = data.history.filter(isValidSession);
  const notes = data.notes.filter(isValidNote);
  return {
    exportedAt: isDate(data.exportedAt) ? data.exportedAt : null,
    history,
    notes,
    settings: isObject(data.settings) ? data.settings : {},
    skipped: data.history.length + data.notes.length - history.length - notes.length,
  };
}

/**
 * 読み込んだ内容を反映する。
 *   mode 'merge'   今の記録に加える。重なる記録と設定は、今のものを残す
 *   mode 'replace' 今の記録と設定をファイルの内容に置き換える
 * 返り値: 保存できたか。できなければ元の記録のままにする
 */
export function restoreBackup(backup, mode) {
  const currentHistory = loadHistory();
  const currentNotes = loadNotes();
  const merge = mode === 'merge';
  const history = merge
    ? [...currentHistory, ...backup.history.filter((s) => !currentHistory.some((c) => c.id === s.id))]
    : [...backup.history];
  const notes = merge
    ? [...currentNotes, ...backup.notes.filter((n) => !currentNotes.some((c) => c.id === n.id || isSameNote(c, n)))]
    : [...backup.notes];
  history.sort((a, b) => new Date(a.date) - new Date(b.date));
  notes.sort((a, b) => new Date(a.savedAt) - new Date(b.savedAt));

  if (!replaceHistory(history) || !replaceNotes(notes)) {
    replaceHistory(currentHistory);
    replaceNotes(currentNotes);
    return false;
  }
  if (!merge) {
    if (isStrings(backup.settings.formats)) saveFormats(backup.settings.formats);
    if (typeof backup.settings.focusWeak === 'boolean') setFocusEnabled(backup.settings.focusWeak);
  }
  return true;
}
