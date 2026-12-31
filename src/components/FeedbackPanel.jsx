import { useEffect } from 'react';
import { formatAnswer, labelAnswer } from '../utils/questionFormats';

export default function FeedbackPanel({
  questions, answers, feedback, onComplete, completeLabel = '結果を見る →', activeEvidence, onShowEvidence, evidenceRef,
}) {
  // 強調した文が見えるところまで本文をスクロールする
  useEffect(() => {
    if (activeEvidence) evidenceRef?.current?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
  }, [activeEvidence]);

  const items = feedback.feedbackItems ?? [];

  return (
    <div className="feedback-panel">
      <h3>採点結果</h3>

      {items.map((item, index) => {
        const question = questions.find((q) => q.id === item.id);
        return (
          <div key={item.id} className="feedback-item">
            <div className={`feedback-badge ${item.correct ? 'correct' : 'incorrect'}`}>
              {item.correct ? '○' : '×'}
            </div>
            <div className="feedback-content">
              {question && (
                <p className="feedback-question-text">Q{index + 1}. {question.question}</p>
              )}
              <div className="feedback-row">
                <span className="feedback-answer">
                  {labelAnswer('回答', (question && formatAnswer(question, answers[item.id])) || '（未回答）')}
                </span>
              </div>
              {item.actual && (
                <p className="feedback-model-answer">{labelAnswer('模範解答', item.actual)}</p>
              )}
              <p className="feedback-comment">{item.comment}</p>
              {item.evidence && (
                <div className="feedback-evidence">
                  <p>根拠: 「{item.evidence}」</p>
                  <button
                    type="button"
                    className="hint-toggle-btn"
                    aria-pressed={activeEvidence === item.evidence}
                    onClick={() => onShowEvidence(activeEvidence === item.evidence ? null : item.evidence)}
                  >
                    {activeEvidence === item.evidence ? '強調を消す' : '本文で確認する'}
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })}

      {feedback.overallComment && (
        <div className="overall-feedback">
          <p>{feedback.overallComment}</p>
        </div>
      )}

      <button className="btn-primary" onClick={onComplete}>
        {completeLabel}
      </button>
    </div>
  );
}
