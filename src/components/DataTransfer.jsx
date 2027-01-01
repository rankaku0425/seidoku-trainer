import { useRef, useState } from 'react';
import { createBackup, parseBackup, restoreBackup } from '../utils/backup';
import { loadHistory } from '../utils/growthHistory';
import { loadNotes } from '../utils/reviewNotes';

const countLabel = (history, notes) => `成長記録${history.length}件・復習ノート${notes.length}問`;

function download(backup) {
  const d = new Date();
  const date = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `seidoku-data-${date}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// 学習データをファイルに書き出し、別の端末やブラウザで読み込む
export default function DataTransfer({ onRestored }) {
  const [pending, setPending] = useState(null); // 読み込み方を選ぶ前のファイルの内容
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const inputRef = useRef(null);

  const handleExport = () => {
    const backup = createBackup();
    download(backup);
    setError(null);
    setMessage(`${countLabel(backup.history, backup.notes)}と設定を書き出しました。`);
  };

  const handleFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = ''; // 同じファイルをもう一度選べるようにする
    if (!file) return;
    setMessage(null);
    setError(null);
    setPending(null);
    try {
      setPending(parseBackup(await file.text()));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRestore = (mode) => {
    const hasData = loadHistory().length > 0 || loadNotes().length > 0;
    if (mode === 'replace' && hasData
      && !window.confirm('今の成長記録・復習ノート・設定を消して、ファイルの内容に置き換えますか？ 元には戻せません。')) return;
    if (restoreBackup(pending, mode)) {
      setMessage(`読み込みました。今の記録は${countLabel(loadHistory(), loadNotes())}です。`);
      onRestored();
    } else {
      setError('ブラウザの保存容量が足りないなどの理由で、読み込めませんでした。今の記録はそのままです。');
    }
    setPending(null);
  };

  return (
    <section className="data-transfer">
      <h3 className="dashboard-history-title">学習データの書き出し・読み込み</h3>
      <p>
        記録はこのブラウザの中だけにあります。ファイルに書き出しておくと、別の端末に移したり、消えたときに元に戻したりできます。
      </p>

      {pending ? (
        <div className="data-transfer-choice">
          <p>
            <strong>
              {pending.exportedAt && `${new Date(pending.exportedAt).toLocaleDateString('ja-JP')}に書き出した`}
              {countLabel(pending.history, pending.notes)}
            </strong>
            が入っています。どのように読み込みますか？
          </p>
          {pending.skipped > 0 && <p>読み取れない記録が{pending.skipped}件あったため、除いて読み込みます。</p>}
          <div className="data-transfer-actions">
            <button className="btn-primary" onClick={() => handleRestore('merge')}>今の記録に追加する</button>
            <button className="btn-secondary" onClick={() => handleRestore('replace')}>今の記録と置き換える</button>
            <button className="btn-secondary" onClick={() => setPending(null)}>やめる</button>
          </div>
        </div>
      ) : (
        <div className="data-transfer-actions">
          <button className="btn-secondary" onClick={handleExport}>ファイルに書き出す</button>
          <button className="btn-secondary" onClick={() => inputRef.current.click()}>ファイルを読み込む</button>
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept=".json,application/json"
        aria-label="読み込むファイル"
        onChange={handleFile}
        hidden
      />
      <p role="status">{message}</p>
      {error && <p className="error-message" role="alert">{error}</p>}
    </section>
  );
}
