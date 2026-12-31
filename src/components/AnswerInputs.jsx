// 選択・複数選択・内容一致・並べ替えの回答欄。値の形式は utils/questionFormats.js を参照

export function RadioInput({ q, answer, onChange, disabled }) {
  return (
    <div className="radio-group">
      {(q.options ?? []).map((opt) => (
        <label key={opt} className={`radio-card ${answer === opt ? 'selected' : ''}`}>
          <input
            type="radio"
            name={q.id}
            value={opt}
            checked={answer === opt}
            onChange={() => onChange(opt)}
            disabled={disabled}
          />
          <span className="radio-label">{opt}</span>
        </label>
      ))}
    </div>
  );
}

export function MultiInput({ q, answer = [], onChange, disabled }) {
  const limit = q.correctAnswer.length;
  return (
    <div className="radio-group">
      <p className="answer-guide">{answer.length} / {limit}つ選択</p>
      {q.options.map((opt) => {
        const checked = answer.includes(opt);
        return (
          <label key={opt} className={`radio-card ${checked ? 'selected' : ''}`}>
            <input
              type="checkbox"
              checked={checked}
              onChange={() => onChange(checked ? answer.filter((a) => a !== opt) : [...answer, opt])}
              disabled={disabled || (!checked && answer.length >= limit)}
            />
            <span className="radio-label">{opt}</span>
          </label>
        );
      })}
    </div>
  );
}

export function TrueFalseInput({ q, answer = [], onChange, disabled }) {
  const select = (index, mark) => onChange(q.options.map((_, i) => (i === index ? mark : answer[i] ?? null)));
  return (
    <ul className="truefalse-list">
      {q.options.map((statement, i) => (
        <li key={statement} className="truefalse-item">
          <span>{statement}</span>
          <span className="truefalse-buttons" role="group" aria-label={statement}>
            {['○', '×'].map((mark) => (
              <button
                key={mark}
                type="button"
                className={`truefalse-btn ${answer[i] === mark ? 'selected' : ''}`}
                aria-label={mark === '○' ? '合う' : '合わない'}
                aria-pressed={answer[i] === mark}
                onClick={() => select(i, mark)}
                disabled={disabled}
              >
                {mark}
              </button>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function OrderInput({ q, answer = [], onChange, disabled }) {
  return (
    <div className="radio-group">
      <p className="answer-guide">正しい順に押してください。もう一度押すと取り消せます。</p>
      {q.options.map((item) => {
        const position = answer.indexOf(item);
        const chosen = position >= 0;
        return (
          <button
            key={item}
            type="button"
            className={`radio-card order-item ${chosen ? 'selected' : ''}`}
            aria-pressed={chosen}
            onClick={() => onChange(chosen ? answer.filter((a) => a !== item) : [...answer, item])}
            disabled={disabled}
          >
            <span className="order-number">{chosen ? position + 1 : '−'}</span>
            <span className="radio-label">{item}</span>
          </button>
        );
      })}
    </div>
  );
}
