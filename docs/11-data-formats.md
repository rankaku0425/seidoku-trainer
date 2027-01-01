# データ形式

[← README（索引）へ戻る](../README.md)

## 本文の記法

AIが本文に埋め込む記法は3種類です。解析は [`src/utils/textUtils.js`](../src/utils/textUtils.js) が行います。

| 記法 | 例 | 意味 |
|---|---|---|
| 下線部 | `【①重要語句】` | ①〜⑩の番号が付いた下線部 |
| 空欄 | `{{A\|しかし}}` | 空欄補充で隠した語句。画面では `[ A ]`、採点後は `[ A：しかし ]` と表示 |
| ルビ | `漢字《かんじ》` | 直前の漢字（「々」を含む）に付くふりがな |

- 下線部の中にルビを入れられます：`【①語彙《ごい》力】`
- ルビは漢字の直後にあるものだけが対象です。`云《い》う` は「云」だけにルビが付きます。
- AIへの指示では①〜⑥だけを使いますが、解析は⑩まで対応しています。

| 関数 | 役割 |
|---|---|
| `splitSentences` | 「。」の直後で文に分ける |
| `splitMarkedSentences` | 記法を含む本文を文に分ける。下線部の途中では区切らず、空白も残す |
| `parseBlanks` | 空欄とそれ以外に分ける |
| `fillBlanks` | 空欄に語句を戻す |
| `toPlainText` | すべての記法を外し、空欄に語句を戻す |
| `parseMarkedText` | 下線部とそれ以外に分ける |
| `parseRubyText` | ルビとそれ以外に分ける |
| `stripMarkerSyntax` | 下線部の記法だけを外す |
| `toSpeechText` | 記法を外し、読み上げ用の文字列にする。空欄は「空欄A」とする |

## 設問

| 項目 | 型 | 説明 |
|---|---|---|
| `id` | 文字列 | `q1` から順にサーバーが振る。回答と採点結果を対応させる |
| `type` | 文字列 | 形式。下の表を参照 |
| `question` | 文字列 | 設問文 |
| `hint` | 文字列・`null` | ヒント |
| `options` | 文字列の配列 | 画面に表示する選択肢・項目 |
| `correctAnswer` | 形式による | 正解 |
| `blankRef` | 文字列 | 対応する空欄の記号（空欄補充のみ） |
| `markerRef` | 数値・`null` | 対応する下線部の番号 |
| `charLimit` | `{ min, max }`・`null` | 文字数条件。`min` と `max` は片方だけでもよい（他方は `null`） |
| `category` | 文字列 | [6つの読解スキル](01-overview.md#6つの読解スキル)のキー |

### 形式ごとのデータ

| `type` | 形式 | `options` | `correctAnswer` | 回答 |
|---|---|---|---|---|
| `radio` | 選択、空欄補充（`blankRef` あり） | 選択肢 | 選択肢1つ。選択では、採点時に決める場合 `null` または項目なし | 文字列 |
| `multi` | 複数選択 | 選択肢 | 選択肢の配列 | 選択肢の配列 |
| `truefalse` | 内容一致 | 判定する文 | `○`・`×` の配列 | `○`・`×` の配列 |
| `order` | 並べ替え | 混ぜた項目 | 正しい順の配列 | 並べた順の配列 |
| `extract` | 抜き出し | なし | 本文の語句 | 文字列 |
| `text` | 記述 | なし | なし | 文字列 |

## 間違いの理由と原因

採点結果の `optionNotes` は、`options` と同じ並びの配列です。正解の選択肢や、理由が得られなかったものは `null` になります。理由がない設問では全体が `null` です。

```json
[{ "cause": "overstated", "reason": "本文は「多くの場合」と述べている。" }, null, null]
```

`cause` のキーは `missed`・`overstated`・`unfounded`・`reversed`・`reference`・`vocabulary`・`partial`・`condition` です（[意味](07-result-and-growth.md#間違いの傾向)）。

## 語句の説明

```json
[{ "term": "午后", "explanation": "午後のこと" }]
```

## 画面間で受け渡すテキスト

精読画面へ渡すオブジェクトの主な項目です。入手方法によって一部の項目はありません。

| 項目 | 説明 |
|---|---|
| `id`、`title`、`source`、`level`、`topic` | 文章の情報 |
| `content` | 記法を含まない元の本文 |
| `sentences` | `content` を文に分けた配列 |
| `leadText` | リード文（青空文庫のみ） |
| `markedContent`、`questions`、`annotations` | 設問作成の結果 |

## 成長記録

localStorageの `seidoku-growth-history` に、古い順の配列で保存します。

```json
[
  {
    "id": "1798732930630-0uiolg",
    "date": "2026-12-31T16:02:10.630Z",
    "title": "AIと人間の共存",
    "correctCount": 1,
    "totalCount": 2,
    "categories": {
      "main_idea": { "correct": 1, "total": 1 },
      "structure": { "correct": 0, "total": 1 }
    },
    "causes": { "reversed": 1 }
  }
]
```

カテゴリのない設問は `main_idea` として集計します。`causes` は原因ごとの回数で、以前の記録にはありません。

## 復習ノート

localStorageの `seidoku-review-notes` に、保存した順の配列で保存します。

| 項目 | 説明 |
|---|---|
| `id`、`savedAt` | 識別子と保存日時 |
| `stage` | 予定日以降に正解した回数（0〜3） |
| `nextReviewAt` | 次に復習する日の0時（端末の時刻） |
| `title`、`source`、`leadText`、`markedContent` | 文章 |
| `question` | 設問。選択問題には採点で使った正解を入れる |
| `evidence` | 根拠となる文、または `null` |
| `optionNotes` | 選択肢が違う理由、または `null`。以前に保存したものにはない |
| `unsure` | 正解だが「自信なし」で入った設問なら `true`。以前に保存したものにはない |

## 途中の学習

localStorageの `seidoku-draft` に1件だけ保存します。結果画面へ進むと消えます。

| 項目 | 説明 |
|---|---|
| `savedAt` | 保存日時 |
| `text` | [画面間で受け渡すテキスト](#画面間で受け渡すテキスト) |
| `phase` | `preview`・`question`・`feedback`。採点中は `question` として保存する |
| `answers` | 設問の `id` ごとの回答 |
| `hintUsedIds`、`unsureIds` | ヒントを開いた設問と、「自信なし」を付けた設問の `id` |
| `feedback` | 採点結果、または `null` |

## 書き出しファイル

| 項目 | 説明 |
|---|---|
| `app`、`version` | `seidoku-trainer` と、形式の版（現在は `1`） |
| `exportedAt` | 書き出した日時 |
| `history`、`notes` | 成長記録と復習ノートの配列 |
| `settings` | `formats`（出題形式の配列）と `focusWeak`（苦手なスキルを多めに出題するか） |

## localStorageの一覧

| キー | 内容 |
|---|---|
| `seidoku-growth-history` | 成長記録（最新50件） |
| `seidoku-review-notes` | 復習ノート（最大100問） |
| `seidoku-draft` | 途中の学習（1件） |
| `seidoku-question-formats` | 出題形式の設定 |
| `seidoku-focus-weak-skills` | 苦手なスキルを多めに出題するか（`on`・`off`） |
| `seidoku-tts-voice` | 音読で選んだ音声の `voiceURI` |
| `seidoku-onboarding-seen` | 使い方ガイドを閉じたら `1` |
