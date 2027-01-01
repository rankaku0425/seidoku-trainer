# アーキテクチャ

[← README（索引）へ戻る](../README.md)

## 全体構成

```
ブラウザ（React）
   │  /api/*
   ▼
Express（server.js） ──→ Anthropic Claude API（設問・採点・総評・文章生成・抜粋）
   └─────────────────→ 青空文庫（作品一覧ZIP・本文XHTML）

ブラウザの localStorage … 成長記録・復習ノート・途中の学習・各種設定（一覧は「データ形式」）
```

- データベースはありません。学習記録は利用者のブラウザにだけ保存されます。
- 開発時はVite（5174）が `/api` をExpress（3001）へ中継します。`npm start` ではExpressが画面も配信します。

## 技術スタック

| 役割 | 技術（`package.json` の指定） |
|---|---|
| フロントエンド | React 18、Vite 6 |
| バックエンド | Node.js（ES Modules）、Express 4 |
| AI | `@anthropic-ai/sdk` ^0.39.0、モデル `claude-sonnet-4-6` |
| 青空文庫連携 | `adm-zip`（ZIP展開）、`iconv-lite`（文字コード変換） |
| レート制限 | `express-rate-limit` |
| 環境変数 | `dotenv`、`cross-env` |
| 同時起動 | `concurrently` |
| スタイル | 1枚のCSS（CSS変数を使用、フレームワークなし） |

ルーティングライブラリ・状態管理ライブラリ・グラフ描画ライブラリは使っていません。

## 画面遷移

[`src/App.jsx`](../src/App.jsx) の `nav.screen` で切り替えます。URLは変わりません。

| `screen` | コンポーネント | 次の画面 |
|---|---|---|
| `select` | `TextSelector` | 文章と設問の準備ができたら `reading` |
| `reading` | `SentenceReader` | 採点結果の「結果を見る」で `result` |
| `result` | `ResultSummary` | 「別のテキストに挑戦」で `select`、「同じテキストを再挑戦」で `reading` |

成長記録（`GrowthDashboard`）と復習ノート（`ReviewNotebook`）は、`screen` とは別の `nav.overlay` で開閉します。
開いている間、元の画面は破棄せずに隠すだけなので、「戻る」を押すと入力中の回答などがそのまま残っています。音読は停止します。
ヘッダーのボタンは、これらを開いている間は表示されません。

一方、`screen` が切り替わると、元の画面のコンポーネントは破棄され、入力途中の内容は失われます（精読画面の回答は途中の学習として保存されます）。

### ブラウザ・OSの戻るボタン

画面の位置（`nav`）はブラウザの履歴に1件ずつ保存し、戻る・進むで移動できます（[`useAppHistory.js`](../src/hooks/useAppHistory.js)、[`navigation.js`](../src/utils/navigation.js)）。画面内の「戻る」ボタンも同じ履歴を使います。

| 今の画面 | 戻ると |
|---|---|
| 使い方ガイド（ヘッダーから開いた場合）・青空文庫の全文 | 閉じる |
| 成長記録・復習ノートの一覧 | 開く前の画面 |
| 復習ノートの解き直し | 復習ノートの一覧 |
| 設問（回答中・採点中） | 本文を読む画面。回答は残る |
| 本文を読む画面・採点結果・結果画面 | テキスト選択画面 |
| テキスト選択画面 | 前に見ていたサイト |

- 選択画面に戻った後に「進む」を押すと、途中の学習が残っていれば続きを開く。採点後の画面と結果画面は「進む」では開かない（採点結果は「今日やること」から再開できる）
- 表示できない位置は飛ばす（`canShow`）
- 再読み込みすると同じ位置を開く。結果画面と青空文庫の全文は、選択画面に戻る
- 初回に自動で開く使い方ガイドは履歴に入れない

## 1セッションの通信

| 順 | タイミング | API |
|---|---|---|
| 1 | AI生成または青空文庫を使う場合のみ | `/api/generate-text`、または `/api/aozora-search` → `/api/aozora-excerpt` |
| 2 | 精読画面に移る**前** | `/api/prepare-reading` |
| 3 | 全問回答して送信したとき | `/api/feedback` |
| 4 | 結果画面を開いたとき | `/api/summary` |

このほか、復習ノートで記述問題を解き直すときに `/api/feedback` を使います。

設問の作成を画面遷移の前に済ませることで、読み終わった直後に回答を始められます。

## ディレクトリ構成

```
seidoku-trainer/
├── server.js            # Express APIサーバー（全エンドポイント）
├── lib/                 # サーバーの補助処理（設問の検証・整形）
├── test/                # 自動テスト
├── api/index.js         # Vercel用エントリーポイント
├── vercel.json          # Vercel設定
├── vite.config.js       # Vite設定（/api のプロキシ）
├── index.html           # HTMLのひな形（Google Fontsの読み込み）
├── .env.example         # 環境変数のひな形
├── design-mockups/      # デザイン検討用のHTML 16案（アプリからは参照しない）
├── docs/                # このドキュメント
└── src/                 # フロントエンド
```

サーバーは `src/utils/` の `questionFormats.js`・`textUtils.js` と `src/data/skillCategories.js` も読み込みます。画面と同じ判定・記法を使うためです。
これらのファイルでは、ブラウザ専用の機能や拡張子を省いた `import` を使わないでください。

`src/` の内訳は[フロントエンド構成](12-frontend.md)を参照してください。
