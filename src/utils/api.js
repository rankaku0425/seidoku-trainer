// JSONをPOSTする
export function postJson(path, body, options = {}) {
  return fetch(path, {
    ...options,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}
