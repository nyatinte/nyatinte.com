# AGENTS.md

レビューや判断の基準は [CODING_STANDARDS.md](CODING_STANDARDS.md) を参照する。

## プロダクト

`nyatinte.com` の個人サイト。`/log` で、わからなかったことを調べて書いた記事を公開する。閲覧はログイン不要。記事はエージェントとの会話を Markdown に書き出し、`src/content/log/<slug>/index.md` に置く。記事用の OGP 画像も同じディレクトリに置ける。X での OGP を重視する。

記事の frontmatter は Zod で検証する。必須は `title`、`description`、`date`。任意は `updated` と `image`。不正な frontmatter はビルドを失敗させる。下書きは設けない。公開ページはビルド時のファイルを読む。一覧は日付の新しい順で、同じ日付ではスラッグの昇順である。

`/done` と `/done/` 以下は `/log` へ 301 で移す。トップページのナビゲーションからも `/log` へ移れる。

`/mcp` と、Worker での Cloudflare Access JWT の検証は残す。ツールは登録しない。ブログ用のツールはあとから足す。GitHub トークンは実績の PR 作成にだけ使っていた。使う箇所がなくなったので、設定から外してある。Actions の Secret と Cloudflare のシークレットが残っていれば、運用で削除できる。

開発・デプロイ方法は [docs/development.md](docs/development.md) を参照する。

## 実装上の決定

- SvelteKit + Svelte 5、TypeScript、Vite+、pnpm、Cloudflare Workers を使う。バージョンとコマンドは `package.json` を参照する。記事は `.md` だけで書き、mdsvex で変換する。
- `/mcp` は Cloudflare Access で保護し、Worker でも Access JWT を検証する。
- OGP は、frontmatter の `image` がなければ `src/routes/og.png` を共通画像に使う。記事のメタデータは公開ページから生成する。記事ごとの画像を画像生成 AI で作り、プロンプトをスキルにして記事を置く作業に組み込む方針は [docs/adr/0001-ogp-image-generation.md](docs/adr/0001-ogp-image-generation.md) に書く。費用がかかるため、今は実装しない。
- `wrangler.jsonc` を Worker 設定と型生成の正本とする。本番デプロイは Varlock Wrangler で既存の変数とシークレットを保持する。
- M PLUS 1p は `pnpm fonts:subset` でサイト内の使用文字だけにサブセット化し、`src/lib/assets/fonts/mplus1p-*-subset.woff2` をコミットする。コードのコメントと、別の書体で表示するスライド本文は数えない。記事や UI の文字を変えたら実行する。作り直していなければテストが失敗する。
- 好きなものの画像は `pnpm favorites:images` で 480w / 640w / 800w / 960w / 1080w の WebP バリアントを作り、一覧と詳細の `srcset` で使う。画像を変えたら実行する。`/images/*`・`/slides/*`・`/pogo/*` は 1 日キャッシュし、stale-while-revalidate を 7 日に設定する。
- ホームとほかのページの間の移動では、`+page.svelte` の `in:` トランジションが実 DOM の CSS アニメーションでホームを入場させる。ホームからほかのページへ移動するときは、ルートレイアウトの `onNavigate` が旧ホームの `.home` を複製して画面に固定し（`aria-hidden` と `inert` で支援技術と操作から外す）、`+page.svelte` の `data-transition="out"` の CSS アニメーションで退場させる。遷移は待たせず、退場と遷移の両方が終わってから複製を外す。旧ホームの透過レイヤーを View Transition のスナップショットにすると、背景が先に消えてレイヤーの下に新ページが二重写しで見えるため、ホームの退場には View Transition を使わない。ログ一覧と記事の間、`/favorites` と `/works` の一覧と詳細の間の移動でも、ルートレイアウトの `onNavigate` が `document.startViewTransition` で演出を始める。View Transition を始めない遷移では、進行中の View Transition があれば `activeViewTransition?.skipTransition()` でスキップする。API がないときは view transition を使う演出をしない（ホームの入場と退場は実 DOM の CSS アニメーションなので API に依存しない）。`prefers-reduced-motion: reduce` のときはどの演出もしない。`/log` 以下のドキュメント間遷移はログレイアウトの `@view-transition` で有効にする。これも `prefers-reduced-motion: no-preference` のときだけで、一覧と記事の間以外の移動はガードでスキップする。`::view-transition` の CSS はルートレイアウトにまとめる。View Transition 中はブラウザがクリックのヒットテストを HTML に丸めるため、ルートレイアウトが View Transition をスキップして終了を待ち、本来の要素へクリックを再生して遷移を引き継ぐ（ホームの退場は View Transition を使わず、複製を `pointer-events: none` にしているので、退場中のクリックはそのまま新ページに届く）。
- `/pogo` の物理エンジンは Rust で書き、ビルド済みの `src/lib/pogo/physics/pogo.wasm` をコミットする。CI とデプロイに Rust は要らない。`src/lib/pogo/physics/rust/src/lib.rs` を変えたら `pnpm pogo:wasm` で作り直す。作り直していなければテストが失敗する。
- `/llms.txt`、`Accept: text/markdown`、`Link` の `rel=alternate` は記事向けに残す。RSS は `/log/rss.xml`。サイトマップは `/sitemap.xml`。

## スキル

該当する作業では `.agents/skills/` のスキルを先に読む。

| スキル | 使う場面 |
| --- | --- |
| `svelte-core-bestpractices` | Svelte のコンポーネント・モジュールの作成・編集・解析 |
| `svelte-code-writer` | `.svelte` / `.svelte.ts` の作成・編集・解析 |
| `vite-plus` | Vite+ の設定・コマンド・チェック・テスト・CI |
| `varlock` | 環境変数・シークレット・`.env.schema` |
| `cloudflare` | Cloudflare 製品の選定・構成 |
| `workers-best-practices` | Workers の実装・レビュー・設定 |
| `wrangler` | Wrangler の利用・設定 |
| `cloudflare-one` | Cloudflare Access / Zero Trust の設定 |
| `mcp-builder` | MCP サーバーとツールの実装 |
| `vitest` | テストの作成・モック・カバレッジ |
| `yomiyasu` | 日本語ドキュメントの推敲 |
| `pr` | PR の作成・説明文・as-is/to-be 画像の添付・Stacked PRs・マージ |

日本語の README や AGENTS.md、CLAUDE.md などを書く・直すときは、`yomiyasu` スキルに従って推敲する。

## 規約

- コミットは Conventional Commits。本文は日本語。
- Issue と PR のタイトル・本文（見出しを含む）、レビューコメント、返信は日本語で書く。PR 本文は `.github/pull_request_template.md` の構成を使う。コード・識別子・コマンドは原文のまま。
- テストの `describe`・`it`・`test` の説明文とアサーションのメッセージは日本語で書く。コード・識別子・コマンドは原文のまま。
- pullfrog およびこのリポジトリで動く AI レビュー・エージェントは、レビュー本文、インラインコメント、PR・Issue へのコメントをすべて日本語で書く。
- Issue は新しく作らない。作業は PR として直接出す。
- 作業は原則ブランチを切り、PR を出す。PR は `pr` スキルに従う。
- PR のスクリーンショットは `gh --attach` だけを使う。非公式の uploads.github.com の API とブラウザのセッショントークンは使わない。
- PR はマージコミットでマージする（squash・rebase は使わない）。Stack は `gh stack merge --yes --merge`、単体は `gh pr merge --merge`。
- `main` への push で Verify が通ったあとに本番へ自動デプロイされる。手動の `workflow_dispatch` も引き続き使え、`gh workflow run ci.yml --ref main -f production_deploy=deploy` で実行できる。
- push 前に、Vite+ の pre-push hook が `pnpm check:ci`（check、ブラウザのテスト、build、ビルド済み Worker への HTTP テスト）を走らせる。変更がルートの `README.md`・`AGENTS.md`・`CLAUDE.md` と `docs/**`・`.agents/**` だけのときは hook がスキップする。飛ばす場合は `git push --no-verify` を使う。GitHub Actions の Verify をこの処理に揃える作業は #114。
- 破壊的な操作（削除・履歴改変・force push）は先に確認を取る。
- 判断に迷ったら [CODING_STANDARDS.md](CODING_STANDARDS.md) と本ファイルの決定事項を確認し、決定がなければ相談する。

## 権利と MVP の範囲

フォントは M PLUS 1p (OFL)。2027 年の年賀状カードだけは Fraunces (OFL) の使用文字だけを使う。アイコンを使う場合は MIT または ISC のものに限る。

ログには下書き・非公開状態、投稿用 Web 管理画面、閲覧者アカウント・フォロー・コメント、全文検索、画像アップロード、タグを含めない。RSS は `/log/rss.xml`、サイトマップは `/sitemap.xml` で公開する。
