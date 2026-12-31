import { useState } from 'react';
import TextSelector from './components/TextSelector';
import SentenceReader from './components/SentenceReader';
import ResultSummary from './components/ResultSummary';
import GrowthDashboard from './components/GrowthDashboard';
import OnboardingGuide from './components/OnboardingGuide';
import './index.css';

const ONBOARDING_STORAGE_KEY = 'seidoku-onboarding-seen';

export default function App() {
  const [screen, setScreen] = useState('select'); // 'select' | 'reading' | 'result'
  const [selectedText, setSelectedText] = useState(null);
  const [sessionResult, setSessionResult] = useState(null);
  const [showDashboard, setShowDashboard] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(
    () => !localStorage.getItem(ONBOARDING_STORAGE_KEY)
  );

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

  const openDashboard = () => setShowDashboard(true);

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-inner">
          <h1>精読トレーナー</h1>
          <p>文章を一文ずつ丁寧に読む力を鍛えよう</p>
        </div>
        {!showDashboard && (
          <div className="header-actions">
            <button className="header-dashboard-btn" onClick={() => setShowOnboarding(true)}>
              使い方
            </button>
            <button className="header-dashboard-btn" onClick={openDashboard}>
              成長記録
            </button>
          </div>
        )}
      </header>
      {showOnboarding && <OnboardingGuide onClose={closeOnboarding} />}
      <main className="app-main">
        {/* 成長記録を開いても元の画面は破棄せず隠すだけにする（入力中の回答の消失・成績の二重保存を防ぐ） */}
        <div hidden={showDashboard}>
          {screen === 'select' && <TextSelector onStart={handleStart} />}
          {screen === 'reading' && selectedText && (
            <SentenceReader
              text={selectedText}
              visible={!showDashboard}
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
            />
          )}
        </div>
        {showDashboard && <GrowthDashboard onBack={() => setShowDashboard(false)} />}
      </main>
    </div>
  );
}
