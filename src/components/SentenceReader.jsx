import { useState, useEffect, useRef, useMemo } from 'react';
import QuestionPanel from './QuestionPanel';
import FeedbackPanel from './FeedbackPanel';
import MarkedText, { InlineText } from './MarkedText';
import TextSheet from './TextSheet';
import StepReader from './StepReader';
import { stripMarkerSyntax, splitSentences, toSpeechText } from '../utils/textUtils';
import { postJson } from '../utils/api';
import { saveDraft } from '../utils/sessionDraft';
import { useReadAloud } from '../hooks/useReadAloud';

export default function SentenceReader({ text, draft = null, step, visible = true, onStartQuestions, onGraded, onComplete, onBack }) {
  const [markedContent] = useState(text.markedContent ?? text.content);
  const [questions] = useState(text.questions ?? []);
  const [annotations] = useState(text.annotations ?? []);
  const [answers, setAnswers] = useState(draft?.answers ?? {});
  const [feedback, setFeedback] = useState(draft?.feedback ?? null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [writingMode, setWritingMode] = useState('horizontal'); // 'horizontal' | 'vertical'
  const [fontSize, setFontSize] = useState('md'); // 'sm' | 'md' | 'lg'
  const [hintUsedIds, setHintUsedIds] = useState(() => new Set(draft?.hintUsedIds));
  const [unsureIds, setUnsureIds] = useState(() => new Set(draft?.unsureIds)); // 「自信なし」を付けた設問
  const [activeRef, setActiveRef] = useState(null);
  const [evidence, setEvidence] = useState(null);
  const [readingStyle, setReadingStyle] = useState('all'); // 'all' | 'step'
  const mountedRef = useRef(false);
  const sentenceRefs = useRef([]);
  const evidenceRef = useRef(null);

  // 'preview' | 'question' | 'submitting' | 'feedback'。読む・答えるの切り替え（step）は履歴に従う
  const phase = feedback ? 'feedback' : step === 'preview' ? 'preview' : submitting ? 'submitting' : 'question';

  // 音読モード：プレビュー画面のみで文単位に分割してTTS読み上げ・ハイライト同期を行う
  const previewSentences = useMemo(
    () => splitSentences(stripMarkerSyntax(markedContent || text.content)),
    [markedContent, text.content]
  );
  const speechSentences = useMemo(
    () => previewSentences.map(toSpeechText),
    [previewSentences]
  );
  // 日本語の黙読速度は概ね400〜600字/分とされるため、中間値500字/分で概算する
  const estimatedReadMinutes = Math.max(1, Math.round(text.content.length / 500));
  const readAloud = useReadAloud(speechSentences);

  // 閉じても続きから再開できるように、進むたびに保存する（学習を終えたらAppが消す）
  useEffect(() => {
    // 回答を始めた後に本文へ戻って離れた場合も、設問から再開する
    const savedPhase = phase === 'preview' && Object.keys(answers).length > 0 ? 'question' : phase;
    saveDraft({ text, phase: savedPhase, answers, feedback, hintUsedIds: [...hintUsedIds], unsureIds: [...unsureIds] });
  }, [text, phase, answers, feedback, hintUsedIds, unsureIds]);

  useEffect(() => {
    if (phase !== 'preview' || !visible || readingStyle === 'step') readAloud.stop();
  }, [phase, visible, readingStyle]);

  useEffect(() => {
    if (!readAloud.isPlaying || readAloud.activeIndex < 0) return;
    sentenceRefs.current[readAloud.activeIndex]?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
      inline: 'center',
    });
  }, [readAloud.activeIndex, readAloud.isPlaying]);

  // 縦書き時は overflow-y: hidden のためマウスホイールの縦スクロールを横スクロールに変換する
  // React の onWheel は passive で登録されるため preventDefault が効かず、
  // ページ自体も一緒に上下スクロールしてしまう。ネイティブの addEventListener で
  // passive: false を指定することでページの縦スクロールを確実に止める。
  const attachVerticalWheelScroll = (node) => {
    if (!node) return;
    const handler = (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        node.scrollLeft -= e.deltaY;
        e.preventDefault();
      }
    };
    node.addEventListener('wheel', handler, { passive: false });
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const handleUseHint = (id) => {
    setHintUsedIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const handleToggleUnsure = (id) => {
    setUnsureIds((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await postJson('/api/feedback', {
        content: markedContent,
        title: text.title,
        questions,
        answers,
        leadText: text.leadText ?? null,
        unsureIds: [...unsureIds],
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (!mountedRef.current) return; // 採点中に選択画面へ戻った場合
      setFeedback(data);
      onGraded();
    } catch {
      setError('フィードバックの取得に失敗しました。もう一度お試しください。');
    } finally {
      setSubmitting(false);
    }
  };

  const handleComplete = () => {
    onComplete({
      questions,
      answers: { ...answers },
      feedbackItems: feedback?.feedbackItems ?? [],
      overallComment: feedback?.overallComment ?? '',
      hintsUsedCount: hintUsedIds.size,
      unsureIds: [...unsureIds],
    });
  };

  const markedText = (
    <MarkedText
      content={markedContent}
      vertical={writingMode === 'vertical'}
      activeRef={activeRef}
      hiddenBlanks={phase === 'feedback' ? [] : 'all'}
      evidence={evidence}
      evidenceRef={evidenceRef}
    />
  );

  return (
    <div className="sentence-reader">
      {/* プレビュー画面 */}
      {phase === 'preview' && (
        <div className="preview-screen">
          <div className="preview-header">
            <div className="preview-header-top">
              <h2>{text.title}</h2>
              <div className="reader-toolbar">
                <FontSizeToggle size={fontSize} onChange={setFontSize} />
                <WritingModeToggle mode={writingMode} onChange={setWritingMode} />
              </div>
            </div>
            <p className="preview-meta">
              {text.sentences.length}文 · {text.content.length}文字 · 約{estimatedReadMinutes}分で読めます
              {text.source ? ` · ${text.source}` : ''}
            </p>
            <ReadingStyleToggle style={readingStyle} onChange={setReadingStyle} />
            {readAloud.supported && readingStyle === 'all' && (
              <ReadAloudControls readAloud={readAloud} />
            )}
          </div>
          {readingStyle === 'step' ? (
            <>
              <StepReader
                sentences={previewSentences}
                fontSize={fontSize}
                vertical={writingMode === 'vertical'}
                leadText={text.leadText}
              />
              <TextAnnotations annotations={annotations} />
            </>
          ) : (
          <div className={`preview-body ${writingMode === 'vertical' ? 'preview-body-vertical' : ''}`}>
            {writingMode === 'vertical' ? (
              <div className="vertical-text-flow" ref={attachVerticalWheelScroll}>
                {text.leadText && <p className="lead-text text-vertical">{text.leadText}</p>}
                <p className={`preview-text text-vertical text-size-${fontSize}`}>
                  {previewSentences.map((s, i) => (
                    <span
                      key={i}
                      ref={(el) => (sentenceRefs.current[i] = el)}
                      className={`speech-sentence ${readAloud.activeIndex === i ? 'speech-sentence-active' : ''}`}
                    >
                      <InlineText text={s} />
                    </span>
                  ))}
                </p>
                <TextAnnotations annotations={annotations} vertical />
              </div>
            ) : (
              <>
                {text.leadText && <p className="lead-text">{text.leadText}</p>}
                <p className={`preview-text text-size-${fontSize}`}>
                  {previewSentences.map((s, i) => (
                    <span
                      key={i}
                      ref={(el) => (sentenceRefs.current[i] = el)}
                      className={`speech-sentence ${readAloud.activeIndex === i ? 'speech-sentence-active' : ''}`}
                    >
                      <InlineText text={s} />
                    </span>
                  ))}
                </p>
                <TextAnnotations annotations={annotations} />
              </>
            )}
          </div>
          )}
          <div className="preview-footer">
            <p className="preview-hint">全文を読んだら下のボタンを押してください</p>
            <button
              className="btn-primary preview-ready-btn"
              onClick={onStartQuestions}
            >
              読んだ！　問題を始める →
            </button>
            <button className="btn-secondary" onClick={onBack}>
              ← テキスト選択に戻る
            </button>
          </div>
        </div>
      )}

      {/* 問題・フィードバック画面 */}
      {phase !== 'preview' && (
        <>
          <div className={`reader-layout ${writingMode === 'vertical' ? 'reader-layout-vertical' : ''}`}>
            <TextSheet className={writingMode === 'vertical' ? 'text-panel-vertical' : 'text-panel-horizontal'} evidence={evidence} evidenceRef={evidenceRef}>
              <div className="text-panel-header">
                <h3>本文</h3>
                <div className="reader-toolbar">
                  <FontSizeToggle size={fontSize} onChange={setFontSize} />
                  <WritingModeToggle mode={writingMode} onChange={setWritingMode} />
                </div>
              </div>
              {writingMode === 'vertical' ? (
                <div className="vertical-text-flow" ref={attachVerticalWheelScroll}>
                  {text.leadText && <p className="lead-text text-vertical">{text.leadText}</p>}
                  <div className={`full-text marked-text text-vertical text-size-${fontSize}`}>
                    {markedText}
                  </div>
                  <TextAnnotations annotations={annotations} vertical />
                </div>
              ) : (
                <div className={`full-text marked-text text-size-${fontSize}`}>
                  {text.leadText && <p className="lead-text">{text.leadText}</p>}
                  {markedText}
                  <TextAnnotations annotations={annotations} />
                </div>
              )}
            </TextSheet>

            <div className="question-panel-wrapper">
              {(phase === 'question' || phase === 'submitting') && (
                <QuestionPanel
                  questions={questions}
                  answers={answers}
                  onChange={setAnswers}
                  onSubmit={handleSubmit}
                  loading={phase === 'submitting'}
                  error={error}
                  hintUsedIds={hintUsedIds}
                  onUseHint={handleUseHint}
                  unsureIds={unsureIds}
                  onToggleUnsure={handleToggleUnsure}
                  onFocusQuestion={setActiveRef}
                />
              )}
              {phase === 'feedback' && feedback && (
                <FeedbackPanel
                  questions={questions}
                  answers={answers}
                  feedback={feedback}
                  activeEvidence={evidence}
                  onShowEvidence={setEvidence}
                  onComplete={handleComplete}
                />
              )}
            </div>
          </div>

          <button className="btn-secondary back-btn" onClick={onBack}>
            ← テキスト選択に戻る
          </button>
        </>
      )}
    </div>
  );
}

function FontSizeToggle({ size, onChange }) {
  const SIZES = [
    { value: 'sm', label: '小' },
    { value: 'md', label: '中' },
    { value: 'lg', label: '大' },
  ];
  return (
    <div className="writing-mode-toggle" role="group" aria-label="文字の大きさ">
      {SIZES.map((s) => (
        <button
          key={s.value}
          type="button"
          className={`writing-mode-btn ${size === s.value ? 'active' : ''}`}
          onClick={() => onChange(s.value)}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}

function ReadingStyleToggle({ style, onChange }) {
  const STYLES = [
    { value: 'all', label: '全文を読む' },
    { value: 'step', label: '一文ずつ読む' },
  ];
  return (
    <div className="writing-mode-toggle reading-style-toggle" role="group" aria-label="読み方">
      {STYLES.map((s) => (
        <button
          key={s.value}
          type="button"
          className={`writing-mode-btn ${style === s.value ? 'active' : ''}`}
          onClick={() => onChange(s.value)}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}

function WritingModeToggle({ mode, onChange }) {
  return (
    <div className="writing-mode-toggle" role="group" aria-label="文字組みの向き">
      <button
        type="button"
        className={`writing-mode-btn ${mode === 'horizontal' ? 'active' : ''}`}
        onClick={() => onChange('horizontal')}
      >
        横書き
      </button>
      <button
        type="button"
        className={`writing-mode-btn ${mode === 'vertical' ? 'active' : ''}`}
        onClick={() => onChange('vertical')}
      >
        縦書き
      </button>
    </div>
  );
}

function ReadAloudControls({ readAloud }) {
  const { isPlaying, isPaused, rate, voices, voiceURI, play, pause, resume, stop, setRate, setVoiceURI } = readAloud;
  return (
    <div className="read-aloud-controls">
      {!isPlaying ? (
        <button type="button" className="btn-secondary read-aloud-btn" onClick={() => play(0)}>
          音読開始
        </button>
      ) : isPaused ? (
        <button type="button" className="btn-secondary read-aloud-btn" onClick={resume}>
          再開
        </button>
      ) : (
        <button type="button" className="btn-secondary read-aloud-btn" onClick={pause}>
          一時停止
        </button>
      )}
      {isPlaying && (
        <button type="button" className="btn-secondary read-aloud-btn" onClick={stop}>
          停止
        </button>
      )}
      <select
        className="read-aloud-rate"
        value={rate}
        onChange={(e) => setRate(Number(e.target.value))}
      >
        <option value={0.75}>遅い</option>
        <option value={1}>標準</option>
        <option value={1.25}>速い</option>
        <option value={1.5}>はやい</option>
      </select>
      {voices.length > 1 && (
        <select
          className="read-aloud-voice"
          value={voiceURI}
          onChange={(e) => setVoiceURI(e.target.value)}
        >
          {voices.map((v) => (
            <option key={v.voiceURI} value={v.voiceURI}>
              {v.name}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

function TextAnnotations({ annotations, vertical }) {
  if (!annotations || annotations.length === 0) return null;

  if (vertical) {
    return (
      <div className="text-annotations text-vertical">
        <p className="text-annotations-title">語句の説明</p>
        {annotations.map((a, i) => (
          <p className="text-annotations-body" key={i}>{a.term}：{a.explanation}</p>
        ))}
      </div>
    );
  }

  return (
    <div className="text-annotations">
      <p className="text-annotations-title">語句の説明</p>
      <dl className="text-annotations-list">
        {annotations.map((a, i) => (
          <div className="text-annotation-item" key={i}>
            <dt>{a.term}</dt>
            <dd>{a.explanation}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
