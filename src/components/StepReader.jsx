import { useEffect, useRef, useState } from 'react';
import { InlineText } from './MarkedText';
import { getReadingCues } from '../utils/readingCues';
import { toSpeechText } from '../utils/textUtils';

// 一文ずつ読むモード。読んでいる文だけを濃く表示し、着眼点を示しながら進める
export default function StepReader({ sentences, fontSize, vertical, leadText }) {
  const [index, setIndex] = useState(0);
  const currentRef = useRef(null);
  const isLast = index >= sentences.length - 1;

  useEffect(() => {
    currentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
  }, [index]);

  const text = (
    <p className={`preview-text text-size-${fontSize} ${vertical ? 'text-vertical' : ''}`}>
      {sentences.map((s, i) => (
        <span
          key={i}
          ref={i === index ? currentRef : undefined}
          className={`step-sentence ${i === index ? 'step-sentence-current' : ''}`}
          aria-current={i === index ? 'step' : undefined}
        >
          <InlineText text={s} />
        </span>
      ))}
    </p>
  );
  const lead = leadText && <p className={`lead-text ${vertical ? 'text-vertical' : ''}`}>{leadText}</p>;

  return (
    <div className="step-reader">
      {vertical ? (
        <div className="preview-body preview-body-vertical">
          <div className="vertical-text-flow">{lead}{text}</div>
        </div>
      ) : (
        <div className="preview-body">{lead}{text}</div>
      )}
      <div className="step-cues" aria-live="polite">
        <p className="step-cues-title">この文の着眼点</p>
        <ul>
          {getReadingCues(toSpeechText(sentences[index] ?? '')).map((cue) => <li key={cue}>{cue}</li>)}
        </ul>
      </div>
      <div className="step-nav">
        <button type="button" className="btn-secondary" onClick={() => setIndex(index - 1)} disabled={index === 0}>
          ← 前の文
        </button>
        <span className="step-count">{Math.min(index + 1, sentences.length)} / {sentences.length}文</span>
        <button type="button" className="btn-secondary" onClick={() => setIndex(index + 1)} disabled={isLast}>
          次の文 →
        </button>
      </div>
    </div>
  );
}
