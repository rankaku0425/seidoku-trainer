# デプロイ

[← README（索引）へ戻る](../README.md)

## Vercel

1. GitHubリポジトリをVercelにImportする（ビルド設定は [`vercel.json`](../vercel.json) から読み込まれる）
2. **Environment Variables** に `ANTHROPIC_API_KEY` を追加する
3. Deployする

### `vercel.json` の設定

| 設定 | 値 | 役割 |
|---|---|---|
| `buildCommand` | `npm run build` | フロントエンドのビルド |
| `outputDirectory` | `dist` | 静的ファイルとして配信する場所 |
| `rewrites` | `/api/(.*)` → `/api/index` | すべてのAPIを1つの関数に集約 |
| `functions` の `maxDuration` | `60` | AI処理に備えて実行時間の上限を60秒に設定 |

[`api/index.js`](../api/index.js) は `server.js` がexportするExpressアプリをそのまま公開します。
環境変数 `VERCEL` があるとき、`server.js` は `app.listen` と `dist/` の配信を行いません。

### サーバーレス環境での注意

次の2つはサーバーのメモリ上にだけ保持されます。インスタンスごとに独立し、再起動で消えます。

- **青空文庫の作品一覧キャッシュ**：新しいインスタンスでは、最初の利用時に一覧の再取得が発生する
- **レート制限のカウント**：インスタンスが複数あると、全体としての上限は設定値どおりにならない

## 通常のNode.jsサーバー

```bash
npm ci
npm run build
npm start
```

1つのExpressプロセスがAPIと画面の両方を配信します。定義のないURLへのGETには `dist/index.html` を返します。

- `app.set('trust proxy', 1)` により、**手前にリバースプロキシが1段ある**前提で接続元IPを判定します。構成が異なる場合は見直してください。IPはレート制限に使われます。
- 利用者認証はありません。URLを知っている人は誰でもAI機能を呼び出せ、その料金はAPIキーの所有者に発生します。公開時はアクセス制限を検討してください。
- [既知の問題](14-known-issues.md)のとおり、文章生成のエラーや不正なリクエストでプロセスが停止することがあります。自動再起動の仕組みを用意してください。
