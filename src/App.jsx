import { useState } from 'react';
import TextSelector from './components/TextSelector';
import SentenceReader from './components/SentenceReader';
import ResultSummary from './components/ResultSummary';
import GrowthDashboard from './components/GrowthDashboard';
import ReviewNotebook from './components/ReviewNotebook';
import OnboardingGuide from './components/OnboardingGuide';
import { loadNotes, isDue } from './utils/reviewNotes';
import { clearDraft, loadDraft } from './utils/sessionDraft';
import './index.css';

const ONBOARDING_STORAGE_KEY = 'seidoku-onboarding-seen';

export default function App() {
  const [screen, setScreen] = useState('select'); // 'select' | 'reading' | 'result'
  const [selectedText, setSelectedText] = useState(null);
  const [sessionResult, setSessionResult] = useState(null);
  const [draft, setDraft] = useState(null); // 続きから再開するときの途中の学習
  const [dataVersion, setDataVersion] = useState(0); // 学習データを読み込むたびに増やし、選択画面に反映させる
  // null | 'dashboard' | 'review' | 'review-due'（今日の復習をすぐ始める）。元の画面の上に開く画面
  const [overlay, setOverlay] = useState(null);
  const [showOnboarding, setShowOnboarding] = useState(
    () => !localStorage.getItem(ONBOARDING_STORAGE_KEY)
  );

  const closeOnboarding = () => {
    localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
    setShowOnboarding(false);
  };

  const handleStart = (text) => {
    setSelectedText(text);
    setDraft(null);
    setSessionResult(null);
    setScreen('reading');
  };

  const handleResume = () => {
    const saved = loadDraft();
    if (!saved) return;
    setSelectedText(saved.text);
    setDraft(saved);
    setSessionResult(null);
    setScreen('reading');
  };

  const handleComplete = (result) => {
    clearDraft();
    setSessionResult(result);
    setScreen('result');
  };

  // 準備済みの設問をそのまま使い、同じテキストを最初から解き直す
  const handleRetry = () => {
    setDraft(null);
    setSessionResult(null);
    setScreen('reading');
  };

  const openDashboard = () => setOverlay('dashboard');
  const openReview = () => setOverlay('review');
  const dueCount = overlay ? 0 : loadNotes().filter(isDue).length;

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-inner">
          <h1>精読トレーナー</h1>
          <p>文章を一文ずつ丁寧に読む力を鍛えよう</p>
        </div>
        {!overlay && (
          <div className="header-actions">
            <button className="header-dashboard-btn" onClick={() => setShowOnboarding(true)}>
              使い方
            </button>
            <button className="header-dashboard-btn" onClick={openReview}>
              復習ノート{dueCount > 0 && <span className="header-badge">{dueCount}</span>}
            </button>
            <button className="header-dashboard-btn" onClick={openDashboard}>
              成長記録
            </button>
          </div>
        )}
      </header>
      {showOnboarding && <OnboardingGuide onClose={closeOnboarding} />}
      <main className="app-main">
        {/* 成長記録や復習ノートを開いても元の画面は破棄せず隠すだけにする（入力中の回答の消失・成績の二重保存を防ぐ） */}
        <div hidden={overlay !== null}>
          {screen === 'select' && (
            <TextSelector
              dataVersion={dataVersion}
              onStart={handleStart}
              onResume={handleResume}
              onOpenReview={() => setOverlay('review-due')}
            />
          )}
          {screen === 'reading' && selectedText && (
            <SentenceReader
              text={selectedText}
              draft={draft}
              visible={overlay === null}
              onComplete={handleComplete}
              onBack={() => setScreen('select')}
            />
          )}
          {screen === 'result' && (
            <ResultSummary
              text={selectedText}
              result={sessionResult}
              onRestart={() => setScreen('select')}
              onRetry={handleRetry}
              onViewDashboard={openDashboard}
              onViewReview={openReview}
            />
          )}
        </div>
        {overlay === 'dashboard' && (
          <GrowthDashboard
            onBack={() => setOverlay(null)}
            onDataRestored={() => setDataVersion((v) => v + 1)}
          />
        )}
        {(overlay === 'review' || overlay === 'review-due') && (
          <ReviewNotebook startDue={overlay === 'review-due'} onBack={() => setOverlay(null)} />
        )}
      </main>
    </div>
  );
}
