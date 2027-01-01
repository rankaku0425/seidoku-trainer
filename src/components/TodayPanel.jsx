import { useState } from 'react';
import { buildTodayPlan } from '../utils/todayPlan';
import { loadHistory } from '../utils/growthHistory';
import { loadNotes } from '../utils/reviewNotes';
import { clearDraft, loadDraft } from '../utils/sessionDraft';
import { sampleTexts } from '../data/sampleTexts';

const draftStatus = ({ phase, answered, total }) => {
  if (phase === 'preview') return '本文を読むところから';
  if (phase === 'feedback') return '採点結果を見るところから';
  return `${total}問中${answered}問に回答済み`;
};

// 選択画面の上に出す「今日やること」。初めて使う人には何も表示しない
export default function TodayPanel({ startLabel, disabled, onResume, onOpenReview, onStartSample }) {
  const [, refresh] = useState(0);
  const plan = buildTodayPlan({
    history: loadHistory(),
    notes: loadNotes(),
    draft: loadDraft(),
    samples: sampleTexts,
  });
  if (!plan) return null;
  const { draft, review, reading } = plan;

  const handleDiscard = () => {
    if (!window.confirm('途中の学習を削除しますか？ 回答は元に戻せません。')) return;
    clearDraft();
    refresh((n) => n + 1);
  };

  return (
    <section className="today-panel" aria-labelledby="today-title">
      <h3 id="today-title">今日やること</h3>
      <ul>
        {draft && (
          <li>
            <div className="today-info">
              <p className="today-name">途中の学習</p>
              <p className="today-detail">「{draft.title}」{draftStatus(draft)}</p>
            </div>
            <div className="today-actions">
              <button className="btn-secondary" onClick={handleDiscard} disabled={disabled}>削除</button>
              <button className="btn-primary" onClick={onResume} disabled={disabled}>続きから再開</button>
            </div>
          </li>
        )}
        {review && (
          <li>
            <div className="today-info">
              <p className="today-name">{review.due > 0 ? `復習 ${review.due}問` : '復習'}</p>
              <p className="today-detail">
                {review.due > 0 ? '間違えた設問などを解き直します' : `今日の分はありません（復習ノートに${review.total}問）`}
              </p>
            </div>
            {review.due > 0 && (
              <div className="today-actions">
                <button className="btn-primary" onClick={onOpenReview} disabled={disabled}>復習を始める</button>
              </div>
            )}
          </li>
        )}
        {reading?.sample && (
          <li>
            <div className="today-info">
              <p className="today-name">{reading.doneToday > 0 ? `今日は${reading.doneToday}本読みました` : '文章を1本読む'}</p>
              <p className="today-detail">
                {reading.doneToday > 0 ? '続けて読むなら' : 'おすすめ'}: 「{reading.sample.title}」（{reading.sample.level}）
              </p>
            </div>
            <div className="today-actions">
              <button
                className={reading.doneToday > 0 ? 'btn-secondary' : 'btn-primary'}
                onClick={() => onStartSample(reading.sample)}
                disabled={disabled}
              >
                {startLabel ?? 'この文章を読む'}
              </button>
            </div>
          </li>
        )}
      </ul>
    </section>
  );
}
