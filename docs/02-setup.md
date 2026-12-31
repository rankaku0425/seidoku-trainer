# セットアップと起動

[← README（索引）へ戻る](../README.md)

## 必要なもの

- **Node.js 18、20、または22以上**（依存しているVite 6の要件。`package.json` に `engines` の指定はありません）
- **AnthropicのAPIキー**（呼び出しごとに利用料金が発生します）
- インターネット接続（Claude API・青空文庫・Google Fontsを利用するため）

## 手順

```bash
npm install
cp .env.example .env   # .env を開いてAPIキーを設定する
npm run dev
```

ブラウザで <http://localhost:5174> を開きます。

## 環境変数

`server.js` が `dotenv` で `.env` を読み込みます。`.env` はGitの管理対象外です。

| 変数 | 必須 | 説明 |
|---|---|---|
| `ANTHROPIC_API_KEY` | ○ | AnthropicのAPIキー |
| `PORT` | − | APIサーバーのポート。省略時は `3001` |
| `ACCESS_CODE` | − | 設定すると、AI機能の利用に合言葉が必要になる（[詳細](03-deployment.md#合言葉による利用制限)） |
| `NODE_ENV` | − | `production` のとき `dist/` も配信する。`npm start` が自動で設定する |
| `VERCEL` | − | 値があるとポートの待ち受けと `dist/` の配信を行わない（[デプロイ](03-deployment.md)参照） |

- APIキーが未設定でもサーバーは起動します。エラーになるのはAI機能を呼び出した時点です。
- 開発時に `PORT` を3001以外にする場合は、[`vite.config.js`](../vite.config.js) のプロキシ先 `http://localhost:3001` も合わせて変更してください。

## コマンド

| コマンド | 内容 |
|---|---|
| `npm run dev` | APIサーバー（`node server.js`）とVite（port 5174）を `concurrently` で同時起動 |
| `npm run build` | フロントエンドを `dist/` にビルド |
| `npm start` | `NODE_ENV=production` でExpressを起動し、APIと `dist/` を同じポートで配信（先に `npm run build` が必要） |
| `npm run preview` | ビルド済みの画面をViteで確認（既定はport 4173）。APIを使うには別途 `node server.js` の起動が必要 |
| `npm test` | `test/` の自動テスト（Node.js標準のテスト機能。APIキーは不要） |
| `node --check server.js` | サーバーコードの構文チェック |

自動テストの対象は、設問の検証・判定と本文の記法の処理です。画面とAPIのテスト、Lintの設定はありません。
`npm run dev` で画面側の変更は自動反映されますが、`server.js` と `lib/` は監視されないため、変更後は再起動が必要です。

## うまく動かないとき

| 症状 | 確認すること |
|---|---|
| 設問がいつも同じ3問で、下線部もルビもない | 設問作成に失敗し、予備の設問が使われています。画面にエラーは出ません。APIキーとサーバーのログを確認してください |
| 何度も使った後、検索や採点の失敗が続く | レート制限（15分単位）の可能性があります。[APIリファレンス](08-api-reference.md#レート制限)参照 |
