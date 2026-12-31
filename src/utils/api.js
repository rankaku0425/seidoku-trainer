const ACCESS_CODE_KEY = 'seidoku-access-code';

// 合言葉が必要になったことを画面（App）に知らせるイベント
export const ACCESS_REQUIRED_EVENT = 'seidoku-access-required';

function loadAccessCode() {
  try {
    return localStorage.getItem(ACCESS_CODE_KEY) ?? '';
  } catch {
    return '';
  }
}

function accessHeaders(code) {
  return code ? { 'X-Access-Code': encodeURIComponent(code) } : {};
}

// 保存済みの合言葉を付けてJSONをPOSTする
export async function postJson(path, body, options = {}) {
  const res = await fetch(path, {
    ...options,
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...accessHeaders(loadAccessCode()) },
    body: JSON.stringify(body),
  });
  if (res.status === 401) window.dispatchEvent(new Event(ACCESS_REQUIRED_EVENT));
  return res;
}

// 合言葉が必要か、指定した（省略時は保存済みの）合言葉が正しいかを確認する
export async function checkAccess(code = loadAccessCode()) {
  const res = await fetch('/api/access', { headers: accessHeaders(code) });
  if (!res.ok) throw new Error('access check failed');
  return res.json();
}

export function saveAccessCode(code) {
  try {
    localStorage.setItem(ACCESS_CODE_KEY, code);
    return true;
  } catch {
    return false;
  }
}
