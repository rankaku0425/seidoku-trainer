import { useEffect, useState } from 'react';
import TextSelector from './components/TextSelector';
import SentenceReader from './components/SentenceReader';
import ResultSummary from './components/ResultSummary';
import GrowthDashboard from './components/GrowthDashboard';
import ReviewNotebook from './components/ReviewNotebook';
import AccessGate from './components/AccessGate';
import OnboardingGuide from './components/OnboardingGuide';
import { ACCESS_REQUIRED_EVENT, checkAccess } from './utils/api';
import { loadNotes, isDue } from './utils/reviewNotes';
import './index.css';

const ONBOARDING_STORAGE_KEY = 'seidoku-onboarding-seen';

export default function App() {
  const [screen, setScreen] = useState('select'); // 'select' | 'reading' | 'result'
  const [selectedText, setSelectedText] = useState(null);
  const [sessionResult, setSessionResult] = useState(null);
  const [overlay, setOverlay] = useState(null); // null | 'dashboard' | 'review'（元の画面の上に開く画面）
  const [needsAccess, setNeedsAccess] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(
    () => !localStorage.getItem(ONBOARDING_STORAGE_KEY)
  );

  useEffect(() => {
    const requireCode = () => setNeedsAccess(true);
    window.addEventListener(ACCESS_REQUIRED_EVENT, requireCode);
    checkAccess()
      .then(({ required, granted }) => setNeedsAccess(required && !granted))
      .catch(() => {}); // 確認できないだけなら利用を妨げない。必要なら各APIが401を返す
    return () => window.removeEventListener(ACCESS_REQUIRED_EVENT, requireCode);
  }, []);

  const closeOnboarding = () => {
    localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
    setShowOnboarding(false);
  };

  const handleStart = (text) => {
    setSelectedText(text);
    setSessionResult(null);
    setScreen('reading');
  };

  const handleComplete = (result) => {
    setSessionResult(result);
    setScreen('result');
  };

  // 準備済みの設問をそのまま使い、同じテキストを最初から解き直す
  const handleRetry = () => {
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
      {needsAccess && <AccessGate onGranted={() => setNeedsAccess(false)} />}
      {showOnboarding && !needsAccess && <OnboardingGuide onClose={closeOnboarding} />}
      <main className="app-main">
        {/* 成長記録や復習ノートを開いても元の画面は破棄せず隠すだけにする（入力中の回答の消失・成績の二重保存を防ぐ） */}
        <div hidden={overlay !== null}>
          {screen === 'select' && <TextSelector onStart={handleStart} />}
          {screen === 'reading' && selectedText && (
            <SentenceReader
              text={selectedText}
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
        {overlay === 'dashboard' && <GrowthDashboard onBack={() => setOverlay(null)} />}
        {overlay === 'review' && <ReviewNotebook onBack={() => setOverlay(null)} />}
      </main>
    </div>
  );
}
