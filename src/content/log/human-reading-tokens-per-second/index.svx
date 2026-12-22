---
title: 人間が 1 秒に読めるトークンはどれくらいか
description: 人間の黙読はざっくり 5〜10 tokens/秒。LLM の tps との比べ方も整理
date: 2026-11-25
image: ./og.jpg
---

人間が普通に黙読できる速さは、ざっくり **1 秒に 5〜10 トークン**。LLM の出力速度（**tps** = tokens per second、1 秒に出るトークン数）を実感と結びつけたくて調べた。

- **英語（約 5〜6 tokens/秒）**: ノンフィクションの黙読は約 238 wpm、フィクションは約 260 wpm（[Brysbaert 2019](https://doi.org/10.1016/j.jml.2019.104047)、英語の成人）。[OpenAI Help Center](https://help.openai.com/en/articles/4936856-what-are-tokens-and-how-to-count-them) の目安は 1 トークン ≒ 4 文字 ≒ 3/4 語（100 トークン ≒ 75 語 → 1 語 ≒ 1.33 トークン）なので、238 ÷ 60 ≒ 4 語/秒 → × 1.33 ≒ 5.3 tokens/秒（260 wpm なら約 5.8 tokens/秒）。
- **日本語（約 6〜10 tokens/秒、代表値は約 9 tokens/秒）**: 黙読はだいたい 500〜700 字/分で、平均 653 字/分の研究がある（[小林・川嶋 2018](https://doi.org/10.3169/itej.72.J154)。大学生 200 人が小説を飛ばし読みせず普段どおり読んだときの平均で、個人差は 323〜1,189 字/分）。OpenAI の現行トークナイザ `o200k_base` で、日本語の小説（青空文庫）と Wikipedia を [tiktoken](https://github.com/openai/tiktoken) で手元で数えると約 0.7〜0.9 tokens/字（中心は 0.8）なので、653 字/分 × 0.8 ÷ 60 ≒ 9 tokens/秒（古い `cl100k_base` は同じ文章で 1.0〜1.2 tokens/字、だいたい 1 tokens/字）。

5〜10 は英語と日本語だけで見積もった値。トークン数はモデルのトークナイザや言語によって変わる（Claude や Gemini は別）ので、ざっくりの目安。

## 比べているのは decode だけの tps

ここで人間の読む速さと比べているのは、**最初のトークンが出たあと文字が流れてくる速さ（decode だけ）**の tps。**e2e**（送信から最後のトークンまでの時間）で割った tps は、**TTFT**（送信から最初のトークンまでの待ち時間）が混ざるので、読む速さとは比べられない。

decode だけの tps は、トークン 1 個あたりの時間 **TPOT**（time per output token。**ITL**、inter-token latency とも呼ばれる）の逆数になる。ただし、平均に TTFT を含めるかはツールによって違い、含めると decode だけの値ではなくなる。ここでは TTFT を除いた意味で TPOT / ITL を使っている。

:::figure{eyebrow=TIMELINE title="1 回の応答で起きていることと tps の範囲" note="prefill は入力トークン全体の処理で、終わると最初のトークンが出る。decode は 2 個目以降の出力トークンの生成。エージェントではツールの出力も次の入力として prefill で読む。この図は 1 回の応答なので、ツール実行時間は含まない。"}
<svg class="tps-timeline" viewBox="0 0 576 268" role="img" aria-label="リクエスト送信から最後のトークンまでの時間軸と、TTFT・decode・e2e の区間を示す図。人間の読む速さと比べるのは decode 区間の tps（TPOT の逆数）">
  <g class="tl-guides">
    <line x1="24" y1="44" x2="24" y2="242" />
    <line x1="304" y1="44" x2="304" y2="190" class="tl-guide-accent" />
    <line x1="552" y1="44" x2="552" y2="242" />
  </g>
  <g class="tl-milestones">
    <circle cx="24" cy="44" r="4" />
    <text x="24" y="26" text-anchor="start">リクエスト送信</text>
    <circle cx="304" cy="44" r="4.5" class="tl-dot-accent" />
    <text x="304" y="26" text-anchor="middle" class="tl-label-accent">最初のトークン</text>
    <circle cx="552" cy="44" r="4" />
    <text x="552" y="26" text-anchor="end">最後のトークン</text>
  </g>
  <g class="tl-stages">
    <rect x="24" y="64" width="100" height="84" rx="8" class="tl-box-queue" />
    <text x="74" y="102" text-anchor="middle" class="tl-stage-sub">ネットワーク</text>
    <text x="74" y="119" text-anchor="middle" class="tl-stage-sub">・キュー</text>
    <path d="M126 106h10m-3-3 3 3-3 3" class="tl-arrow" />
    <rect x="138" y="64" width="158" height="84" rx="8" class="tl-box-prefill" />
    <text x="217" y="92" text-anchor="middle" class="tl-stage-title">prefill</text>
    <text x="217" y="112" text-anchor="middle" class="tl-stage-sub">入力プロンプトや</text>
    <text x="217" y="128" text-anchor="middle" class="tl-stage-sub">ツール出力を読む</text>
    <path d="M298 106h12m-3-3 3 3-3 3" class="tl-arrow" />
    <rect x="312" y="64" width="240" height="84" rx="8" class="tl-box-decode" />
    <text x="432" y="90" text-anchor="middle" class="tl-stage-title">decode</text>
    <text x="432" y="109" text-anchor="middle" class="tl-stage-sub">2 個目からひとつずつ出す</text>
    <g class="tl-tokens">
      <rect x="364" y="122" width="14" height="12" rx="2.5" />
      <rect x="383" y="122" width="14" height="12" rx="2.5" />
      <rect x="402" y="122" width="14" height="12" rx="2.5" />
      <rect x="421" y="122" width="14" height="12" rx="2.5" />
      <rect x="440" y="122" width="14" height="12" rx="2.5" />
      <rect x="459" y="122" width="14" height="12" rx="2.5" />
      <rect x="478" y="122" width="14" height="12" rx="2.5" />
    </g>
  </g>
  <g class="tl-brackets">
    <path d="M24 166v10h276v-10" />
    <text x="162" y="196" text-anchor="middle">TTFT（送信〜最初のトークン）</text>
    <path d="M308 166v10h244v-10" class="tl-bracket-accent" />
    <text x="430" y="196" text-anchor="middle" class="tl-label-accent">decode（最初〜最後のトークン）</text>
    <text x="430" y="212" text-anchor="middle" class="tl-label-accent tl-note">比べるのはこの区間の tps（1 ÷ TPOT）</text>
    <path d="M24 218v10h528v-10" />
    <text x="288" y="248" text-anchor="middle">e2e（送信〜最後のトークン）</text>
  </g>
</svg>
:::

ベンチマークによって、どちらの tps を出しているかが違う。

- [NVIDIA NIM Benchmarking](https://docs.nvidia.com/nim/benchmarking/llm/latest/metrics.html): ITL（= TPOT）は decode だけの速さで、e2e で割る出力 tokens/秒とは区別されている。ITL の平均に TTFT を含めるかは計測ツールによって違い、このページの式では除いている。
- [Artificial Analysis](https://artificialanalysis.ai/methodology/performance-benchmarking): Output Speed は TTFT を含んで（送信から最後のトークンまでの時間で）計算している。ツール実行時間が分母に入らないのは、ツールを挟むマルチターンのセッションの場合。

## それでも速いに越したことはない

20 tokens/秒を超えれば、多くの人にとっては読むより速い（上の日本語の研究で最速の 1,189 字/分でも約 16〜18 tokens/秒）。ただ、コーディングエージェントでは出力を人間が読まずにツールが受け取って使うので、実用上は tps が高いに越したことはないと思う。人間が普通に読める速さを知っておくと、ベンチマークを見るときの物差しになる。

<style>
  .tps-timeline {
    display: block;
    width: 100%;
    height: auto;
    margin: 1.25rem 0 0.75rem;
    overflow: visible;
    color: var(--home-foreground);
  }
  .tps-timeline text {
    font-family: inherit;
    fill: currentcolor;
  }
  .tl-guides line {
    stroke: var(--home-nav-border);
    stroke-dasharray: 3 3;
    stroke-width: 1;
    transition: stroke var(--home-theme-duration) var(--home-theme-easing);
  }
  .tl-guides .tl-guide-accent {
    stroke: var(--home-accent);
    stroke-opacity: 0.65;
  }
  .tl-milestones circle {
    fill: var(--home-foreground);
    transition: fill var(--home-theme-duration) var(--home-theme-easing);
  }
  .tl-milestones .tl-dot-accent,
  .tl-milestones .tl-label-accent,
  .tl-brackets .tl-label-accent {
    fill: var(--home-accent);
  }
  .tl-milestones text,
  .tl-brackets text {
    font-size: 11px;
    font-weight: 600;
  }
  .tl-box-queue {
    fill: var(--home-nav-current);
    stroke: var(--home-nav-border);
    stroke-dasharray: 4 3;
    stroke-width: 1;
    transition:
      fill var(--home-theme-duration) var(--home-theme-easing),
      stroke var(--home-theme-duration) var(--home-theme-easing);
  }
  .tl-box-prefill {
    fill: var(--home-background);
    stroke: var(--home-nav-border);
    stroke-width: 1.5;
    transition:
      fill var(--home-theme-duration) var(--home-theme-easing),
      stroke var(--home-theme-duration) var(--home-theme-easing);
  }
  .tl-box-decode {
    fill: var(--home-background);
    stroke: var(--home-accent);
    stroke-width: 1.5;
    transition: fill var(--home-theme-duration) var(--home-theme-easing);
  }
  .tl-stage-title {
    font-size: 13px;
    font-weight: 700;
  }
  .tl-stage-sub {
    font-size: 10.5px;
    opacity: 0.82;
  }
  .tl-arrow {
    fill: none;
    stroke: var(--home-accent);
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-width: 1.5;
  }
  .tl-tokens rect {
    fill: var(--home-accent);
    fill-opacity: 0.28;
    stroke: var(--home-accent);
    stroke-width: 1;
  }
  .tl-brackets path {
    fill: none;
    stroke: var(--home-nav-border);
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-width: 1.5;
    transition: stroke var(--home-theme-duration) var(--home-theme-easing);
  }
  .tl-brackets .tl-note {
    font-size: 10px;
    font-weight: 500;
  }
  .tl-brackets .tl-bracket-accent {
    stroke: var(--home-accent);
  }
</style>
