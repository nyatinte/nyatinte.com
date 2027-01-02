# 開発と運用

Node.js と pnpm はリポジトリの指定バージョンを使います。

## 開発の始め方

```sh
pnpm install
pnpm dev
```

`pnpm install` は SvelteKit の同期と Vite+ の Git hook の設定も行い、pre-commit hook は format と lint を検査します。pre-push hook は `pnpm check:ci` を実行します。これは check、ブラウザのテスト、build、ビルド済み Worker への HTTP テストを行います。変更がルートの `README.md`・`AGENTS.md`・`CLAUDE.md` と `docs/**`・`.agents/**` だけなら、hook は `pnpm check:ci` をスキップします。GitHub Actions の Verify をこの処理にそろえることは Issue #114 です。修正は `pnpm run fix` で行えます。一時的に pre-push を飛ばす方法は `git push --no-verify` です。hook 自体を無効にする場合は `pnpm exec vp hooks disable` を実行してください。

## コマンド

| コマンド                | 内容                                                                                                      |
| ----------------------- | --------------------------------------------------------------------------------------------------------- |
| `pnpm check`            | 型生成、format・lint・型チェック                                                                          |
| `pnpm vitals`           | Svelte の静的コード健全性を確認                                                                           |
| `pnpm check:ci`         | check、ブラウザ、build、HTTP テストを実行（pre-push hook が実行）                                         |
| `pnpm test:browser`     | 手元の Chrome で、演出中のクリックをルートレイアウトごとテスト（Vitest Browser Mode）                     |
| `pnpm test:http`        | ビルド済み Worker を起動して HTTP テストを実行（デフォルト `:8788`）                                      |
| `pnpm run fix`          | vp lint による修正                                                                                        |
| `pnpm run lint`         | vp lint と Stylelint を実行                                                                               |
| `pnpm run fmt`          | vp fmt と @rsvelte/fmt で整形                                                                             |
| `pnpm run fmt:check`    | 整形済みかを確認                                                                                          |
| `pnpm build`            | SvelteKit Worker のビルド                                                                                 |
| `pnpm pogo:wasm`        | `/pogo` の物理エンジンの wasm を作り直す（pnpm が Rust 1.101.0 と `wasm32-unknown-unknown` を入れて使う） |
| `pnpm fonts:subset`     | 同梱する M PLUS 1p をサイト内の使用文字だけにサブセット化する                                             |
| `pnpm favorites:images` | 好きなものの WebP 画像から 480w / 640w / 800w / 960w / 1080w のバリアントを作る                           |
| `pnpm dev:worker`       | ビルド済み Worker をローカルの `:8787` で起動                                                             |
| `pnpm preview`          | ビルド済み Worker を `:4173` で確認                                                                       |
| `pnpm test`             | Vitest の単体・HTTP テスト                                                                                |

その他のスクリプトとバージョンは `package.json` を参照してください。

## HTTP テスト

HTTP テストには起動中の Worker が必要です。別々のターミナルで実行します。

```sh
pnpm build
pnpm dev:worker
```

```sh
pnpm test
```

HTTP テストの接続先は `VITE_HELLO_WORLD_URL` で変更できます。

## ログ

`/log` は記事の一覧、`/log/<slug>` は記事です。どちらもログイン不要で閲覧できます。記事は `src/content/log/<slug>/index.md` に置き、公開ページはビルド時にそのファイルを読みます。一覧は日付の新しい順です。同じ日付の記事はスラッグの昇順です。

frontmatter の `title`、`description`、`date` は必須です。`updated` と `image` は任意です。日付は `YYYY-MM-DD` です。`image` は同じディレクトリ内の画像への相対パス（例: `./og.jpg`）、`/` で始まるサイト内のパス、または http か https の URL です。frontmatter が不正な記事や、指定した相対パスに画像がない記事があると、ビルドは失敗します。新しい記事は、既存の記事の `index.md` を参考に作ります。ディレクトリ名がスラッグになり、使える文字は小文字の英数字とハイフンです。

`/done` と `/done/` 以下は `/log` へ 301 で転送します。

## 好きなものの追加

1. 写真を `static/images/favorites/<slug>.webp` に置きます（正方形か横長。自作・本人提供に限る）。
2. `pnpm favorites:images` で 480w〜1080w のバリアントを作ります。
3. `src/lib/favorites/favorites.ts` の `favorites` に 1 つ足します。必須は `slug`・`title`・`date` と `image`（`src`・`width`・`height`・`alt`）だけです。詳細の本文は `lines`・`gallery`・`sections`・`links`・`record`・`sticker` で足します。
4. 一覧の傾き・ピンの色・写真の大きさは自動で決まります。並び順・角度・色のフィールドは書きません。横長かどうかは `image` の `width` と `height` から決まります。
5. 新しい漢字・かなを `title` や `alt` に使ったら `pnpm fonts:subset` を実行します。`pnpm test` で画像・バリアント・フォントを確認できます。
6. 外部画像は使わず、使う場合は先に `docs/favorites-image-credits.md` へ出典とクレジットを記録します。一覧はクレジット欄を持たないため、原則は自作画像です。

## MCP

`/mcp` は Cloudflare Access のサービス トークンで保護し、Worker でも Access JWT の署名・Issuer・Audience を検証します。MCP クライアントには `CF-Access-Client-Id` と `CF-Access-Client-Secret` を設定してください。サーバーにツールはまだありません。ブログ用のツールはあとから追加できます。

GitHub トークンは実績の PR 作成にだけ使っていました。使う箇所がなくなったため、`.env.schema` とデプロイ設定から外しています。Actions の Secret `ACHIEVEMENT_GITHUB_TOKEN` と、Cloudflare に同名で残っているシークレットは、削除できます。

## デプロイ

GitHub Actions の `CI` は PR と `main` への push で検証します。CI では svelte-vitals の結果を表示するだけで、Verify はこの結果で失敗しません。inline annotation は GitHub の 1 ステップあたりの上限を超えると欠けることがあるため、完全な結果は Job Summary を正とします。本番デプロイは `main` への push で Verify が通ったあとに自動で行います。`main` から `workflow_dispatch` で手動実行し、`production_deploy` に `deploy` を選ぶ方法も引き続き使えます。検証のあと、デプロイと HTTP smoke test を行います。ローカルからは `pnpm run deploy` でも実行可能です。

PR を開くと、コメントに Cloudflare Worker Preview の URL が表示されます。本番の `workers.dev` は引き続きオフです。Preview は無料枠で最大 100 件（100/100）まで利用でき、上限に達すると古い Preview から削除されます。

本番環境の必須変数は `.env.schema` を参照してください。Actions には `ACCESS_TEAM_DOMAIN` と `ACCESS_AUDIENCE` の Variables、`CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID` の Secrets が必要です。Access の設定と認証情報は別途用意します。

`pnpm run deploy` はビルド後、Varlock Wrangler の `versions upload --keep-vars=true` で既存の vars と secrets を保ってアップロードし、返された Version ID を指定してデプロイします。ルートなどのトリガー設定を変える場合は別途適用が必要です。`wrangler.jsonc` は Worker 設定と型生成の正本です。

## OGP と配信

トップページ、ログの一覧、記事は、frontmatter の `image` がなければ `src/routes/og.png` を共通画像に使います。`image` がある記事はそのパスか URL を OGP 画像にします。タイトルなどのメタデータは公開ページから生成します。記事ごとの画像を画像生成 AI で作る方針は [docs/adr/0001-ogp-image-generation.md](./adr/0001-ogp-image-generation.md) にあります。費用がかかるため、今は実装していません。

`/llms.txt` は、トップ、ログ、RSS、サイトマップ、各記事へのリンクを返します。HTML を返すページは `Link` ヘッダーに `rel=alternate` と `type=text/markdown` を付け、`Accept: text/markdown` では Markdown を返します。記事ページの「Markdown をコピー」は、frontmatter を含む元のファイルをコピーします。RSS は `/log/rss.xml`、サイトマップは `/sitemap.xml` です。

ホームへ移動するときは、利用者が `prefers-reduced-motion: reduce` を選んでいなければ、ホームを `in:` の CSS アニメーションで入場させます。ホームからほかのページへ移動するときは、View Transition で旧ホームのレイヤーを退場させ、遷移自体は待たせません。ログの一覧と記事の間、`/favorites` と `/works` の一覧と詳細の間を移動するとき（どちらの向きも）は、ブラウザが View Transition API に対応し、`prefers-reduced-motion: reduce` でなければ、view transition を使います。

スライドの動画は、表示中のスライドのものだけを自動再生します。`prefers-reduced-motion: reduce` のときは自動再生せず、ブラウザ標準の操作パネルを出して、見たい人が自分で再生できるようにします。
