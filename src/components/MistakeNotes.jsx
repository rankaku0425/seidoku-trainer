import { getCause, getWrongNotes } from '../utils/mistakes';

// 間違えた設問について、選んだ答えがなぜ違うのかを示す
export default function MistakeNotes({ question, answer, item }) {
  if (!question || item.correct) return null;
  const chosen = getWrongNotes(question, answer, item.optionNotes);
  const causes = (item.causes ?? []).map(getCause).filter(Boolean);
  const others = question.type === 'truefalse' ? [] : (question.options ?? []).flatMap((option, i) => {
    const note = item.optionNotes?.[i];
    return note && !chosen.some((c) => c.option === option) ? [{ option, ...note }] : [];
  });
  if (chosen.length === 0 && causes.length === 0 && others.length === 0) return null;

  return (
    <div className="mistake-notes">
      {chosen.length > 0 ? (
        <ul>
          {chosen.map((n) => <Note key={n.option} note={n} />)}
        </ul>
      ) : causes.length > 0 && (
        <p>間違いの原因: <strong>{causes.map((c) => c.label).join('、')}</strong></p>
      )}
      {others.length > 0 && (
        <details>
          <summary>ほかの選択肢が違う理由</summary>
          <ul>
            {others.map((n) => <Note key={n.option} note={n} />)}
          </ul>
        </details>
      )}
    </div>
  );
}

function Note({ note }) {
  return (
    <li>
      <p>「{note.option}」<strong>{getCause(note.cause)?.label}</strong></p>
      <p>{note.reason}</p>
    </li>
  );
}
