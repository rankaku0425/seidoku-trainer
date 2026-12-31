import { parseBlanks, parseMarkedText, parseRubyText, splitMarkedSentences, toPlainText } from '../utils/textUtils';

const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];

const toPlain = (text) => toPlainText(text).replace(/\s/g, '');

// 「漢字《かんじ》」記法をルビとして表示する
export function RubyText({ text }) {
  return parseRubyText(text).map((seg, i) =>
    seg.type === 'ruby' ? (
      <ruby key={i}>
        {seg.base}
        <rt>{seg.reading}</rt>
      </ruby>
    ) : (
      <span key={i}>{seg.text}</span>
    )
  );
}

/**
 * 空欄とルビを表示する。hiddenBlanksに含まれる空欄（'all'ならすべて）は [ A ] とし、それ以外は語句を見せる
 */
export function InlineText({ text, hiddenBlanks = 'all', activeRef = null }) {
  return parseBlanks(text).map((seg, i) => {
    if (seg.type === 'text') return <RubyText key={i} text={seg.text} />;
    const hidden = hiddenBlanks === 'all' || hiddenBlanks.includes(seg.label);
    return (
      <span key={i} className={`text-blank ${activeRef === seg.label ? 'text-blank-active' : ''}`}>
        [ {seg.label}{hidden ? '' : `：${seg.answer}`} ]
      </span>
    );
  });
}

/**
 * 下線部・空欄・ルビ付きの本文。evidence（根拠の文）を渡すと、該当する文を強調する
 */
export default function MarkedText({ content, vertical = false, activeRef = null, hiddenBlanks = 'all', evidence = null, evidenceRef }) {
  const sentences = splitMarkedSentences(content);
  const evidenceIndexes = evidence
    ? sentences.flatMap((s, i) => {
      const plain = toPlain(s);
      return plain && (plain.includes(evidence) || evidence.includes(plain)) ? [i] : [];
    })
    : [];

  return sentences.map((sentence, i) => (
    <span
      key={i}
      ref={i === evidenceIndexes[0] ? evidenceRef : undefined}
      className={evidenceIndexes.includes(i) ? 'evidence-sentence' : undefined}
    >
      {parseMarkedText(sentence).map((token, j) => {
        if (token.type !== 'marker') return <InlineText key={j} text={token.text} hiddenBlanks={hiddenBlanks} activeRef={activeRef} />;
        const number = <sup className="marker-number">{CIRCLED[token.num - 1]}</sup>;
        return (
          <span key={j} className={`text-marker ${activeRef === token.num ? 'text-marker-active' : ''}`}>
            {vertical && number}
            <span className="marker-underline"><RubyText text={token.text} /></span>
            {!vertical && number}
          </span>
        );
      })}
    </span>
  ));
}
