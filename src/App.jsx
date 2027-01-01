import { useEffect, useRef, useState } from 'react';
import TextSelector from './components/TextSelector';
import SentenceReader from './components/SentenceReader';
import ResultSummary from './components/ResultSummary';
import GrowthDashboard from './components/GrowthDashboard';
import ReviewNotebook from './components/ReviewNotebook';
import OnboardingGuide from './components/OnboardingGuide';
import { readEntry, useAppHistory } from './hooks/useAppHistory';
import { HOME, canShow } from './utils/navigation';
import { byReviewDate, loadNotes, isDue } from './utils/reviewNotes';
import { clearDraft, loadDraft } from './utils/sessionDraft';
import './index.css';

const ONBOARDING_STORAGE_KEY = 'seidoku-onboarding-seen';

const createId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const hasNote = (id) => loadNotes().some((n) => n.id === id);

// 保存してある途中の学習から、学習の状態を作る
const sessionFromDraft = (sid, draft) => ({
  sid, draft, text: draft.text, result: null, status: draft.phase === 'feedback' ? 'graded' : 'active',
});

// 再読み込みしたときは同じ位置を開く。途中の学習が残っていないなど、開けない場合は選択画面にする
function restoreLocation() {
  const nav = readEntry();
  const home = { nav: HOME, session: null };
  if (nav.modal === 'fulltext' || (nav.noteId && !hasNote(nav.noteId))) return home;
  if (nav.screen === 'select') return { nav, session: null };
  const draft = nav.screen === 'reading' ? loadDraft() : null;
  return draft ? { nav, session: sessionFromDraft(nav.sid, draft) } : home;
}

export default function App() {
  const [initial] = useState(restoreLocation);
  // 今の学習 { sid, text, draft（再開するときの内容）, result, status: 'active' | 'graded' | 'done' }
  const [session, setSessionState] = useState(initial.session);
  const sessionRef = useRef(initial.session);
  const setSession = (next) => {
    sessionRef.current = next;
    setSessionState(next);
  };

  const { nav, push, replace, back, goHome } = useAppHistory({
    initialNav: initial.nav,
    onMove: (entry, current) => {
      const allowed = canShow(entry, current, sessionRef.current, { hasDraft: () => loadDraft() !== null, hasNote });
      if (!allowed) return false;
      if (entry.screen === 'reading' && current.screen !== 'reading') {
        setSession(sessionFromDraft(entry.sid, loadDraft()));
      }
      return true;
    },
  });
  const { screen, overlay } = nav;

  const [pendingText, setPendingText] = useState(null); // 準備が終わり、これから読む文章
  const [dataVersion, setDataVersion] = useState(0); // 学習データを読み込むたびに増やし、選択画面に反映させる
  const [firstVisit, setFirstVisit] = useState(() => !localStorage.getItem(ONBOARDING_STORAGE_KEY));

  const closeOnboarding = () => {
    localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
    setFirstVisit(false);
    if (nav.modal === 'guide') back();
  };

  const startReading = (text) => {
    const sid = createId();
    setSession({ sid, text, draft: null, result: null, status: 'active' });
    push({ screen: 'reading', step: 'preview', sid });
  };

  // 準備中に成長記録などを開いていたら、閉じてから始める
  useEffect(() => {
    if (!pendingText || overlay || nav.modal) return;
    setPendingText(null);
    if (screen === 'select') startReading(pendingText);
  }, [pendingText, nav]);

  const handleResume = () => {
    const draft = loadDraft();
    if (!draft) return;
    const sid = createId();
    setSession(sessionFromDraft(sid, draft));
    push({ screen: 'reading', step: 'preview', sid });
    if (draft.phase !== 'preview') push({ step: 'question' });
  };

  const handleComplete = (result) => {
    clearDraft();
    setSession({ ...sessionRef.current, result, status: 'done' });
    replace({ screen: 'result', step: null });
  };

  const openDashboard = () => push({ overlay: 'dashboard' });
  const openReview = () => push({ overlay: 'review' });
  // 今日の復習をすぐ始める。戻ると復習ノートの一覧になる
  const startReview = () => {
    openReview();
    const note = byReviewDate(loadNotes()).find(isDue);
    if (note) push({ noteId: note.id });
  };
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
            <button className="header-dashboard-btn" onClick={() => push({ modal: 'guide' })}>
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
      {(firstVisit || nav.modal === 'guide') && <OnboardingGuide onClose={closeOnboarding} />}
      <main className="app-main">
        {/* 成長記録や復習ノートを開いても元の画面は破棄せず隠すだけにする（入力中の回答の消失・成績の二重保存を防ぐ） */}
        <div hidden={overlay !== null}>
          {screen === 'select' && (
            <TextSelector
              dataVersion={dataVersion}
              onStart={setPendingText}
              onResume={handleResume}
              onOpenReview={startReview}
              fullTextOpen={nav.modal === 'fulltext'}
              onOpenFullText={() => push({ modal: 'fulltext' })}
              onCloseFullText={back}
            />
          )}
          {screen === 'reading' && session && (
            <SentenceReader
              key={session.sid}
              text={session.text}
              draft={session.draft}
              step={nav.step}
              visible={overlay === null}
              onStartQuestions={() => push({ step: 'question' })}
              onGraded={() => setSession({ ...sessionRef.current, status: 'graded' })}
              onComplete={handleComplete}
              onBack={goHome}
            />
          )}
          {screen === 'result' && session?.result && (
            <ResultSummary
              text={session.text}
              result={session.result}
              onRestart={goHome}
              onRetry={() => startReading(session.text)} // 準備済みの設問をそのまま使い、最初から解き直す
              onViewDashboard={openDashboard}
              onViewReview={openReview}
            />
          )}
        </div>
        {overlay === 'dashboard' && (
          <GrowthDashboard
            onBack={back}
            onDataRestored={() => setDataVersion((v) => v + 1)}
          />
        )}
        {overlay === 'review' && (
          <ReviewNotebook
            noteId={nav.noteId}
            onOpenNote={(note) => push({ noteId: note.id })}
            onBack={back}
          />
        )}
      </main>
    </div>
  );
}
