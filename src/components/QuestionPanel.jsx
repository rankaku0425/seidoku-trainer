import { useRef, useState } from 'react';
import { useSimulatedProgress } from '../hooks/useSimulatedProgress';
import { getFormatLabel, isAnswered as isQuestionAnswered } from '../utils/questionFormats';
import { MultiInput, OrderInput, RadioInput, TrueFalseInput } from './AnswerInputs';

const CHOICE_INPUTS = { radio: RadioInput, multi: MultiInput, truefalse: TrueFalseInput, order: OrderInput };

export default function QuestionPanel({ questions, answers, onChange, onSubmit, loading, error, hintUsedIds, onUseHint, unsureIds, onToggleUnsure, onFocusQuestion }) {
  const submitProgress = useSimulatedProgress(loading);
  const [showMissing, setShowMissing] = useState(false);
  const blockRefs = useRef({});

  const isAnswered = (q) => isQuestionAnswered(q, answers[q.id]);
  // 設問が参照する下線部の番号、または空欄の記号
  const focusReference = (q) => {
    const ref = q.markerRef ?? q.blankRef;
    if (ref != null) onFocusQuestion?.(ref);
  };
  const allAnswered = questions.length > 0 && questions.every(isAnswered);

  const handleChange = (id, value) => {
    onChange({ ...answers, [id]: value });
  };

  const handleSubmitClick = () => {
    if (loading) return;
    if (!allAnswered) {
      setShowMissing(true);
      const firstMissing = questions.find((q) => !isAnswered(q));
      if (firstMissing) {
        blockRefs.current[firstMissing.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }
    setShowMissing(false);
    onSubmit();
  };

  const hasAnyHint = questions.some((q) => q.hint);

  return (
    <div className="question-panel">
      <h3>問題</h3>
      {(hasAnyHint || onToggleUnsure) && (
        <div className="hint-note">
          {hasAnyHint && <p>ヒント使用回数は結果画面に表示されます</p>}
          {onToggleUnsure && <p>「自信なし」に印を付けた設問は、正解でも復習ノートに入ります</p>}
        </div>
      )}

      {questions.map((q, index) => (
        <div
          key={q.id}
          ref={(el) => { blockRefs.current[q.id] = el; }}
          className={`question-block ${showMissing && !isAnswered(q) ? 'question-block-missing' : ''}`}
          onFocus={() => focusReference(q)}
          onMouseEnter={() => focusReference(q)}
          onMouseLeave={() => onFocusQuestion?.(null)}
        >
          <div className="question-header">
            <span className="q-number">Q{index + 1}</span>
            <span className="q-text">{q.question}</span>
            <span className="q-format">{getFormatLabel(q)}</span>
          </div>
          {showMissing && !isAnswered(q) && (
            <p className="q-missing-note">この設問にまだ回答していません</p>
          )}

          {q.hint && (
            hintUsedIds?.has(q.id) ? (
              <p className="q-hint revealed">ヒント: {q.hint}</p>
            ) : (
              <button
                type="button"
                className="hint-toggle-btn"
                onClick={() => onUseHint?.(q.id)}
                disabled={loading}
              >
                ヒントを見る
              </button>
            )
          )}

          {isTextInput(q) && hasCharLimit(q.charLimit) && (
            <div className="char-limit-field">
              <textarea
                className="text-input textarea-input"
                rows={3}
                placeholder="答えを入力してください"
                value={answers[q.id] ?? ''}
                onChange={(e) => handleChange(q.id, e.target.value)}
                disabled={loading}
              />
              <CharCounter value={answers[q.id] ?? ''} limit={q.charLimit} />
            </div>
          )}

          {isTextInput(q) && !hasCharLimit(q.charLimit) && (
            <input
              type="text"
              className="text-input"
              placeholder="答えを入力してください"
              value={answers[q.id] ?? ''}
              onChange={(e) => handleChange(q.id, e.target.value)}
              disabled={loading}
            />
          )}

          {CHOICE_INPUTS[q.type] && (() => {
            const Input = CHOICE_INPUTS[q.type];
            return (
              <Input
                q={q}
                answer={answers[q.id]}
                onChange={(value) => handleChange(q.id, value)}
                disabled={loading}
              />
            );
          })()}

          {onToggleUnsure && (
            <label className="unsure-check">
              <input
                type="checkbox"
                checked={unsureIds.has(q.id)}
                onChange={() => onToggleUnsure(q.id)}
                disabled={loading}
              />
              自信なし
            </label>
          )}
        </div>
      ))}

      {error && <p className="error-message">{error}</p>}

      <button
        className="btn-primary submit-btn"
        onClick={handleSubmitClick}
        disabled={loading || questions.length === 0}
      >
        {loading ? (
          <span className="btn-loading">
            <span className="loading-spinner-sm" />
            採点しています... {submitProgress}%
          </span>
        ) : '回答する →'}
      </button>
    </div>
  );
}

function isTextInput(q) {
  return q.type === 'text' || q.type === 'extract';
}

function hasCharLimit(charLimit) {
  return !!charLimit && (charLimit.min != null || charLimit.max != null);
}

function CharCounter({ value, limit }) {
  const len = value.length;
  const { min, max } = limit;
  const ok = (min == null || len >= min) && (max == null || len <= max);
  const label = min != null && min === max ? `${min}字`
    : min != null && max != null
    ? `${min}〜${max}字`
    : max != null ? `${max}字以内`
    : `${min}字以上`;

  return (
    <p className={`char-counter ${ok ? 'ok' : 'over'}`}>
      {len}字 / {label}
    </p>
  );
}
