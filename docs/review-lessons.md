# PR レビュー指摘の記録

## 方法

`gh api` で PR 264 件（#1〜#298）のレビュー本文・行コメント・PR へのコメントを集め、pullfrog と nyatinte のコメント 534 件を対象にした。

初回の分類で未確認の候補として挙げた 33 件は、候補ごとに元コメントの本文を読んで分類を確かめ、仕組みにする項目と外す項目に分けた。

Neon のレビューは、GitHub のコメント（レビュー本文・行コメント・PR へのコメント）に残っていない。

## 仕組み化した指摘

### `list-style: none` を付けたリストに `role="list"` がない

- 種類: チェックスクリプト
- 規則の要約: `list-style: none` を付けたリストには `role="list"` を付ける。
- 仕組み: `scripts/check-list-role.mjs`（テスト: `scripts/test-check-list-role.mjs`、`package.json` の `check` に組み込み）
- 出典: #109、#260
  - https://github.com/nyatinte/nyatinte.com/pull/109#discussion_r4551681341
  - https://github.com/nyatinte/nyatinte.com/pull/260#pullrequestreview-6497937788

### `skills-lock.json` が実体と合っていない

- 種類: チェックスクリプト・CODING_STANDARDS
- 規則の要約: `skills-lock.json` と `.agents/skills/` のディレクトリ・ハッシュを一致させる。
- 仕組み: `scripts/check-skills-lock.mjs`（テスト: `scripts/test-check-skills-lock.mjs`、`package.json` の `check` に組み込み）、`CODING_STANDARDS.md` の「スキル」節
- 出典: #103、#104、#111
  - https://github.com/nyatinte/nyatinte.com/pull/103#pullrequestreview-5874565464
  - https://github.com/nyatinte/nyatinte.com/pull/104#pullrequestreview-5874504857
  - https://github.com/nyatinte/nyatinte.com/pull/111#pullrequestreview-5877761223

### `dorny/paths-filter` の除外が効いていない

- 種類: チェックスクリプト
- 規則の要約: `dorny/paths-filter` で否定パターンを使うときは `predicate-quantifier: every` を設定する。
- 仕組み: `scripts/check-paths-filter.mjs`（テスト: `scripts/test-check-paths-filter.mjs`、`package.json` の `check` に組み込み）
- 出典: #104、#113
  - https://github.com/nyatinte/nyatinte.com/pull/104#discussion_r4550590702
  - https://github.com/nyatinte/nyatinte.com/pull/113#discussion_r4553269797

### 規約・ドキュメント・コメントの記述が実装や他の規約とずれる

- 種類: CODING_STANDARDS
- 規則の要約: 規約・ドキュメント・コメントを変えるときは実装と他の規約に合っているか確かめ、存在しないパスや機能を書かない。
- 仕組み: `CODING_STANDARDS.md` の「ドキュメントと PR」節
- 出典: #103、#108、#111、#113、#142
  - https://github.com/nyatinte/nyatinte.com/pull/103#discussion_r4550507110
  - https://github.com/nyatinte/nyatinte.com/pull/108#discussion_r4550820851
  - https://github.com/nyatinte/nyatinte.com/pull/111#discussion_r4552935497
  - https://github.com/nyatinte/nyatinte.com/pull/111#discussion_r4552935533
  - https://github.com/nyatinte/nyatinte.com/pull/111#discussion_r4552935542
  - https://github.com/nyatinte/nyatinte.com/pull/113#discussion_r4553182674
  - https://github.com/nyatinte/nyatinte.com/pull/142#discussion_r4572469999
  - https://github.com/nyatinte/nyatinte.com/pull/142#discussion_r4572470006
  - https://github.com/nyatinte/nyatinte.com/pull/142#discussion_r4572559489

### PR 説明が実装・差分とずれる

- 種類: CODING_STANDARDS
- 規則の要約: PR の説明は、最終的な差分に合わせて更新する。
- 仕組み: `CODING_STANDARDS.md` の「ドキュメントと PR」節
- 出典: #108、#138、#210、#259
  - https://github.com/nyatinte/nyatinte.com/pull/108#pullrequestreview-5874972483
  - https://github.com/nyatinte/nyatinte.com/pull/138#pullrequestreview-5902163114
  - https://github.com/nyatinte/nyatinte.com/pull/210#pullrequestreview-6049963284
  - https://github.com/nyatinte/nyatinte.com/pull/259#pullrequestreview-6488876662

### 重複実装・値の二重管理

- 種類: CODING_STANDARDS
- 規則の要約: 同じ処理・同じ値（CSS の値を JS に写すなど）を複数の場所に持たず、やむを得ず持つときは片方を変えたらもう片方も変わる形にする。
- 仕組み: `CODING_STANDARDS.md` の「実装の判断」節
- 出典: #109、#113、#118、#138、#224
  - https://github.com/nyatinte/nyatinte.com/pull/109#discussion_r4551681372
  - https://github.com/nyatinte/nyatinte.com/pull/113#discussion_r4553182683
  - https://github.com/nyatinte/nyatinte.com/pull/118#discussion_r4559463602
  - https://github.com/nyatinte/nyatinte.com/pull/138#discussion_r4571866099
  - https://github.com/nyatinte/nyatinte.com/pull/224#pullrequestreview-6152560318

### 未使用・到達不能・効果のないコード

- 種類: CODING_STANDARDS
- 規則の要約: 変更で参照されなくなったファイル、`prop`、分岐、代入は同じ変更で消す。
- 仕組み: `CODING_STANDARDS.md` の「実装の判断」節
- 出典: #112、#113、#118、#198、#210、#259
  - https://github.com/nyatinte/nyatinte.com/pull/112#discussion_r4564492439
  - https://github.com/nyatinte/nyatinte.com/pull/113#discussion_r4553269826
  - https://github.com/nyatinte/nyatinte.com/pull/118#discussion_r4553874631
  - https://github.com/nyatinte/nyatinte.com/pull/198#discussion_r4669383525
  - https://github.com/nyatinte/nyatinte.com/pull/210#pullrequestreview-6049963284
  - https://github.com/nyatinte/nyatinte.com/pull/259#pullrequestreview-6488876662

### `aria-current` の付与・値が実態と合わない

- 種類: CODING_STANDARDS
- 規則の要約: ナビゲーションのリンクに現在地に合わせて `aria-current`（現在のページなら `page`、その節の中なら `location` か `true`）を付け、同じナビで現在地を示すリンクを 2 つにしない。
- 仕組み: `CODING_STANDARDS.md` の「アクセシビリティ」節
- 出典: #128、#296、#298
  - https://github.com/nyatinte/nyatinte.com/pull/128#discussion_r4563155484
  - https://github.com/nyatinte/nyatinte.com/pull/128#discussion_r4563378120
  - https://github.com/nyatinte/nyatinte.com/pull/296#pullrequestreview-6520827359
  - https://github.com/nyatinte/nyatinte.com/pull/298#pullrequestreview-6520828799

### コピー結果の読み上げ・ボタンラベル

- 種類: CODING_STANDARDS
- 規則の要約: コピーの結果はライブリージョンに出して同じ結果が続いても読み上げられるようにし、ボタンのラベルを結果の文言に差し替える場合は一定時間後に操作名へ戻す。
- 仕組み: `CODING_STANDARDS.md` の「アクセシビリティ」節
- 出典: #109、#115
  - https://github.com/nyatinte/nyatinte.com/pull/109#discussion_r4551681348
  - https://github.com/nyatinte/nyatinte.com/pull/115#discussion_r4553481181

### 文字とフォーカスリングのコントラスト

- 種類: CODING_STANDARDS
- 規則の要約: 文字とフォーカスリングのコントラストを背景に対して WCAG AA（文字 4.5:1、非テキスト 3:1）以上にし、文字の濃さは `opacity` ではなく色のトークンで調整する。
- 仕組み: `CODING_STANDARDS.md` の「アクセシビリティ」節
- 出典: #224、#297
  - https://github.com/nyatinte/nyatinte.com/pull/224#discussion_r4770938262
  - https://github.com/nyatinte/nyatinte.com/pull/297#discussion_r5065892859

### グローバルなキー処理・`touch-action`

- 種類: CODING_STANDARDS
- 規則の要約: ウィンドウ全体でキーを処理するときはボタンや入力欄の既定操作を奪わず、スクロールする領域の要素に `touch-action: none` を付けない。
- 仕組み: `CODING_STANDARDS.md` の「アクセシビリティ」節
- 出典: #202、#224、#234
  - https://github.com/nyatinte/nyatinte.com/pull/202#discussion_r4675004947
  - https://github.com/nyatinte/nyatinte.com/pull/224#discussion_r4772835562
  - https://github.com/nyatinte/nyatinte.com/pull/234#pullrequestreview-6370696324

### テストの対象と回帰防止

- 種類: CODING_STANDARDS
- 規則の要約: 実データや他要素にも出る固定文字列ではなく確かめたい要素やフィクスチャに対してテストを書き、変更の中心になる振る舞いをテストで固定する。
- 仕組み: `CODING_STANDARDS.md` の「テスト」節
- 出典: #140、#179、#182、#239、#279、#289
  - テストが実データ等に依存する指摘:
    - https://github.com/nyatinte/nyatinte.com/pull/179#discussion_r4658745569
    - https://github.com/nyatinte/nyatinte.com/pull/182#discussion_r4662536269
    - https://github.com/nyatinte/nyatinte.com/pull/279#pullrequestreview-6512598926
  - 回帰防止のテスト不足:
    - https://github.com/nyatinte/nyatinte.com/pull/140#discussion_r4572441007
    - https://github.com/nyatinte/nyatinte.com/pull/140#discussion_r4572549849
    - https://github.com/nyatinte/nyatinte.com/pull/239#pullrequestreview-6396374673
    - https://github.com/nyatinte/nyatinte.com/pull/289#pullrequestreview-6513386187

### 記事の出典と内容の重複

- 種類: CODING_STANDARDS
- 規則の要約: 記事の具体的な数値や主張には根拠へのリンクを付け、記事の中で同じ内容（同じポストの埋め込み、要点の重複）を繰り返さない。
- 仕組み: `CODING_STANDARDS.md` の「記事」節
- 出典: #260（1 つの PR の中で別々のレビューで繰り返し出た）
  - 出典・根拠リンク:
    - https://github.com/nyatinte/nyatinte.com/pull/260#pullrequestreview-6504998106
    - https://github.com/nyatinte/nyatinte.com/pull/260#pullrequestreview-6508535597
    - https://github.com/nyatinte/nyatinte.com/pull/260#pullrequestreview-6508859754
  - 内容重複:
    - https://github.com/nyatinte/nyatinte.com/pull/260#pullrequestreview-6495373171
    - https://github.com/nyatinte/nyatinte.com/pull/260#pullrequestreview-6497937788
    - https://github.com/nyatinte/nyatinte.com/pull/260#pullrequestreview-6508384571

### 記事ディレクトリの同居ファイル

- 種類: テスト（ビルド時検証）
- 規則の要約: 記事ディレクトリに `index.svx` が残っている場合、`index.md` と同居していても失敗させる（`src/lib/log/directory.ts` で #281 にて対応済み）。
- 仕組み: `src/lib/log/directory.ts`、`src/lib/log/frontmatter.test.ts`（`index.md` と `index.svx` の同居時に失敗するテストを追加）
- 出典: #220、#281
  - https://github.com/nyatinte/nyatinte.com/pull/220#discussion_r4710424854
  - https://github.com/nyatinte/nyatinte.com/pull/281#pullrequestreview-6512603803

## 外したもの

| 候補                                                       | 外した理由                                                                                                       |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 設定・条件の適用範囲が広すぎる                             | 指摘ごとに対象が違い、共通の規則にできない（#102 は `.gitignore`、#119 は view transition、#288 はリロード条件） |
| ライセンス表記                                             | #111 と #120 の 2 件だが、vendored skill とフォントで対象が違い、今後も出にくい                                  |
| 公開ページ/フィードのメタ情報                              | #109 の 2 件は同じ PR の続き。#234 のスライドのメタは別件で 1 回                                                 |
| 未参照画像・アセット                                       | #211 と #250 の 2 件だが、種類が違う                                                                             |
| 境界ビューポート/固定寸法                                  | 指摘ごとに原因が違うレイアウトの個別問題                                                                         |
| 代替入力で操作・情報が得られない                           | #172（JS 無効のクリアボタン）と #273（ホバーのみ）で種類が違う。#260 は該当しない                                |
| ブラウザ履歴・URL パラメータの同期                         | #172 と #234 の 2 件。SvelteKit の API の使い方に依存し、共通の規則にしにくい                                    |
| 状態リセット・クリーンアップ漏れ                           | 実質 #168 の `CopyButton` だけ。#202 と #224 は別の種類                                                          |
| CI/スクリプトの終了コードの握りつぶし                      | #132 と #211 の 2 件だが、原因が違う（終了コードの意味と、コマンド置換）                                         |
| 環境変数・リモート名など実行環境依存                       | #113 と #282 の 2 件だが、対象が違う                                                                             |
| `minimumReleaseAge` による CI 一時失敗                     | 依存更新の運用上の待ちで、コードの規則ではない                                                                   |
| 接地・接触中の入力/蓄積条件                                | pogo の物理の個別仕様（#202、#239）                                                                              |
| 物理エンジンの接触・姿勢・法線計算                         | pogo の物理の個別不具合（#202、#286）                                                                            |
| テーマ状態の解決・OS 配色変更への追従                      | #206 と #296 の 2 件だが、対象が違う（X 埋め込みとテーマボタン）                                                 |
| Markdown/HTML 構文解析が正規表現ベース                     | #195 の 1 つの PR だけ                                                                                           |
| directive の構造検証と変換範囲の不一致                     | #196 の 1 件。#260 は別の種類                                                                                    |
| ツールチェーンバージョンの固定                             | #289 と #290。#290 で `rust-toolchain.toml` に一本化済み                                                         |
| wasm ハッシュ検査の入力集合                                | #289 と #290 の 2 件だが、pogo wasm のビルドだけの話                                                             |
| テーマ/背景の適用がページクラス依存                        | #140 の 1 つの PR だけ                                                                                           |
| 公開前に削除すべき一時デバッグ設定・未記入プレースホルダー | #187 の一時デバッグ用環境変数と #260 の記事の編集用プレースホルダーで種類が違い、それぞれ 1 回ずつ               |
