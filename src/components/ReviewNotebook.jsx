import { useRef, useState } from 'react';
import QuestionPanel from './QuestionPanel';
import FeedbackPanel from './FeedbackPanel';
import MarkedText from './MarkedText';
import { postJson } from '../utils/api';
import { loadNotes, isDue, recordReview, removeNote, REVIEW_INTERVALS } from '../utils/reviewNotes';
import { formatAnswer, getFormatLabel, gradeAnswer, isAutoGraded } from '../utils/questionFormats';
import { getMistakeCauses } from '../utils/mistakes';
import TextSheet from './TextSheet';
import { getCategoryLabel } from '../data/skillCategories';

const OUTCOME_MESSAGES = {
  graduated: 'すべての復習を終えました。この設問をノートから外します。',
  advanced: '正解です。次の復習日を先に延ばしました。',
  early: '正解です。予定日より前の練習なので、復習日はそのままです。',
  reset: 'もう一度、明日から復習しましょう。',
};

const byReviewDate = (notes) => [...notes].sort((a, b) => new Date(a.nextReviewAt) - new Date(b.nextReviewAt));

export default function ReviewNotebook({ startDue = false, onBack }) {
  const [notes, setNotes] = useState(loadNotes);
  const [active, setActive] = useState(() => (startDue ? byReviewDate(notes).find(isDue) ?? null : null));

  if (active) {
    return (
      <ReviewSession
        note={active}
        onClose={() => {
          setNotes(loadNotes());
          setActive(null);
        }}
      />
    );
  }

  const sorted = byReviewDate(notes);
  const dueCount = notes.filter(isDue).length;

  const handleRemove = (note) => {
    if (!window.confirm('この設問を復習ノートから削除しますか？')) return;
    removeNote(note.id);
    setNotes(loadNotes());
  };

  return (
    <div className="growth-dashboard review-notebook">
      <div className="dashboard-header">
        <h2>復習ノート</h2>
        <button className="btn-secondary" onClick={onBack}>戻る</button>
      </div>

      {notes.length === 0 ? (
        <p className="dashboard-empty">
          復習する設問はありません。間違えた設問と「自信なし」を付けた設問は、結果画面を開いたときに自動でここへ保存されます。
        </p>
      ) : (
        <>
          <p className="review-lead">
            今日復習する設問: <strong>{dueCount}問</strong>（全{notes.length}問）。
            正解するたびに間隔が{REVIEW_INTERVALS.join('日→')}日と延び、最後まで正解するとノートから外れます。
          </p>
          <ul className="review-list">
            {sorted.map((note) => (
              <li key={note.id} className={`review-item ${isDue(note) ? 'review-item-due' : ''}`}>
                <div className="review-item-info">
                  <p className="review-item-meta">
                    {isDue(note) ? '今日の復習' : `${new Date(note.nextReviewAt).toLocaleDateString('ja-JP')}に復習`}
                    {' · '}{note.title}
                    {note.question.category ? ` · ${getCategoryLabel(note.question.category)}` : ''}
                    {` · ${getFormatLabel(note.question)}`}
                    {note.unsure ? ' · 自信なし' : ''}
                    {` · ${note.stage}/${REVIEW_INTERVALS.length}回クリア`}
                  </p>
                  <p className="review-item-question">{note.question.question}</p>
                </div>
                <div className="review-item-actions">
                  <button className={isDue(note) ? 'btn-primary' : 'btn-secondary'} onClick={() => setActive(note)}>
                    解き直す
                  </button>
                  <button className="btn-secondary" onClick={() => handleRemove(note)}>削除</button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function ReviewSession({ note, onClose }) {
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [activeRef, setActiveRef] = useState(null);
  const [evidence, setEvidence] = useState(null);
  const evidenceRef = useRef(null);
  const { question } = note;
  // ヒントの使用回数は通常の学習だけで数えるため、復習では出さない
  const questions = [{ ...question, hint: null }];

  const grade = async () => {
    if (isAutoGraded(question)) {
      // 正解は決まっているので、AIを使わずに判定する
      const correct = gradeAnswer(question, answers[question.id]);
      return {
        id: question.id,
        correct,
        actual: formatAnswer(question, question.correctAnswer),
        evidence: note.evidence,
        optionNotes: note.optionNotes ?? null,
        causes: correct ? [] : getMistakeCauses(question, answers[question.id], note.optionNotes),
        comment: correct ? '正しく答えられました。' : '根拠となる箇所を、本文でもう一度確かめてみましょう。',
      };
    }
    const res = await postJson('/api/feedback', {
      content: note.markedContent,
      title: note.title,
      leadText: note.leadText,
      questions: [question],
      answers,
    });
    if (!res.ok) throw new Error();
    const item = (await res.json()).feedbackItems?.[0];
    if (!item) throw new Error();
    return item;
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError(null);
    try {
      const item = await grade();
      const outcome = recordReview(note.id, item.correct === true);
      setFeedback({ feedbackItems: [item], overallComment: OUTCOME_MESSAGES[outcome] ?? '' });
    } catch {
      setError('採点に失敗しました。もう一度お試しください。');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="sentence-reader">
      <div className="reader-layout">
        <TextSheet className="text-panel-horizontal" evidence={evidence} evidenceRef={evidenceRef}>
          <div className="text-panel-header"><h3>{note.title}</h3></div>
          <div className="full-text marked-text">
            {note.leadText && <p className="lead-text">{note.leadText}</p>}
            <MarkedText
              content={note.markedContent}
              activeRef={activeRef}
              // 今解いている空欄だけを隠し、採点後は見せる
              hiddenBlanks={!feedback && question.blankRef ? [question.blankRef] : []}
              evidence={evidence}
              evidenceRef={evidenceRef}
            />
          </div>
        </TextSheet>
        <div className="question-panel-wrapper">
          {feedback ? (
            <FeedbackPanel
              questions={questions}
              answers={answers}
              feedback={feedback}
              activeEvidence={evidence}
              onShowEvidence={setEvidence}
              onComplete={onClose}
              completeLabel="復習ノートに戻る"
            />
          ) : (
            <QuestionPanel
              questions={questions}
              answers={answers}
              onChange={setAnswers}
              onSubmit={handleSubmit}
              loading={loading}
              error={error}
              onFocusQuestion={setActiveRef}
            />
          )}
        </div>
      </div>
      {!feedback && (
        <button className="btn-secondary back-btn" onClick={onClose} disabled={loading}>← 復習ノートに戻る</button>
      )}
    </div>
  );
}
