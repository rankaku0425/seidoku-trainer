# フロントエンド構成

[← README（索引）へ戻る](../README.md)

`src/` の構成です。[`main.jsx`](../src/main.jsx) が `App` をReactのStrictModeで描画します。

```
src/
├── main.jsx     # 起動処理
├── App.jsx      # 画面遷移と画面間のデータ受け渡し
├── index.css    # 全スタイル
├── components/  # 画面と部品
├── hooks/       # カスタムフック
├── utils/       # 画面に依存しない処理
└── data/        # 固定データ
```

## コンポーネントの関係

```
App
├── OnboardingGuide
├── TextSelector
│   ├── TodayPanel
│   ├── TextGenerator
│   └── AozoraSelector
│       └── AozoraFullTextModal
├── SentenceReader
│   ├── StepReader
│   ├── TextSheet
│   ├── MarkedText
│   ├── QuestionPanel
│   │   └── AnswerInputs
│   └── FeedbackPanel
│       └── MistakeNotes
├── ResultSummary（MistakeNotesも使う）
├── ReviewNotebook（TextSheet・MarkedText・QuestionPanel・FeedbackPanelも使う）
└── GrowthDashboard
    ├── RadarChart
    └── DataTransfer
```

| ファイル | 役割 |
|---|---|
| `TextSelector.jsx` | テキスト選択画面。出題の設定と、サンプル・自分で入力のタブも担当 |
| `TodayPanel.jsx` | 今日やること（途中の学習・復習・おすすめのサンプル） |
| `TextGenerator.jsx` | AIによる文章生成。SSEの受信と表示 |
| `AozoraSelector.jsx` | 青空文庫の検索・抜粋設定・プレビュー |
| `AozoraFullTextModal.jsx` | 全文から抜粋の開始位置を選ぶ |
| `SentenceReader.jsx` | 精読画面。縦書き・文字サイズ・音読の操作欄と語句の説明も含む |
| `StepReader.jsx` | 一文ずつ読む表示と着眼点 |
| `TextSheet.jsx` | 本文のパネル。狭い画面では、設問の位置のまま本文を開ける |
| `MarkedText.jsx` | 下線部・空欄・ルビ・根拠の強調を含む本文の表示 |
| `AnswerInputs.jsx` | 選択・複数選択・内容一致・並べ替えの回答欄 |
| `ReviewNotebook.jsx` | 復習ノートの一覧と解き直し |
| `QuestionPanel.jsx` | 設問の表示、回答、ヒント、「自信なし」、未回答の確認、文字数カウンター |
| `FeedbackPanel.jsx` | 採点結果 |
| `MistakeNotes.jsx` | 間違えた理由と原因 |
| `ResultSummary.jsx` | 結果と講評。成長記録と復習ノートへの保存も行う |
| `GrowthDashboard.jsx` | 成長記録画面 |
| `RadarChart.jsx` | SVGのレーダーチャート。複数データの重ね描きに対応 |
| `DataTransfer.jsx` | 学習データの書き出しと読み込み |
| `OnboardingGuide.jsx` | 使い方ガイド（全5ステップ、練習問題つき） |

使い方ガイドは、閉じるかスキップするまで起動時に表示されます。その後はヘッダーの「使い方」から開けます。

## フック

| ファイル | 役割 |
|---|---|
| `useAppHistory.js` | 画面の位置をブラウザの履歴に対応させる（[戻るボタン](04-architecture.md#ブラウザosの戻るボタン)） |
| `useReadAloud.js` | 文の配列を順に読み上げ、再生状態と現在の文の番号を返す。再生ごとに番号を付け、停止前の古い通知を無視する |
| `useSimulatedProgress.js` | 処理中であることを受け取り、95%に近づく疑似的な進捗率を返す |

## ユーティリティ

| ファイル | 役割 |
|---|---|
| `textUtils.js` | 文の分割、下線部・ルビ記法の解析（[データ形式](11-data-formats.md#本文の記法)） |
| `questionFormats.js` | 出題形式の一覧、回答済みの判定、正誤の判定、表示用の文字列（サーバーと共用） |
| `mistakes.js` | 間違いの原因の一覧、選択肢ごとの理由の検証、集計（サーバーと共用） |
| `questionSettings.js` | 出題形式の設定の保存 |
| `weakSkills.js` | 苦手なスキルの判定と、多めに出題する設定の保存 |
| `reviewNotes.js` | 復習ノートの保存と、復習日の計算 |
| `sessionDraft.js` | 途中の学習の保存・読み込み・削除 |
| `todayPlan.js` | 「今日やること」の内容の決定 |
| `backup.js` | 書き出す内容の作成、ファイルの検証、追加・置き換え |
| `navigation.js` | 画面の位置の形と、戻る・進むで表示できるかの判定 |
| `readingCues.js` | 一文ずつ読むときの着眼点 |
| `api.js` | JSONをPOSTする共通処理 |
| `prepareReadingApi.js` | `/api/prepare-reading` の呼び出し。失敗時は予備の設問を返し、例外は投げない |
| `growthHistory.js` | 成長記録の読み込み・保存・集計・削除 |

## 固定データ

| ファイル | 内容 |
|---|---|
| `sampleTexts.js` | サンプルテキスト10本 |
| `defaultQuestions.js` | 設問作成に失敗したときの予備の3問 |
| `skillCategories.js` | 6つの読解スキル |

## 変更時の注意

- **出題形式を増やすとき**：`questionFormats.js`（一覧・回答済み・判定・表示）、`lib/prepareQuestions.js`（AIへの指示・例・検証）、`QuestionPanel.jsx` と `AnswerInputs.jsx`（回答欄）を揃え、`test/questions.test.js` にテストを足す
- **保存するデータの形を変えるとき**：`backup.js` の検証と、`test/storage.test.js` も変更する。以前に書き出したファイルも読めるようにする
- **間違いの原因を変えるとき**：`mistakes.js` の一覧だけを変える。採点のプロンプトにも反映される。保存済みの記録で使われているキーは変えない
- **画面やモーダルを増やすとき**：`navigation.js` の `nav` に項目を足し、`useAppHistory` の `push` で開いて `back` で閉じる。別の状態で開閉すると、戻るボタンで閉じられなくなる
- **カテゴリを変えるとき**：`skillCategories.js` に加えて、`server.js` の設問作成プロンプトも変更する
- **難易度を変えるとき**：`TextGenerator.jsx` と `AozoraSelector.jsx` の `DIFFICULTY_OPTIONS`、`AozoraSelector.jsx` の `QUESTION_COUNT_BY_DIFFICULTY`、`server.js` の `difficultyGuide` と `diffGuide` を揃える
- **記法を変えるとき**：`textUtils.js` と、`server.js` のプロンプト、`lib/prepareQuestions.js`、`MarkedText.jsx` を揃える
- **開発時の二重呼び出し**：StrictModeにより、`npm run dev` では総評と全文取得のAPIが2回呼ばれる。本番ビルドでは起きない
- **未使用のexport**：`clearHistory`・`DEFAULT_CATEGORY` は現在どこからも使われていない
