# 好きなものページの画像クレジット

`/favorites` に載せる画像の出典と利用条件を記録する。利用条件を確認できない画像は使わず、プレースホルダにする。リポジトリに画像を置くのは、条件が確認できた場合だけとする。外部画像のホットリンクはしない。

## Pogostuck: Rage With Your Friends

- 開発・販売: Superku
- Steam ストア: https://store.steampowered.com/app/688130/Pogostuck_Rage_With_Your_Friends/
- 公式サイト: https://www.pogostuck.com/
- プレスキット: https://www.pogostuck.com/sheet.php?p=pogostuck

### 確認した結果（2026-12-02）

- 公式サイトの `presskit()` は上のプレスキットを指す。ページはテンプレートのまま壊れていて（会社名が `Company Name`、履歴のセクションで PHP の Fatal error）、画像のリンクも利用条件の記載もない。
- 公式サイトの画像（`mainBig.jpg`、`screens.jpg` など）とフッターにも、利用許諾・クレジット指定・商用可否の記載がない。
- Steam ストアのカプセル画像・スクリーンショットにも、第三者が再利用してよいという条件の記載がない。

### 判断

利用条件を確認できなかったため、公式画像は使わない。一覧と詳細の画像は、このリポジトリで作ったプレースホルダ（アイコンと背景色だけ）を表示する。

### 画像を差し替えるとき

1. 開発者（Superku）から画像の利用許諾を書面（メールなど）で得る。連絡先は公式サイトに載っている。
2. 許諾の内容とクレジット表記をこのファイルに書く。
3. 画像を `static/images/favorites/` に置き、データに追加する。ホットリンクはしない。
