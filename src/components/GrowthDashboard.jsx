import { useMemo, useState } from 'react';
import { SKILL_CATEGORIES } from '../data/skillCategories';
import { loadHistory, aggregateCategoryStats } from '../utils/growthHistory';
import { countCauses } from '../utils/mistakes';
import RadarChart from './RadarChart';
import DataTransfer from './DataTransfer';

// 今の傾向が分かるよう、間違いの原因は最近の記録だけで数える
const RECENT_SESSIONS = 10;

export default function GrowthDashboard({ onBack, onDataRestored }) {
  const [history, setHistory] = useState(loadHistory);

  const overallStats = useMemo(() => aggregateCategoryStats(history), [history]);
  const pastStats = useMemo(
    () => aggregateCategoryStats(history.slice(0, -1)),
    [history]
  );
  const latestStats = useMemo(() => {
    const latest = history[history.length - 1];
    return latest ? aggregateCategoryStats([latest]) : null;
  }, [history]);

  const axes = SKILL_CATEGORIES.map((c) => c.label);

  const datasets = [
    {
      label: 'これまでの平均',
      color: '#16324a',
      values: SKILL_CATEGORIES.map((c) => pastStats[c.key] ?? 0),
    },
    {
      label: '直近の学習',
      color: '#e2622c',
      values: SKILL_CATEGORIES.map((c) => latestStats?.[c.key] ?? overallStats[c.key] ?? 0),
    },
  ];

  const causes = useMemo(() => countCauses(history.slice(-RECENT_SESSIONS)), [history]);

  const hasData = history.length > 0;

  return (
    <div className="growth-dashboard">
      <div className="dashboard-header">
        <h2>成長記録</h2>
        <button className="btn-secondary" onClick={onBack}>戻る</button>
      </div>

      {!hasData && (
        <p className="dashboard-empty">
          まだ学習記録がありません。文章を読んで問題に答えると、ここにスキル別の成長グラフが表示されます。
        </p>
      )}

      {hasData && (
        <>
          <div className="dashboard-chart-wrap">
            <RadarChart axes={axes} datasets={datasets} />
            <div className="dashboard-legend">
              {datasets.map((ds) => (
                <span key={ds.label} className="legend-item">
                  <span className="legend-swatch" style={{ background: ds.color }} />
                  {ds.label}
                </span>
              ))}
            </div>
          </div>

          <div className="dashboard-category-list">
            {SKILL_CATEGORIES.map((c) => {
              const rate = overallStats[c.key];
              return (
                <div key={c.key} className="category-row">
                  <span className="category-name">{c.label}</span>
                  <div className="category-bar-track">
                    <div
                      className="category-bar-fill"
                      style={{ width: `${rate != null ? Math.round(rate * 100) : 0}%` }}
                    />
                  </div>
                  <span className="category-rate">
                    {rate != null ? `${Math.round(rate * 100)}%` : '未学習'}
                  </span>
                </div>
              );
            })}
          </div>

          {causes.length > 0 && (
            <>
              <h3 className="dashboard-history-title">間違いの傾向（直近{RECENT_SESSIONS}回）</h3>
              <p className="cause-advice">
                最も多いのは「{causes[0].label}」です。{causes[0].advice}
              </p>
              <div className="dashboard-category-list cause-list">
                {causes.map((c) => (
                  <div key={c.key} className="category-row">
                    <span className="category-name">{c.label}</span>
                    <div className="category-bar-track">
                      <div className="category-bar-fill" style={{ width: `${(c.count / causes[0].count) * 100}%` }} />
                    </div>
                    <span className="category-rate">{c.count}回</span>
                  </div>
                ))}
              </div>
            </>
          )}

          <h3 className="dashboard-history-title">学習履歴</h3>
          <ul className="dashboard-history-list">
            {[...history].reverse().map((s) => (
              <li key={s.id} className="history-item">
                <span className="history-date">
                  {new Date(s.date).toLocaleDateString('ja-JP')}
                </span>
                <span className="history-title">{s.title}</span>
                <span className="history-score">
                  {s.correctCount}/{s.totalCount}問正解
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      <DataTransfer
        onRestored={() => {
          setHistory(loadHistory());
          onDataRestored();
        }}
      />
    </div>
  );
}
