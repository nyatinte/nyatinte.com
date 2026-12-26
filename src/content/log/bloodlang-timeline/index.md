---
title: Blood を時系列で追う
description: Anomaly の Kit Langton が作っている新言語 Blood を、2026-11-08 の構想ポストから 2026-12-25 まで時系列で追う
date: 2026-12-25
image: ./og.jpg
---

余談だが、私は血が苦手なので、Blood に関するポストを調べるときは少しビクビクしている。プロモーションビデオにゴア表現が多めなのもちょっと勘弁してほしい。

[OpenCode](https://opencode.ai) の開発元である [Anomaly](https://github.com/anomalyco) が開発・公開した新プログラミング言語 Blood（bloodlang）について、<LogDate date="2026-11-08" /> の構想発表から <LogDate date="2026-12-25" /> までの動きと現在地をまとめる。タイムラインは自分の記憶を手がかりに GrokBot に調べさせた。

- 構想発表から公開まで: <LogDate date="2026-11-08" /> に構想が発表され、<LogDate date="2026-12-23" /> に early pre-alpha として公開された。
- 性能とベンチマーク議論: 公式は ripgrep 14 比 2.37× などの数字を掲げる（ホンマか？）一方、第三者の検証では負ける項目も指摘されている。
- 自社製品への全面採用: 今後の製品をすべて Blood で書くと宣言しており、Crypt など Anomaly 製品の移行が進んでいる。
- ステージ: 公式に early pre-alpha と位置づけられている。

## Blood とは

Blood（bloodlang）は、Anomaly（[anomalyco](https://github.com/anomalyco)、[OpenCode](https://opencode.ai) の開発元）の Kit Langton（[@kitlangton](https://x.com/kitlangton)）が作っているプログラミング言語だ。Anomaly 製品の Blood への移行には dax（[@thdxr](https://x.com/thdxr)）も関わっている。

- 公式サイト: [blood-lang.org](https://blood-lang.org)
- リポジトリ: [anomalyco/blood](https://github.com/anomalyco/blood)
- 公式 X: [@blood_lang](https://x.com/blood_lang)

構想発表のポストでは、Rust を上回る速度、強力な型システム、エフェクトシステム、メタプログラミングなどの機能が掲げられている。

## 構想発表から公開までの時系列

:::::timeline

::::timeline-item{date="2026-11-08"}
### Blood の構想を初発表

Kit Langton が新言語 Blood の構想を初めて発表した。

:::x-post{href="https://x.com/kitlangton/status/2119137520529375499"}
I’m making a programming language called blood.

Faster than rust, a powerful type system, all the power of effect systems, metaprogramming, zero-cost worktrees, semantic merging, sqlite-stored content-addressable code.

Psychosis? Hopefully not.

https://blood-lang.org
:::
::::

::::timeline-item{date="2026-12-11"}
### first blood

Kit Langton が Blood 本体の翌週オープンソース化を予告しつつ先行バイナリの配布を始め、dax が ripgrep の高速な代替として bgrep を紹介した。

:::x-post{href="https://x.com/kitlangton/status/2131180545455558757"}
blood itself will be open sourced next week, probably monday.

we'll be releasing some binaries until then.

benchmark details on the site. obviously there are some differences with real grep/ripgrep. and probably bugs? let me know.

i'm so god damn excited.
:::

:::x-post{href="https://x.com/thdxr/status/2131181559235682380"}
bgrep - faster drop in replacement for ripgrep written in blood
:::
::::

::::timeline-item{date="2026-12-12"}
### Blood 製 CLI 4 本

Kit Langton が既存の Rust 製ツールより高速かつ省メモリだと謳う 4 本の CLI を公開した。いずれも Blood で書かれ、名前は Blood の頭文字 b から始まる。

- **bdu**: du の代替（ディスク使用量の表示）
- **bfd**: fd の代替（ファイル検索）
- **bawk**: awk の代替（テキスト処理）
- **bjq**: jq の代替（JSON 処理）

:::x-post{href="https://x.com/kitlangton/status/2131451823701872902"}
four new blood drops today.

faster, smaller, more memory efficient than their best rust blood rivals.

bdu - 1.12x vs dua (12.6x less RAM than dust)
bfd - 1.88x vs fd (3.58x less RAM)
bawk - 3.04x vs best rival
bjq - 7.28x vs jaq (14.96x on NDJSON)
:::
::::

::::timeline-item{date="2026-12-12"}
### psychoscript に純 Blood ランタイムを追加

ファイルシステムやネットワークへのアクセスを持たない JavaScript ランタイム [psychoscript](https://github.com/anomalyco/psychoscript) に、純 Blood 製のランタイムを追加する [PR #386](https://github.com/anomalyco/psychoscript/pull/386) が作成され、12-17 にマージされた。
::::

::::timeline-item{date="2026-12-12"}
### anomalyco/blood リポジトリ作成

Kit Langton が [anomalyco/blood](https://github.com/anomalyco/blood) リポジトリを作成し、近いうちにコードを置くと予告した。

:::x-post{href="https://x.com/kitlangton/status/2131670448106872888"}
there will be blood (in this repo soon)

https://github.com/anomalyco/blood
:::
::::

::::timeline-item{date="2026-12-13" dateSuffix="〜16"}
### 他にもいくつかのアプリが Blood で書かれる

thermite / casket / thorn / bpack / tree-sitter-blood は最初から Blood で作られている。

- **thermite**: エージェント向けの Infrastructure as Code
- **casket**: Linux と macOS 向けのネイティブビルド分離ツール
- **thorn**: JavaScript のレシピで書けるパッケージマネージャ兼ビルドシステム
- **bpack**: Docker なしで Dockerfile から Linux の OCI イメージをビルドするツール
- **tree-sitter-blood**: Blood の Tree-sitter 文法

blood hex は Anomaly の音声入力アプリ [hex](https://github.com/anomalyco/hex) を Blood で作り直したもので、<LogDate date="2026-12-24" /> には Rust 版との比較が公開されている。blood rune はクロスプラットフォーム UI ライブラリ [Rune](https://github.com/anomalyco/rune) の Blood 版にあたる。

:::x-post{href="https://x.com/kitlangton/status/2132036234663109088"}
blood hex
:::

:::x-post{href="https://x.com/kitlangton/status/2132731851055976615"}
I think you're going to like blood rune :)
:::
::::

::::timeline-item{date="2026-12-17"}
### dax が「使っていないものは公開しない」方針と Rune の Blood 対応に言及

dax は、自分たちで本格的に使っていないものは公開したくないと述べ、コンパイラの公開が遅れている理由に挙げた。あわせて、自社製クロスプラットフォーム UI ライブラリ Rune の Blood 対応にも触れている。

:::x-post{href="https://x.com/thdxr/status/2133232709740998788"}
sorry we are slow on the blood compiler. making a language used to take years so i think a few months is fair to ask for

we don’t like releasing anything we’re not seriously depending on ourselves

the team only has had access since last week so give us a bit, we are close
:::

:::x-post{href="https://x.com/thdxr/status/2133553786144657677"}
no time to write a self congratulatory blog post but

this is using Rune which is our cross platform ui library in rust (and now blood also)

and the majority of it was done in a month by a 23 year old australian
:::
::::

::::timeline-item{date="2026-12-20"}
### opencode server の Blood 書き換えで RAM 10MB と報告

dax が、Blood で書き換えた opencode server は最適化前でもデスクトップクライアント接続時の RAM 使用量が 10MB だと報告した。

:::x-post{href="https://x.com/thdxr/status/2134550365203030028"}
the team rewrote opencode server in blood and before any optimization it uses 10mb ram

that's the full server serving a desktop client in use

🙃
:::
::::

::::timeline-item{date="2026-12-20"}
### メールクライアント Crypt が Blood への完全置き換えでマージ

[Crypt](https://github.com/anomalyco/crypt) を Rust/Rune から Blood へ完全置き換えする [crypt PR #60](https://github.com/anomalyco/crypt/pull/60) がマージされた。
::::

::::timeline-item{date="2026-12-23"}
### v0.0.19 公開・正式アナウンス

Kit Langton は Rust 版コンパイラの行き詰まりからセルフホストへ移行した経緯と、まだごく初期の不完全な段階であることを振り返り、dax は今後作る自社製品をすべて Blood で書くと宣言した。

:::x-post{href="https://x.com/kitlangton/status/2135472602982600947"}
this project has consumed me for the past two months.

it is a strange thing, working on a project of this size with the robots.

while I was at first exuberant, the initial rust version of the compiler ground to a halt (as though it had oxidized, if you will) after a couple of weeks. the ci / compilation / testing feedback loop condensed into a nigh-impenetrable soup.

it became clear that the best way to prove blood out was to self-host the compiler and see if that would speed things up. thankfully, after some uncertainty, the flywheel began spinning.

it feels, at times, impossible, like a glitch in the system. like, to be somewhat hyperbolic, a personal software singularity. my team at @anomalyco seems to feel the same way. we are all thoroughly addicted to blood.

that said, it is challenging to decouple the effects of a new language from the general increase in model capabilities, or to be 100% confident about anything these days, when one is no longer directly operating these tools, when one has been wholly disintermediated by a swarm of 55 million deepseeks.

I am somewhat (possibly an understatement) sleep deprived, so I won't be able to coherently lay out all of my thoughts on blood at this moment. I hope to explain things better after a few good nights' rest.

but it is clear to me that new languages must exist for this new way of working. the solution space has been dramatically expanded.

what a language, compiler, and ecosystem can now be is very different: how fast a compiler can change, how ambitious it can be, how much can be built around it.

blood is very, very early. it is uneven. it is incomplete. there is ample opportunity to find embarrassing implementations and designs and blackmail me with them. and please do! share them with me! my job now is to endlessly refine and reshape this thing for as long as programming languages remain relevant.

it brings me unspeakable joy to finally be able to say:

𝚋𝚕𝚘𝚘𝚍 𝚒𝚜 𝚘𝚗 𝚢𝚘𝚞𝚛 𝚑𝚊𝚗𝚍𝚜.

merry christmas

🩸
:::

:::x-post{href="https://x.com/thdxr/status/2135473786283495887"}
this isn't an experimental project we're throwing out there

everything we are building, CLIs, services, video games, media production tools, cross platform UI apps will now be written in blood

it's the tool we needed to meet our growing ambition
:::

- [v0.0.19 リリース](https://github.com/anomalyco/blood/releases/tag/v0.0.19)
::::

::::timeline-item{date="2026-12-24"}
### v0.0.20〜v0.0.22 の連続リリースとベンチマーク議論

- [v0.0.20 リリース](https://github.com/anomalyco/blood/releases/tag/v0.0.20)
- [v0.0.21 リリース](https://github.com/anomalyco/blood/releases/tag/v0.0.21)
- [v0.0.22 リリース](https://github.com/anomalyco/blood/releases/tag/v0.0.22)

Kit Langton は Blood 版 Hex と Rust 版 Hex 3.9.1 の比較を公開し、アプリのバンドルサイズが約 5.3 分の 1、CLI での文字起こしが約 3.4〜4.0 倍速く、起動時のピーク RAM が約 8.5 分の 1 になったとしている。

:::x-post{href="https://x.com/kitlangton/status/2135955888490074367"}
excited for Blood Hex
:::

同日、公式ベンチマークに対して「最適化した Rust と同等では」という議論が広がった。反論側のポストは下の「ベンチマーク」の節にまとめた。

とはいえ、最適化した Rust と同等レベルの性能を prealpha の段階で出せるのはすごいよね。
::::

::::timeline-item{date="2026-12-25"}
### v0.0.23 リリース

[v0.0.23 リリース](https://github.com/anomalyco/blood/releases/tag/v0.0.23)。CLI の装飾出力や `blood rewrite --pass`、コンパイラ・標準ライブラリ・エディタ拡張の修正と改善が含まれる。
::::

:::::

## 本当に Rust より速いのか

### 公式が掲げる数字とベンチマーク上の留保

[blood-lang.org](https://blood-lang.org) には次のような比較が載っている。下は grep の項目で、jq、simdjson、zlib などとの比較も同じページのタブで見られる。

![blood-lang.org のベンチマーク。50 MB のログの正規表現検索で ripgrep 14 より 2.37 倍速いなどの結果が並ぶ](./blood-benchmarks.webp)

一方、[blood-benchmarks](https://github.com/anomalyco/blood-benchmarks) には留保も記されている。blood 0.0.17 を使った共有 8-vCPU クラウド VM での exploratory 計測では、887 行中 564 行が NOISY、6 スイート中 qualified は 1 つであり、41 行中 10 行では Blood が負けている（honest gaps）。

### 「最適化した Rust と同等では」という指摘

公開後、こうしたベンチマークに対しては「最適化した Rust と比較すべきだ」という指摘や、限界まで最適化した Rust との差は小さいのではないかという反応が相次いだ。

:::x-post{href="https://x.com/Palanikannan_M/status/2135685197559640567"}
with all the blood lang benchmarks, we smelled the bullshit

you’re just bad at rust if you think a blood rewrite is going to make things faster

most of it can be achieved by just writing better rust and compiler settingsmaxxing

burnt too many tokens, now back to real work
:::

:::x-post{href="https://x.com/itsnoahd/status/2135779969423057182"}
Look i love you all but the sheer amount of chart crimes i’m seeing these days comparing blood to rust is absurd.

Y’all need to do things correctly and compare optimized rust to optimized blood.

Im not a hater, just insane to me folks arent doing it right.
:::

:::x-post{href="https://x.com/AM09_21/status/2135750768884154738"}
@sator_imaging 今詳しく追証中ですが、極僅かにRustに勝る、といった感じかも
AIモデルがRustに詳しくなりすぎて、限界最適化Rustと限界最適化Bloodの差がかなり縮まってる
:::

### 負けている項目の精査と第三者による追試

あわせて、公式ベンチマーク表の中で負けている項目の確認や、第三者による独立計測・再実装の検証も行われている。

:::x-post{href="https://x.com/frog_tadano/status/2135503968159895791"}
OpenCodeのanomalycoが出した新言語「Blood」、型チェックがCargoの94倍速い同じ表のいちばん下に、1行書き換えたdevビルドが0.08倍（12.8倍遅い）という数字もそのまま置いてあった。
:::

同表（104.5 万行・50 パッケージ連鎖）では、このほか単体テストが 0.63 倍、初回 release ビルドが 0.67 倍と Rust を下回る項目も並んでいる。

:::x-post{href="https://x.com/BugNaR0k/status/2135728979231322206"}
First independent run on BLOOD 0.0.19 (SHA-256 parity, shared container):

- 15 MiB NDJSON: Blood wins (22.86 ms, 1.13x over simdjson)
- 50 MiB logs: ripgrep wins (24.22 ms vs 52.05 ms)
- WASM: 23.3% smaller gzipped than Rust
:::

独立計測でも、条件によって勝敗が分かれる結果になっている。

[Sulat の記事](https://news.sulat.com/2026/12/23/blood-compiler/) では Blood の設計を Rust へ書き戻すと Rust でも同等以上の結果になったとしている（"Most of the gain came from the redesign"）。

個人的には、Blood と Rust の言語としての違いはありつつも、特に最近は 5.6 などのモデルの進化もあり、モデルパワーによる部分も大きいのではないかと思っている。

## Anomaly 製品の Blood 置き換え状況

dax が今後作るソフトウェアをすべて Blood で書くと宣言しているとおり、既存の Anomaly 製品でも Blood への移行が進んでいる。現在の状況は以下のとおりで、今後もさらに置き換えが進む。

| 製品                                                      | 内容                                 | 置き換え状況                                                                           |
| --------------------------------------------------------- | ------------------------------------ | -------------------------------------------------------------------------------------- |
| [Crypt](https://github.com/anomalyco/crypt)               | メールクライアント                   | Rust/Rune から Blood へ完全置き換え済み                                                |
| [psychoscript](https://github.com/anomalyco/psychoscript) | 制限付き JavaScript ランタイム       | Blood ランタイムを追加済み（Rust と並行）                                              |
| [baku](https://github.com/anomalyco/baku)                 | ヘッドレス Blender                   | Blood ネイティブ実行バックエンドの PR が進行中                                         |
| [hex](https://github.com/anomalyco/hex)                   | 音声入力                             | 一部のスクリプトで利用中。Blood 版と Rust 版の比較を公開                               |
| [opencode](https://github.com/anomalyco/opencode)         | コーディングエージェント             | サーバーを Blood で書き換え済みと報告。Blood 製ビルドシステム thorn の導入 PR が進行中 |
| [rune](https://github.com/anomalyco/rune)                 | クロスプラットフォーム UI ライブラリ | Blood 版をメインにし、Rust 版へ自動バックポートする方針                                |

hex は自分も使っているので、置き換えが進んでいるのは楽しみだ。

## agent 時代の新言語はどうなるのか

Kit Langton は <LogDate date="2026-12-23" /> の公開ポストで、AI モデルを使った開発に触れながら、この新しい働き方には新しい言語が必要だという考えを示している。

[Vercel の zero](https://zerolang.ai) などが「agent 向けの言語！」と謳われて出たのも記憶に新しいが、結局微妙なイメージだ。Blood はどうなるのだろうか？agent の性能なども状況が変わってきている。

## 参考資料

- [blood-lang.org](https://blood-lang.org)
- [anomalyco/blood](https://github.com/anomalyco/blood)
- [blood-benchmarks](https://github.com/anomalyco/blood-benchmarks)
- [anomalyco/psychoscript](https://github.com/anomalyco/psychoscript)
- [anomalyco/baku](https://github.com/anomalyco/baku)
- [anomalyco/crypt](https://github.com/anomalyco/crypt)
- [anomalyco/hex](https://github.com/anomalyco/hex)
- [anomalyco/rune](https://github.com/anomalyco/rune)
- [anomalyco/opencode](https://github.com/anomalyco/opencode)
- [Vercel の zero](https://zerolang.ai)
- [Kit Langton の公開ポスト](https://x.com/kitlangton/status/2135472602982600947)
- [dax の全面移行宣言](https://x.com/thdxr/status/2135473786283495887)
- [Sulat: Blood compiler](https://news.sulat.com/2026/12/23/blood-compiler/)
