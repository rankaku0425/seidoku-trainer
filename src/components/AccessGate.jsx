import { useState } from 'react';
import { checkAccess, saveAccessCode } from '../utils/api';

// 合言葉が設定されているサイトで、正しい合言葉を入力するまで表示する
export default function AccessGate({ onGranted }) {
  const [code, setCode] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = code.trim();
    if (!trimmed || checking) return;
    setChecking(true);
    setError(null);
    try {
      const { granted } = await checkAccess(trimmed);
      if (!granted) {
        setError('合言葉が違います。');
      } else if (!saveAccessCode(trimmed)) {
        setError('合言葉をブラウザに保存できませんでした。プライベートモードを解除してお試しください。');
      } else {
        onGranted();
      }
    } catch {
      setError('確認できませんでした。しばらく待ってからお試しください。');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="onboarding-overlay access-gate">
      <form className="onboarding-modal" onSubmit={handleSubmit}>
        <h2 className="onboarding-step-title">合言葉を入力してください</h2>
        <p className="onboarding-step-body">このサイトの利用には、管理者から伝えられた合言葉が必要です。</p>
        <input
          type="password"
          className="text-input"
          aria-label="合言葉"
          autoComplete="current-password"
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
        {error && <p className="error-message">{error}</p>}
        <button className="btn-primary" disabled={checking || !code.trim()}>
          {checking ? '確認中...' : '利用を始める'}
        </button>
      </form>
    </div>
  );
}
