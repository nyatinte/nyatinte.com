# CODING_STANDARDS.md

レビューで判断する基準をまとめる。lint・型・テストで強制できる規則は設定とテストに任せ、ここには判断が必要なものだけを置く。

## 利用者に見える出力

- コピー用 Markdown、`Accept: text/markdown`、HTML の除去など、利用者が受け取る文字列を変えるときは、境界のケースも確認する。トップレベルのマークアップだけでなく、Markdown のコードフェンスやインデントしたコードブロックの中身が保持されるかを見る。
- 出力を変えるときは、変更前と変更後の実際のレスポンスを比べ、意図した差分だけが残っていることを確認する。

## コメント

- コードが何をしているかを説明するコメントは書かない。名前や構造で意図が伝わるように書く。この規則は lint では強制できないため、レビューで確認する。
- 残してよいのは、こちらで変えられない外部要因（外部 API・ブラウザ・ライブラリの仕様や不具合、ライセンス表記、ツールのディレクティブ）に紐づく理由だけとする。理由を書くときは、対象となる外部仕様・製品名を明記する。
- 順序や不変条件などの制約はコメントに書かず、型・テスト・lint で強制する。
- コメントアウトしたコードは残さない。
- lint 等の抑制ディレクティブ（`oxlint-disable` など）はまず根本修正を検討し、変えられない理由で残す場合にのみ具体的な理由を添える。

## 実装の判断

- TypeScript は関数と値で構成し、class 宣言は使わない。
- Valibot の各項目に `description` と `examples` を付ける。
- 300 行を超えるファイルは役割に沿って分割を検討する。
- 全ページに共通する処理・スタイル（テーマのトークンと切り替えの transition、Reduce Motion の扱い、ヘッダー・ナビ、`theme-color` などの head、View Transition の設定）は、ルートレイアウトか共有の場所（`src/lib/styles/`、`src/lib/components/` など）に置き、ページやレイアウトごとにコピーしない。テーマ切り替えのフェードは `src/lib/styles/theme-transition.css` が、切り替え中（`:root` に `data-theme-transition` が付いている間）だけ、`html`/`body` の背景色と、`.site` 配下の背景色・枠線色、`.site` 直下の要素（ページの面とヘッダー）の文字色に自動で付ける。ページやコンポーネントでテーマ色の transition を書かない。グローバル CSS が届かないところだけ例外として個別に書く。継承されるため全要素には付けられない `fill`/`stroke` と、シーン固有の回転や透明度（氷山シーン）がそれにあたる。例外でも長さとイージングは `--home-theme-duration` と `--home-theme-easing` を使う。`color` の transition は入れ子にしない（Chrome で子孫側の変化が遅れる）。

## 記事の部品

記事から呼び出す共通部品は、Svelte を import せず、`:::name` の directive で書く。使える名前は `figure`、`flow`、`x-post`、`closing`、`new-year-card`、`timeline`、`timeline-item`。新しい名前を足すときは、変換の対応表と部品を同じ変更で追加する。知らない名前はビルドを失敗させる。

図解の枠や X のポスト、締めの吹き出しは部品に任せる。図の中身（SVG の path や、その記事だけの HTML）は `:::figure` の中に直接書く。部品を入れ子にするときは、外側のフェンスをコロン 4 つ以上にする（`::::figure` の中に `:::flow`）。タイムラインを入れ子にするときは、`timeline`、`timeline-item`、`x-post` の順に外側のコロンを多くする（例: `:::::timeline` の中に `::::timeline-item`、その中に `:::x-post`）。

コピー用 Markdown と `Accept: text/markdown` では、`:::name` を HTML や Svelte に展開せず、記事ファイルと同じ書き方のまま出す。

## 画像

記事に載せる画像の置き方と書き方。配信時の絶対 URL 化や、Markdown 画像への幅・高さの自動付与はまだ実装しない。

- 記事固有の画像は `src/content/log/<slug>/` に置き、ファイル名は英小文字・数字・ハイフンを使う（例: `./terminal-output.webp`）。OGP はこれまでどおり同じディレクトリの `./og.jpg` などとし、本文の画像には使わない。サイト共通の装飾だけ `static/images/` を使う。
- 外部の画像ホスト、R2、Cloudflare Images は使わない。本文から http(s) の画像を参照しない。記事の資料画像を `static/images/` に足さない。
- X の公式埋め込み（`:::x-post`）だけは例外とする。
- 新たに置く本文画像は WebP にする。幅は 1280px を上限（本文カラム 40rem の 2x）とし、1 枚あたり 200KB を目安にする。OGP は 1200×630 のまま。
- 本文では `![代替テキスト](./filename.webp)` と書く。代替テキストは必須。装飾だけは `<img>` の `alt=""` を使う。
- `<img>` には `width` と `height` を付け、先頭の大きな画像以外は `loading="lazy"` にする。
- コピー用 Markdown と `Accept: text/markdown` では、実装後、画像を `https://nyatinte.com/...` の絶対 URL にする。記事ファイル上のパスは相対のままにする。
