# 好きなものページの画像クレジット

`/favorites` の一覧と詳細に使う画像の出典と利用条件を記録する。外部画像のホットリンクはしない。

## 現在の画像

一覧・詳細の7枚は、自作の SVG イラスト5枚と、本人のプレイ画面2枚で構成している。いずれも公式素材でも第三者素材でもない。

- `static/images/favorites/pogostuck.webp` — Pogostuck の本人のプレイ画面（1280×1280 WebP）
- `static/images/favorites/pogo-legend-974.webp` — 本人のプレイ画面（Pogo Legend #974 達成画面, 2560×1440 を 1280×720 に縮小して WebP 化）
- `static/images/favorites/jelly.svg` — 自作 SVG イラスト
- `static/images/favorites/udon.svg` — 自作 SVG イラスト
- `static/images/favorites/ramen.svg` — 自作 SVG イラスト
- `static/images/favorites/keyboard.svg` — 自作 SVG イラスト
- `static/images/favorites/penguin.svg` — 自作 SVG イラスト

Pogostuck は nyatinte 本人が撮影したプレイ画面を使っている。公式のアートワークでも第三者素材でもなく、録画時に写り込んだ UI 部分はトリミングしてある。

ゼリー、うどん、ラーメン、キーボード、ペンギンの5枚は、このサイトのために描いた自作の SVG イラストで、公式素材でも第三者素材でもない。

## 公式 Pogostuck 画像の検討（2026-12-02）

- 開発・販売: Superku
- Steam ストア: https://store.steampowered.com/app/688130/Pogostuck_Rage_With_Your_Friends/
- 公式サイト: https://www.pogostuck.com/
- プレスキット: https://www.pogostuck.com/sheet.php?p=pogostuck

確認した内容:

- 公式サイトの `presskit()` は上のプレスキットを指す。ページはテンプレートのまま壊れていて（会社名が `Company Name`、履歴のセクションで PHP の Fatal error）、画像のリンクも利用条件の記載もない。
- 公式サイトの画像（`mainBig.jpg`、`screens.jpg` など）とフッターにも、利用許諾・クレジット指定・商用可否の記載がない。
- Steam ストアのカプセル画像・スクリーンショットにも、第三者が再利用してよいという条件の記載がない。

判断: 利用条件を確認できなかったため、公式画像は使わない。代わりに本人のプレイ画面を使う。

## 画像を差し替えるとき

画像の差し替えは、その項目の `image`（`src`、`width`、`height`、`alt`）を `src/lib/favorites/favorites.ts` で変え、ファイルを `static/images/favorites/` に置くだけでよい。コンポーネント側のパスは変えない。

差し替える画像が自作でない場合は、先にこのファイルへ出典 URL、ライセンス、クレジット表記を記録する。利用条件を確認できない画像は使わず、ホットリンクもしない。
