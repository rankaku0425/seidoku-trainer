# APIリファレンス

[← README（索引）へ戻る](../README.md)

すべて [`server.js`](../server.js) で定義しています。リクエスト本文はJSONで、上限は2MBです。

| メソッド・パス | 内容 | レート制限 |
|---|---|---|
| `GET /api/access` | 合言葉の要否と正否の確認 | 合言葉 |
| `GET /api/aozora-search` | 青空文庫の作品検索 | 軽量 |
| `GET /api/aozora-fulltext` | 作品の全文取得 | 軽量 |
| `POST /api/aozora-excerpt` | 作品からの抜粋作成 | AI |
| `POST /api/prepare-reading` | 下線部・ルビ・設問・注釈の作成 | AI |
| `POST /api/feedback` | 採点 | AI |
| `POST /api/summary` | 総評の作成 | AI |
| `POST /api/generate-text` | 文章生成（SSE） | AI |

## レート制限

| 区分 | 上限（1IPあたり） |
|---|---|
| AI | 15分間に30回 |
| 軽量 | 15分間に60回 |
| 合言葉 | 15分間に60回 |

回数は**区分ごとに合算**します。エンドポイントごとに30回ではありません。
1セッションでAI区分を3回（AI生成・青空文庫では4回）使うのが目安です。
超過すると429と `{ "error": "リクエストが多すぎます。…" }` を返します。画面側はこの文言を表示せず、通常の失敗と同じ扱いにします。

## 合言葉

環境変数 `ACCESS_CODE` を設定した場合、AI区分のAPIには `X-Access-Code` ヘッダーが必要です。値は合言葉をURLエンコードしたものです。
ないか間違っていると401を返します。誤りもレート制限の回数に数えます。

## エラー

`generate-text` 以外は、失敗時に次のステータスと `{ "error": "メッセージ" }` を返します。

| ステータス | 主な原因 |
|---|---|
| 400 | JSONの構文エラー、`q` が文字列でない、`questions` が配列でない（採点）、`result` がない（総評） |
| 401 | 合言葉がない、または違う（AI区分のみ） |
| 413 | リクエスト本文が2MBを超えた |
| 429 | レート制限 |
| 500 | AI・青空文庫の処理の失敗、その他の例外 |

入力の検証は400の行に挙げた項目だけです。各ハンドラーは `asyncRoute` で包んでおり、処理されなかった例外は末尾のエラーハンドラーが500として返します。
新しいAPIを追加するときも `asyncRoute` で包んでください。包まないと、例外でサーバーが停止します。

## GET /api/access

`{ "required": 合言葉が必要か, "granted": 利用できるか }` を返します。

## GET /api/aozora-search

| クエリ | 説明 |
|---|---|
| `q` | 検索語。空白区切りでAND検索。各語が作品名か著者名に含まれる作品を返す。空なら `results` は空配列 |

```json
{
  "results": [
    { "workId": "049866", "title": "変身", "author": "カフカフランツ", "note": "原田義人訳", "cardUrl": "https://www.aozora.gr.jp/cards/001235/card49866.html" }
  ]
}
```

最大30件。`note` は訳者または校訂者で、いなければ `null` です。

## GET /api/aozora-fulltext

クエリは `workId`。`{ title, author, content }` を返します。`content` はタグとルビを除いた全文です。

## POST /api/aozora-excerpt

| 項目 | 説明 |
|---|---|
| `workId` | 作品ID |
| `difficulty` | 学年。省略時は中学3年生 |
| `sentenceCount` | 文数。省略時は8（画面からは常に指定する） |
| `startMode` | `auto`・`text`・`offset` |
| `startText` | `text` のときの開始位置の説明 |
| `startOffset` | `offset` のときの、全文中の文字位置（数値） |

```json
{
  "title": "作品名",
  "author": "著者名",
  "source": "青空文庫「作品名」著者名",
  "cardUrl": "図書カードのURL",
  "leadText": "リード文、またはnull",
  "content": "抜粋した本文"
}
```

## POST /api/prepare-reading

| 項目 | 説明 |
|---|---|
| `content`、`title` | 本文とタイトル |
| `difficulty` | 学年、またはサンプルの難易度。省略時は中学3年生 |
| `questionCount` | 設問数。`null` なら4〜6問 |
| `leadText` | リード文、または `null` |
| `focusCategories` | 優先するカテゴリの配列。未定義のキーは無視する |
| `formats` | 出題形式の配列（`radio`・`blank`・`multi`・`truefalse`・`order`・`extract`・`text`）。省略時や有効な値がないときはすべて |

応答は `{ markedContent, questions, annotations }`。形式は[データ形式](11-data-formats.md)を参照してください。

## POST /api/feedback

| 項目 | 説明 |
|---|---|
| `content` | 下線部とルビの記法を含む本文（`markedContent`） |
| `title`、`leadText` | タイトルとリード文 |
| `questions` | 設問の配列。`prepare-reading` が返したものをそのまま送る |
| `answers` | 設問IDをキー、回答を値とするオブジェクト。値の形式は[データ形式](11-data-formats.md#形式ごとのデータ)を参照 |

```json
{
  "feedbackItems": [
    { "id": "q1", "correct": true, "actual": "模範解答", "comment": "コメント", "evidence": "根拠となる文、またはnull" }
  ],
  "overallComment": "全体コメント"
}
```

記述以外の `correct` と `actual` は、設問の `correctAnswer` からプログラムで決まります。複数の項目からなる正解は、改行区切りの文字列になります。
`evidence` は本文にあることを確認済みで、記法と空白を除いた文字列です。

## POST /api/summary

`title`・`content`（元の本文）・`leadText` と、`result` を送ります。
`result` のうちサーバーが使うのは `questions`・`answers`・`feedbackItems` です。

```json
{
  "score": 75,
  "strongPoints": ["良かった点"],
  "weakPoints": ["改善点"],
  "readingPattern": "読解パターン",
  "nextSteps": "次回意識すること"
}
```

## POST /api/generate-text

`theme`・`sentenceCount`・`difficulty` を送ると、`text/event-stream` で返します。

```
data: {"text":"生成された文章の一部"}

data: [DONE]
```

ストリーム開始後はHTTPステータスを変えられないため、失敗時は200のまま `data: {"error":"…"}` を送ります。
画面側は、エラーを受け取った場合と、`[DONE]` が届かずに終わった場合を失敗として扱い、再試行ボタンを表示します。
