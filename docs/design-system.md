# デザインシステム

`src/lib/styles/home-tokens.css` のトークンと共通コンポーネントの使い方をまとめる。

## 色とテーマ

- `:root` は `color-scheme: light dark`。保存テーマがなければ OS の `prefers-color-scheme` に従う。
- テーマの保存値は `localStorage` の `nyatinte-home-theme`。`src/app.html` が描画前に `html[data-home-theme="light"]` か `html[data-home-theme="dark"]` を付ける。
- `html[data-home-theme="light"]` は `--home-scheme: light` と `color-scheme: light`、`html[data-home-theme="dark"]` は `--home-scheme: dark` と `color-scheme: dark` を設定する。
- テーマで変わる色トークンは `light-dark(ライト値, ダーク値)` で両テーマの値を持つ。

### UI トークン

| トークン                | 値                                                                                       | 使う                                                                                | 使わない                 |
| ----------------------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------ |
| `--home-background`     | `light-dark(oklch(88.02% 0.036 216.59deg), oklch(23.64% 0.0423 254.98deg))`              | ページ、フッター、図解の背景                                                        | 通常の文字色             |
| `--home-foreground`     | `light-dark(oklch(34.54% 0.0403 233.17deg), oklch(97.25% 0.0113 217.54deg))`             | 本文、基本の文字色、アイコン                                                        | 通常の背景面             |
| `--home-accent`         | `light-dark(oklch(48% 0.13 34.54deg), oklch(73.24% 0.1149 34.54deg))`                    | 本文リンク、強調、hover、現在地の目印                                               | 広い面の塗り             |
| `--home-nav-background` | `light-dark(oklch(97.82% 0.0109 211.04deg / 86%), oklch(26.35% 0.0363 241.87deg / 88%))` | ナビ、ボタン、`code`/`pre`、表見出し、図解の枠などの浮いた面                        | ページ全体の背景         |
| `--home-nav-border`     | `light-dark(oklch(37.56% 0.0517 232.15deg / 14%), oklch(97.35% 0.0168 225.19deg / 20%))` | 枠線、区切り線、表の罫線                                                            | 文字色                   |
| `--home-nav-current`    | `light-dark(oklch(40.71% 0.0602 233.23deg / 12%), oklch(95.5% 0.0295 223.75deg / 16%))`  | 現在地や選択中の項目の面、共有ボタン、RSS リンク、ページ先頭へ戻るボタンの hover 面 | 通常の背景面             |
| `--home-focus-inner`    | `oklch(100% 0 0deg)`                                                                     | ホームの氷山シーンでペンギンに付けるフォーカス輪郭の内側（`outline`）               | 一般 UI のフォーカス輪郭 |
| `--home-focus-outer`    | `oklch(31.6% 0.0526 240.84deg)`                                                          | ホームの氷山シーンでペンギンに付けるフォーカス輪郭の外側（`box-shadow`）            | 一般 UI のフォーカス輪郭 |

### シーン用トークン

`--home-sky`、`--home-cloud`、`--home-far-ice`、`--home-far-ice-light`、`--home-sea`、`--home-distant-ice`、`--home-glacier`、`--home-glacier-depth`、`--home-glacier-highlight`、`--home-sun`、`--home-moon`、`--home-aurora-base`、`--home-aurora-blue`、`--home-aurora-violet`、`--home-aurora-mint`、`--home-aurora-mask`、`--home-initial-orbit`、`--home-initial-aurora-opacity` はホームの氷山シーンで使い、`pogo` ページの空・背景・地形と「好きなもの」ページのバブル・詳細でも使う。一般の UI や記事では使わない。`--home-initial-orbit` と `--home-initial-aurora-opacity` はダーク時にだけ設定される。

### 補助色の `color-mix`

- 控えめな補助文字（`LogDate` の相対表記、`RssLink` の `subdued`）: `color-mix(in oklch, var(--home-foreground) 78%, var(--home-background))`。通常の本文色には使わない。
- 日付アイコン（`LogDate`）: `color-mix(in oklch, var(--home-accent), var(--home-foreground) 35%)`。`LogDate` のカレンダーアイコン以外には使わない。

これらは `:root` のトークンにせず、使うコンポーネントの中に書く。

## タイポグラフィと本文リンク

- 記事カラム: `width: min(40rem, calc(100vw - 2.5rem))`
- `.prose`: `font-size: 1rem; line-height: 1.8;`
- 記事の `h1`: `font-size: clamp(2rem, 1.5rem + 2vw, 3.2rem); font-weight: 600; line-height: 1.2; letter-spacing: -0.04em;`
- `.prose` の `h2`: `font-size: clamp(1.35rem, 1.2rem + 0.5vw, 1.65rem); font-weight: 600; line-height: 1.3; letter-spacing: -0.03em;`
- `.prose` の `h3`: `font-size: clamp(1.125rem, 1.05rem + 0.3vw, 1.25rem); font-weight: 600; line-height: 1.3; letter-spacing: -0.03em;`
- `.prose` の `code` と `pre`: `font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;`
- 本文リンク `.prose a:not(.heading-anchor)`: `color: var(--home-accent); text-decoration-line: underline; text-decoration-thickness: 1px; text-underline-offset: 0.18em;`。`:hover` と `:focus-visible` では `text-decoration-thickness: 2px;`。
- 見出しアンカー `.heading-anchor`: `text-decoration: none;`。本文リンクの色と下線を付けない。見出しの hover、focus-within、タッチ端末でアイコンを表示する。

本文のリンクにはアクセント色と下線を使う。見出しアンカーには同じ見た目を使わない。

## 操作要素のサイズ

- 押せる要素は `min-block-size: 2.75rem`（44px）以上を確保する。ヘッダーのナビ、ソーシャルリンク、ワードマーク、フッター、パンくず、前後記事、共有ボタン、RSS リンクが対象になる。
- ナビ、フッター、前後記事のモバイル切り替えは `width <= 700px`、デスクトップは `width > 700px` とする。

## コンポーネント

### `HomeNavigation`

- 主要な項目はアイコンとテキストラベルを並べる。項目は `ホーム`、`ログ`、`好きなもの`。
- 左のワードマーク `nyatinte.com` は常にホームへのリンクにする。`ホーム` の項目は `width` にかかわらずナビの先頭に表示する。`/` では `ホーム` の項目に `aria-current="page"` を付け、ワードマークには付けない。
- GitHub と X のリンクはアイコンだけにし、`aria-label`、`title`、`.sr-only` で名前を付ける。
- テーマ切り替えボタンはアイコンだけにし、`aria-label` と `title` を `テーマを切り替え` にする。状態はアイコンと `aria-pressed` で伝える。
- `aria-pressed` は保存テーマ、または未保存なら OS の設定を反映した実効テーマに従う。ダークで `true`、ライトで `false` になる。サーバー描画直後のマークアップには `aria-pressed` がなく、マウント後に付く。
- `width <= 700px` では項目を画面下部に固定表示する。画面の高さが 420px 以下では固定をやめる。テーマ切り替えボタンはヘッダー上部に移り、GitHub と X の右に並べる。

### 記事の目次（モバイル）

- 対象は `/log/[slug]` の見出しがある記事とする。`width < 1150px` ではピルとボトムシートを表示し、`width >= 1150px` では sticky なデスクトップ目次を表示する。`width < 1150px` のデスクトップ目次は `display: none` でキーボード操作と支援技術から外す。目次を表示する記事ページでは、`width < 1150px` の間は単独の `BackToTop` を表示しない。
- 画面右下に分割ピルを置く。左の `↑` は `48 × 48` で `scrollY >= 300` のときだけ表示し、区切り線を挟んで右の `目次` は `88 × 48` で常に表示する。ピルは `--home-nav-background`、`--home-nav-border`、`--home-accent` を使う。`width > 700px` では画面端から 1.5rem（セーフエリアを考慮）、`width <= 700px` では下部ナビの上端から約 15px 上（`calc(max(1rem, env(safe-area-inset-bottom)) + 4.875rem)`）に置く。`width <= 700px` かつ高さ 420px 以下ではヘッダー内のナビに合わせて画面端から 0.75rem にする。
- `目次` を押すと `<dialog>` のボトムシートを開く。`width <= 700px` では幅いっぱい、`701px <= width < 1150px` では最大 32rem で中央寄せにする。見出しは `h2` と字下げした `h3` を並べ、現在の見出しはアクセント色の左線、薄いアクセント色の背景、太字で示す。押せる項目は高さ 44px 以上にする。一覧があふれるときは右端に細いスクロールバーと下端のフェードを出し、開いたときは現在の見出しが見える位置までスクロールする。
- 開くときは `navigator.vibrate(10)` を対応端末で呼ぶ。シートは Esc、背景のクリック、閉じるボタン、見出しの選択で閉じ、開いたら閉じるボタンへ、閉じたら `目次` ボタンへフォーカスを戻す。見出しを選ぶとシートを閉じて対象へスクロールする。
- `prefers-reduced-motion: reduce` ではシートのアニメーションと振動を止め、スクロールを即時にする。

### `LogDate`

- `showRelative` を渡すと、絶対日付の後ろに `（相対表記）` をインラインで表示する。相対表記はクライアントの `onMount` 後に計算するため、サーバー描画では絶対日付だけになる。
- 使う場所: ログ一覧、記事ヘッダーの公開日と更新日、スライド一覧。
- 使わない場所: 記事本文では `showRelative` を付けない。記事本文のタイムライン部品は `LogDate` を絶対日付だけで使う。

### 共有ボタン

- 共有系のボタンには `src/lib/styles/share-action.css` の `.share-action` を使う。
- `CopyButton` は成功と失敗の文言を 2000ms 表示する。文言の長さで幅が変わらないよう `.share-action-labels` の重なりグリッドを使い、スクリーンリーダーには `.share-action-status`（`aria-live="polite"`）で伝える。
- コピー処理を独自に作らず `CopyButton` を使う。

### 記事のアクション

- 記事上部の `.article-meta` に日付と `CopyMdxButton`（`Markdown をコピー`）を置く。`Markdown をコピー` は記事末尾に移さない。
- 記事末尾の `.article-actions` は上に `--home-nav-border` の区切り線を 1 本引く。左に `ArticleShare`（`リンクをコピー`、`X でシェア`）、右に `RssLink` の `subdued`（`RSS で購読`）を置く。
- `RssLink` は一覧ページなどでは枠付きのボタンとして使う。記事末尾のように共有アクションより抑えたい場所だけ `subdued` を付ける。

### パンくずリスト、前後記事、`SiteFooter`

- 記事の先頭に `ホーム / ログ` のパンくずリストを置く。`ログ` に `aria-current="location"` を付ける。
- 記事末尾のアクションの下に前後記事ナビを置く。一覧の並び順のまま、前の記事を左、次の記事を右に置く。片方しかなくてもデスクトップでは 2 列グリッドの左右位置を保ち、`width <= 700px` では 1 列にする。
- `SiteFooter` はホーム（`/`）、エラーページ、スライド表示（`/slides/[id]`）では表示しない。それ以外のページではルートレイアウトから表示する。リンクは `ログ`、`好きなもの`、`RSS`、`GitHub`、`X`。
- `width <= 700px` では固定下部ナビと重ならないよう、フッターの下に `calc(max(1rem, env(safe-area-inset-bottom)) + 5rem)` の余白を取る。
