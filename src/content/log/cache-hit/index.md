---
title: キャッシュヒットの構成要素
description: DeepSeek の 99% cache hit をきっかけに、LLM のプロンプトキャッシュでヒット率が決まる要因を図で整理
date: 2027-01-02
---

「DeepSeek の 99% cache hit ってどういうことやねん」と思って調べた。

キャッシュヒットは、**先頭（プレフィックス）が同じ入力について、前回の prefill で作った KV を使い回す**こと。ヒット率は、入力トークンのうちキャッシュから再利用された割合。KV キャッシュ自体の仕組みはここでは省く。

なお、DeepSeek のダッシュボードの「99%」がどの期間・どの式で集計された数字なのかは未確認。

## エージェントだと 99% に近づく

コーディングエージェントは、毎ターン会話の履歴を全部送り、末尾にモデルの出力やツールの結果を少し足すだけ。先頭が前回と同じなら、前回までの分はまるごと再利用できる。

前回までが 100,000 トークンで、今回の追加が 1,000 トークンなら `100,000 ÷ 101,000 ≒ 99.0%`。追加分が同じくらいのまま文脈が長くなるほど、ヒット率は 100% に近づく。この数字は説明用の仮定。

:::figure{eyebrow=TURNS title="エージェントの各ターンの入力" note="前回までの入力が長いほど、新しく足す分の割合が小さくなる。"}
<div class="ch-turns" role="img" aria-label="ターンが進むほど入力が長くなり、再利用できる部分の割合が増える図。10 ターン目は 90%、50 ターン目は 101,000 トークン中 100,000 トークンを再利用して 99.0%">
  <div class="ch-turn"><span>1 ターン目</span><div class="ch-bar"><i class="ch-new" style="--w: 0.1"></i></div><b>—</b></div>
  <div class="ch-turn"><span>10 ターン目</span><div class="ch-bar"><i class="ch-hit" style="--w: 0.89"></i><i class="ch-new" style="--w: 0.1"></i></div><b>90%</b></div>
  <div class="ch-turn"><span>50 ターン目</span><div class="ch-bar"><i class="ch-hit" style="--w: 0.99"></i><i class="ch-new" style="--w: 0.01"></i></div><b>99.0%</b></div>
  <p class="ch-legend"><span><i class="ch-hit"></i>再利用（キャッシュヒット）</span><span><i class="ch-new"></i>新しく計算（ミス）</span></p>
  <p class="ch-calc">50 ターン目：100,000 ÷ 101,000 ≒ 99.0%</p>
</div>
:::

## ヒット率を決める 3 つ

効いている順に並べると、次の 3 つ。

1. **プロンプトの形**：先頭を変えずに、末尾に足していくか
2. **キャッシュが残る期間**：次のリクエストまでキャッシュが残っているか
3. **届く先**：同じキャッシュを持っているサーバーに届くか

### 1. プロンプトの形

一致は入力の先頭から見る。途中で 1 トークンでも変わると、それより後ろは内容が同じでも再利用できない。

:::figure{eyebrow=PREFIX title="先頭から比べて、最初に違ったところで止まる" note="変わった位置より後ろは、前回と同じ内容でもミスになる。"}
<div class="ch-prefix">
  <div class="ch-case">
    <p class="ch-case-title">末尾に足すだけ</p>
    <div class="ch-row"><span>前回</span><div class="ch-seq"><i class="ch-hit">指示</i><i class="ch-hit">ツール</i><i class="ch-hit">履歴</i><i class="ch-empty"></i></div></div>
    <div class="ch-row"><span>今回</span><div class="ch-seq"><i class="ch-hit">指示</i><i class="ch-hit">ツール</i><i class="ch-hit">履歴</i><i class="ch-new">追加</i></div></div>
    <p class="ch-result ch-ok">前回までの分は全部ヒット</p>
  </div>
  <div class="ch-case">
    <p class="ch-case-title">先頭のほうを変える</p>
    <div class="ch-row"><span>前回</span><div class="ch-seq"><i class="ch-hit">指示</i><i class="ch-hit">ツール</i><i class="ch-hit">履歴</i><i class="ch-empty"></i></div></div>
    <div class="ch-row"><span>今回</span><div class="ch-seq"><i class="ch-hit">指示</i><i class="ch-bad">日時</i><i class="ch-miss">履歴</i><i class="ch-new">追加</i></div></div>
    <p class="ch-result ch-ng">日時より後ろは全部ミス</p>
  </div>
</div>
:::

システムプロンプトの前のほうに現在日時を入れる、ツール定義を変える、過去の履歴を編集したり要約したりすると、変えた位置から後ろがミスになる。

### 2. キャッシュが残る期間

先頭が同じでも、次のリクエストまでにキャッシュが消えていたらミスになる。

GPU メモリは容量が小さく、いっぱいになると古いキャッシュから消される。Anthropic のデフォルトの保持期間は 5 分。

DeepSeek は MLA で KV を小さくしていて（DeepSeek-V2 の論文では、前のモデルより KV キャッシュを 93.3% 減らせたと報告している）、そのぶん SSD に置ける。使われなくなったキャッシュが消えるのは、通常は数時間〜数日後。だから間が空いても当たりやすい。

:::figure{eyebrow=RETENTION title="次のリクエストまでキャッシュが残るか" note="横軸は対数。10 分後に再開すると、5 分で消えるキャッシュはもう残っていない。"}
<div class="lanes ch-lanes" role="img" aria-label="対数の時間軸で、Anthropic のデフォルトは 5 分、OpenAI（GPT-5.6 以降）は最低 30 分、DeepSeek は数時間から数日キャッシュが残る。10 分後の線を越えるのは OpenAI と DeepSeek">
  <div><span>Anthropic<br>（デフォルト）</span><div class="track"><i class="span soft" style="--x: 0; --w: 0.175"></i><i class="ch-gap" style="--x: 0.25"></i></div><b>5 分</b></div>
  <div><span>OpenAI<br>（GPT-5.6 以降）</span><div class="track"><i class="span" style="--x: 0; --w: 0.369"></i><i class="ch-gap" style="--x: 0.25"></i></div><b>最低 30 分</b></div>
  <div><span>DeepSeek<br>（SSD）</span><div class="track"><i class="span mark" style="--x: 0.563; --w: 0.345"></i><i class="ch-gap" style="--x: 0.25"></i></div><b>数時間〜数日</b></div>
  <div class="axis" aria-hidden="true"><span></span><div class="track"><span style="--x: 0">1 分</span><span style="--x: 0.25">10 分</span><span style="--x: 0.789">1 日</span><span style="--x: 1">1 週間</span></div><span></span></div>
</div>
:::

### 3. 届く先

キャッシュはサーバー側にある。同じキャッシュを持っているサーバーにリクエストが届かないと、先頭が同じでも再利用できない。OpenAI のドキュメントによると、キャッシュは個別のマシンにあり、リクエストが多いと別のマシンに振られることがある。

<style>
  .ch-turns,
  .ch-prefix,
  .ch-lanes {
    --ch-hit: var(--home-foreground);
    --ch-new: color-mix(in oklch, var(--home-foreground) 14%, transparent);
    --ch-bad: var(--home-accent);
    --ch-rule: var(--home-nav-border);
    margin: 1.25rem 0 0.75rem;
    color: var(--home-foreground);
    font-size: 0.85rem;
    line-height: 1.5;
  }
  .ch-turns {
    display: grid;
    gap: 0.5rem;
  }
  .ch-turn {
    display: grid;
    grid-template-columns: 6em minmax(0, 1fr) 3.5em;
    align-items: center;
    gap: 0.75rem;
  }
  .ch-bar {
    display: flex;
    height: 1.1rem;
    overflow: hidden;
    border-radius: 0.3rem;
    background: var(--ch-new);
  }
  .ch-bar i {
    display: block;
    width: calc(var(--w) * 100%);
    height: 100%;
  }
  .ch-turn > span {
    white-space: nowrap;
  }
  .ch-turn b {
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  .ch-hit {
    background: var(--ch-hit);
  }
  .ch-new {
    background: var(--ch-new);
  }
  .ch-legend {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1.25rem;
    margin: 0.25rem 0 0;
    font-size: 0.78rem;
  }
  .ch-legend span {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
  }
  .ch-legend i {
    width: 0.8rem;
    height: 0.8rem;
    border-radius: 0.2rem;
  }
  .ch-calc {
    margin: 0.25rem 0 0;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
  }
  .ch-prefix {
    display: grid;
    gap: 1.25rem;
  }
  .ch-case {
    display: grid;
    gap: 0.4rem;
  }
  .ch-case-title {
    margin: 0;
    font-weight: 700;
  }
  .ch-row {
    display: grid;
    grid-template-columns: 2.5em minmax(0, 1fr);
    align-items: center;
    gap: 0.5rem;
  }
  .ch-seq {
    display: flex;
    gap: 0.3rem;
  }
  .ch-seq i {
    flex: 1 1 0;
    padding: 0.45rem 0.2rem;
    border-radius: 0.35rem;
    font-style: normal;
    text-align: center;
    white-space: nowrap;
  }
  .ch-seq .ch-hit {
    color: var(--home-background);
  }
  .ch-seq .ch-new {
    border: 1px dashed var(--home-foreground);
  }
  .ch-seq .ch-bad {
    background: var(--ch-bad);
    color: var(--home-background);
    font-weight: 700;
  }
  .ch-seq .ch-miss {
    border: 1px solid var(--ch-bad);
    color: var(--ch-bad);
  }
  .ch-result {
    margin: 0.1rem 0 0 3em;
    font-size: 0.8rem;
    font-weight: 700;
  }
  .ch-ng {
    color: var(--ch-bad);
  }
  .ch-lanes {
    display: grid;
    grid-template-columns: fit-content(9rem) minmax(0, 1fr) auto;
    margin-bottom: 0.75rem;
    padding: 0;
    list-style: none;
  }
  .ch-lanes > div {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
    align-items: center;
    column-gap: 0.75rem;
    padding-block: 0.55rem;
    border-top: 1px dotted var(--ch-rule);
  }
  .ch-lanes .track {
    position: relative;
    height: 1.25rem;
    margin-inline: 0.25rem;
  }
  .ch-lanes .track::before {
    content: "";
    position: absolute;
    inset: 50% 0 auto;
    height: 1px;
    background: color-mix(in oklch, var(--home-foreground) 12%, transparent);
  }
  .ch-lanes .track > i {
    position: absolute;
    top: 50%;
    left: calc(var(--x) * 100%);
    translate: 0 -50%;
  }
  .ch-lanes .span {
    width: calc(var(--w) * 100%);
    min-width: 2px;
    height: 0.45rem;
    border-radius: 1rem;
    background: var(--home-foreground);
  }
  .ch-lanes .span.soft {
    background: color-mix(in oklch, var(--home-foreground) 40%, transparent);
  }
  .ch-lanes .span.mark {
    background: var(--home-accent);
  }
  .ch-lanes .ch-gap {
    width: 0;
    height: 1.6rem;
    border-left: 1.5px dashed var(--home-accent);
  }
  .ch-lanes b {
    font-variant-numeric: tabular-nums;
    text-align: right;
    white-space: nowrap;
  }
  .ch-lanes > .axis {
    padding-block: 0.1rem 0.3rem;
    border: 0;
  }
  .ch-lanes .axis .track::before {
    content: none;
  }
  .ch-lanes .axis .track > span {
    position: absolute;
    top: 50%;
    left: calc(var(--x) * 100%);
    font-size: 0.72rem;
    opacity: 0.75;
    translate: -50% -50%;
    white-space: nowrap;
  }
  .ch-lanes .axis .track > :first-child {
    translate: 0 -50%;
  }
  .ch-lanes .axis .track > :last-child {
    translate: -100% -50%;
  }
  @media (width <= 540px) {
    .ch-lanes {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    .ch-lanes > div > :first-child {
      grid-area: 1 / 1;
    }
    .ch-lanes b {
      grid-area: 1 / 2;
    }
    .ch-lanes .track {
      grid-area: 2 / 1 / auto / -1;
      margin-top: 0.3rem;
    }
    .ch-lanes > .axis > :first-child,
    .ch-lanes > .axis > :last-child {
      display: none;
    }
    .ch-lanes > .axis .track {
      grid-area: 1 / 1 / auto / -1;
    }
  }
  .ch-seq .ch-empty {
    visibility: hidden;
  }
  @supports (zoom: calc(1px / 1px)) {
    @media (width <= 706px) {
      :global(.thought:has(.ch-turns)),
      :global(.thought:has(.ch-prefix)),
      :global(.thought:has(.ch-lanes)) {
        width: auto;
        padding: 1.2rem;
        zoom: 1;
      }
    }
  }
</style>

## 出典

- [KVキャッシュを完全に理解する](https://zenn.dev/sre_holdings/articles/f15290860986ad)
- [DeepSeek: Context Caching](https://api-docs.deepseek.com/guides/kv_cache)
- [DeepSeek: Context Caching on Disk](https://www.deepseek.com/en/news/context-caching/)
- [OpenAI: Prompt caching](https://platform.openai.com/docs/guides/prompt-caching)
