import { useEffect, useRef, useState } from 'react';
import { QUESTION_FORMATS } from '../utils/questionFormats';
import { loadFormats, saveFormats } from '../utils/questionSettings';
import { getWeakSkills, isFocusEnabled, setFocusEnabled } from '../utils/weakSkills';
import { sampleTexts } from '../data/sampleTexts';
import { splitSentences } from '../utils/textUtils';
import { fetchPreparedReading } from '../utils/prepareReadingApi';
import { useSimulatedProgress } from '../hooks/useSimulatedProgress';
import TextGenerator from './TextGenerator';
import AozoraSelector from './AozoraSelector';
import TodayPanel from './TodayPanel';

// 最初に表示するサンプルの本数
const INITIAL_SAMPLE_COUNT = 3;

export default function TextSelector({ dataVersion, onStart, onResume, onOpenReview, fullTextOpen, onOpenFullText, onCloseFullText }) {
  const [mode, setMode] = useState('sample');
  const [selectedId, setSelectedId] = useState(sampleTexts[0].id);
  const [showAllSamples, setShowAllSamples] = useState(false);
  const [customText, setCustomText] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [preparing, setPreparing] = useState(null); // null | 'main' | 'today'（押したボタンに進み具合を出す）
  const [formats, setFormats] = useState(loadFormats);
  const [weakSkills, setWeakSkills] = useState(getWeakSkills);
  const [focusWeak, setFocusWeak] = useState(isFocusEnabled);

  const openRef = useRef(false);

  // 問題の準備中に途中の学習を再開したら、準備が終わっても画面を切り替えない
  useEffect(() => {
    openRef.current = true;
    return () => { openRef.current = false; };
  }, []);
  const startIfOpen = (text) => {
    if (openRef.current) onStart(text);
  };

  // 学習データを読み込んだら、入力中の文章は残したまま設定だけを読み直す
  useEffect(() => {
    setFormats(loadFormats());
    setWeakSkills(getWeakSkills());
    setFocusWeak(isFocusEnabled());
  }, [dataVersion]);

  // 1つは必ず残す
  const toggleFormat = (key) => {
    const next = formats.includes(key) ? formats.filter((f) => f !== key) : [...formats, key];
    if (next.length === 0) return;
    setFormats(next);
    saveFormats(next);
  };

  const prepareAndStart = async (text, button) => {
    setPreparing(button);
    const prepared = await fetchPreparedReading({
      content: text.content,
      title: text.title,
      difficulty: text.level ?? '中学3年生',
      questionCount: text.questionCount ?? null,
      leadText: text.leadText ?? null,
    });
    setPreparing(null);
    startIfOpen({ ...text, ...prepared });
  };

  const handleStart = () => {
    const text = mode === 'sample'
      ? sampleTexts.find((t) => t.id === selectedId)
      : {
        id: 'custom',
        title: customTitle.trim() || 'オリジナルテキスト',
        source: '',
        content: customText,
        sentences: splitSentences(customText),
      };
    if (mode === 'custom' && !customText.trim()) return;

    prepareAndStart(text, 'main');
  };

  // 閉じても、選択中のサンプルは見えるように残す
  const visibleSamples = showAllSamples
    ? sampleTexts
    : sampleTexts.filter((t, i) => i < INITIAL_SAMPLE_COUNT || t.id === selectedId);

  const canStart = (mode === 'sample' || customText.trim().length > 0) && !preparing;
  const customSentences = customText ? splitSentences(customText) : [];
  const prepProgress = useSimulatedProgress(preparing !== null);

  return (
    <div className="text-selector">
      <div className="selector-intro">
        <h2>テキストを選んでスタート</h2>
        <p>文章を丁寧に読み、設問に答えながら精読力を鍛えましょう。</p>
      </div>

      <TodayPanel
        startLabel={preparing === 'today' ? `準備しています... ${prepProgress}%` : null}
        disabled={preparing !== null}
        onResume={onResume}
        onOpenReview={onOpenReview}
        onStartSample={(sample) => prepareAndStart(sample, 'today')}
      />

      <details className="format-settings">
        <summary>
          出題形式: {formats.length === QUESTION_FORMATS.length
            ? 'すべて'
            : QUESTION_FORMATS.filter((f) => formats.includes(f.key)).map((f) => f.label).join('、')}
        </summary>
        <p>出題してほしい形式を選びます。文章に合わない形式は出ないことがあります。</p>
        <div className="format-options">
          {QUESTION_FORMATS.map((f) => (
            <label key={f.key}>
              <input
                type="checkbox"
                checked={formats.includes(f.key)}
                disabled={formats.length === 1 && formats.includes(f.key)}
                onChange={() => toggleFormat(f.key)}
              />
              {f.label}
            </label>
          ))}
        </div>
      </details>

      {weakSkills.length > 0 && (
        <label className="focus-weak">
          <input
            type="checkbox"
            checked={focusWeak}
            onChange={(e) => {
              setFocusWeak(e.target.checked);
              setFocusEnabled(e.target.checked);
            }}
          />
          <span>
            苦手なスキルを多めに出題する
            （{weakSkills.map((s) => `${s.label} ${Math.round(s.rate * 100)}%`).join('、')}）
          </span>
        </label>
      )}

      <div className="mode-tabs">
        <button
          className={`mode-tab ${mode === 'sample' ? 'active' : ''}`}
          onClick={() => setMode('sample')}
        >
          サンプルテキスト
        </button>
        <button
          className={`mode-tab ${mode === 'custom' ? 'active' : ''}`}
          onClick={() => setMode('custom')}
        >
          テキストを入力する
        </button>
        <button
          className={`mode-tab ${mode === 'generate' ? 'active' : ''}`}
          onClick={() => setMode('generate')}
        >
          AIで生成する
        </button>
        <button
          className={`mode-tab ${mode === 'aozora' ? 'active' : ''}`}
          onClick={() => setMode('aozora')}
        >
          青空文庫から探す
        </button>
      </div>

      {mode === 'sample' && (
        <div className="sample-list">
          {visibleSamples.map((text) => (
            <label
              key={text.id}
              className={`sample-card ${selectedId === text.id ? 'selected' : ''}`}
              onClick={() => setSelectedId(text.id)}
            >
              <input
                type="radio"
                name="sample"
                value={text.id}
                checked={selectedId === text.id}
                onChange={() => setSelectedId(text.id)}
              />
              <div className="sample-info">
                <span className="sample-title">{text.title}</span>
                <span className="sample-meta">
                  {text.sentences.length}文 · {text.content.length}文字 · {text.level} · {text.topic}
                </span>
                <p className="sample-preview">{text.content.slice(0, 65)}…</p>
              </div>
            </label>
          ))}
          <button
            type="button"
            className="sample-toggle"
            aria-expanded={showAllSamples}
            onClick={() => setShowAllSamples(!showAllSamples)}
          >
            {showAllSamples ? '閉じる' : `すべて表示（全${sampleTexts.length}本）`}
          </button>
        </div>
      )}

      {mode === 'custom' && (
        <div className="custom-input">
          <input
            type="text"
            className="text-input"
            placeholder="テキストのタイトル（省略可）"
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
          />
          <textarea
            className="custom-textarea"
            placeholder="ここにテキストを貼り付けてください。&#10;文末に「。」がある説明文・評論文が適しています。"
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            rows={8}
          />
          {customSentences.length > 0 && (
            <p className="sentence-count-preview">
              → {customSentences.length}文 / {customText.length}文字
            </p>
          )}
        </div>
      )}

      {mode === 'generate' && <TextGenerator onUseText={startIfOpen} />}

      {mode === 'aozora' && (
        <AozoraSelector
          onUseText={startIfOpen}
          fullTextOpen={fullTextOpen}
          onOpenFullText={onOpenFullText}
          onCloseFullText={onCloseFullText}
        />
      )}

      {mode !== 'generate' && mode !== 'aozora' && <button className="btn-primary start-btn" onClick={handleStart} disabled={!canStart}>
        {preparing === 'main' ? `問題を準備しています... ${prepProgress}%` : '精読スタート →'}
      </button>}

      {mode !== 'generate' && mode !== 'aozora' && <div className="how-to">
        <h3>使い方</h3>
        <ol>
          <li>テキストを選んでスタート</li>
          <li>本文を読みます（全文表示と、一文ずつ読む表示を選べます）</li>
          <li>
            文章の内容に沿った<strong>いくつかの設問</strong>に回答します（選択・空欄補充・並べ替え・抜き出し・記述など）
          </li>
          <li>AIがその場で採点し、フィードバックをくれます</li>
          <li>全文読み終えたら<strong>弱点分析レポート</strong>が表示されます</li>
        </ol>
      </div>}
    </div>
  );
}
