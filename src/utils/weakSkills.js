import { SKILL_CATEGORIES } from '../data/skillCategories.js';
import { loadHistory } from './growthHistory.js';

const STORAGE_KEY = 'seidoku-focus-weak-skills';
const RECENT_SESSIONS = 10;
const MIN_QUESTIONS = 3; // これより少ない出題数では苦手と判断しない
const WEAK_RATE = 0.7;
const MAX_WEAK_SKILLS = 2;

// 直近の成績から、正答率の低いスキルを低い順に最大2つ返す
export function getWeakSkills() {
  const sessions = loadHistory().slice(-RECENT_SESSIONS);
  return SKILL_CATEGORIES
    .map((c) => {
      const stats = sessions.map((s) => s.categories?.[c.key]).filter(Boolean);
      const total = stats.reduce((sum, s) => sum + (s.total ?? 0), 0);
      const correct = stats.reduce((sum, s) => sum + (s.correct ?? 0), 0);
      return { ...c, total, rate: total > 0 ? correct / total : null };
    })
    .filter((c) => c.total >= MIN_QUESTIONS && c.rate < WEAK_RATE)
    .sort((a, b) => a.rate - b.rate)
    .slice(0, MAX_WEAK_SKILLS);
}

export function isFocusEnabled() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setFocusEnabled(enabled) {
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off');
  } catch {
    // 無視する
  }
}
