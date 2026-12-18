---
title: LLMを型安全に使うTips
description: TypeScriptでLLMを型安全に扱うための3つのレベルと、zod-to-tsを組み合わせた実装Tipsを紹介
image: /slides/llm-type-safe-tips/og.png
date: 2024-05-17
---

layout: llm-tips

<div class="lt lt-title">
  <h1>LLMを型安全に使う<br />Tips</h1>
  <p class="lt-author">Takumi Nakamura (@nyatinte)</p>
  <p class="lt-event">2024/5/17 <span class="lt-blue">#TSKaigi_学生LT</span></p>
</div>

---

layout: llm-tips

<div class="lt lt-about">
  <h1 class="lt-heading">About Me</h1>
  <img class="lt-avatar" src="/slides/llm-type-safe-tips/avatar.png" alt="nyatinte" />
  <p class="lt-handles">GitHub: nyatinte<br />X: nyatinte</p>
  <p class="lt-note">にゃちんてと読みます</p>
  <ul class="lt-about-list">
    <li>Takumi Nakamura (@nyatinte) （にゃちんて）</li>
    <li>横浜市立大学データサイエンス学部4年</li>
    <li>フリーランスでWebエンジニアをやっています
      <ul>
        <li>最近は生成AIのスタートアップで働いています</li>
      </ul>
    </li>
    <li>TypeScript歴3年目突入</li>
    <li>TSKaigiにも参加していました！</li>
  </ul>
  <img class="lt-qr" src="/slides/llm-type-safe-tips/x-qr.png" alt="X QR code" />
</div>

---

layout: llm-tips

<div class="lt lt-section lt-s3">
  <h1>LLM + <span class="lt-blue">TypeScript</span>で<br />アプリを作りたい</h1>
</div>

---

layout: llm-tips

<div class="lt lt-p4">
  <h1 class="lt-heading">出力の不安定さ</h1>
  <div class="lt-p4-user-bubble"><p>TypeScriptについて<br />教えて</p></div>
  <div class="lt-p4-llm-bubble lt-p4-bubble-a"><p>かしこまりました。<br />TypeScriptは…</p></div>
  <div class="lt-p4-llm-bubble lt-p4-bubble-b"><p>TypeScriptは<br />JavaScriptの…</p></div>
  <div class="lt-p4-user-head"></div>
  <div class="lt-p4-user-body"></div>
  <p class="lt-p4-user-label">ユーザー</p>
  <img class="lt-p4-robot" src="/slides/llm-type-safe-tips/robot.png" alt="" />
  <p class="lt-p4-llm-label">LLM</p>
</div>

---

layout: llm-tips

<div class="lt lt-p5">
  <h1 class="lt-heading">LLMを使った擬似アプリを<span class="lt-blue">TS</span>で実装したい</h1>
  <ul class="lt-p5-list">
    <li>「LLMを利用した日本語添削ツール」</li>
  </ul>
  <p class="lt-p5-label">誤字を含む日本語文章</p>
  <div class="lt-p5-input">
    <p><u>私5月11日</u>にTSKaigiというTypeScriptのカン<br />ファレンスに参加しました。<br />TypeScriptに関するノウハウを得ることが<br />でき、とても有意義な時間を<u>過ごすできまし</u><br /><u>た。</u><br />また、参加者の人々と交流することで、<u>モ</u><br /><u>チベーション</u>が<u>高める</u>ことができました。</p>
  </div>
  <div class="lt-p5-arrow"></div>
  <p class="lt-p5-arrow-top">添削</p>
  <p class="lt-p5-arrow-bottom">型変換</p>
  <img class="lt-p5-type" src="/slides/llm-type-safe-tips/p05-type.png" alt="添削結果の TypeScript 型定義" />
</div>

---

layout: llm-tips

<div class="lt lt-section lt-s6">
  <h1>Level1<br />工夫なしで実装する</h1>
</div>

---

layout: llm-tips

<div class="lt lt-p7">
  <img class="lt-p7-left" src="/slides/llm-type-safe-tips/p07-code-left.png" alt="Level1の実装コード" />
  <img class="lt-p7-right" src="/slides/llm-type-safe-tips/p07-code-right.png" alt="Level1の実装コード" />
  <img class="lt-p7-term" src="/slides/llm-type-safe-tips/p07-term.png" alt="実行結果" />
</div>

---

layout: llm-tips

<div class="lt lt-p8">
  <img class="lt-p7-left" src="/slides/llm-type-safe-tips/p07-code-left.png" alt="Level1の実装コード" />
  <img class="lt-p7-right" src="/slides/llm-type-safe-tips/p07-code-right.png" alt="Level1の実装コード" />
  <img class="lt-p7-term" src="/slides/llm-type-safe-tips/p07-term.png" alt="実行結果" />
  <div class="lt-highlight lt-p8-hl-left"></div>
  <div class="lt-highlight lt-p8-hl-right"></div>
  <div class="lt-callout lt-p8-c1"><p>型と出力フォーマットの差が<br />生じた時に気付けない</p></div>
  <div class="lt-callout lt-p8-c2"><p>型アサーション（as）</p></div>
</div>

---

layout: llm-tips

<div class="lt lt-section lt-s9">
  <h1>Level2<br />TypeChat</h1>
</div>

---

layout: llm-tips

<div class="lt lt-p10">
  <img class="lt-p10-card" src="/slides/llm-type-safe-tips/typechat-card.png" alt="microsoft/TypeChat" />
</div>

---

layout: llm-tips

<div class="lt lt-p11">
  <img class="lt-p11-code" src="/slides/llm-type-safe-tips/p11-code.png" alt="TypeChatの実装コード" />
  <img class="lt-p11-term" src="/slides/llm-type-safe-tips/p11-term.png" alt="実行結果" />
  <ul class="lt-list lt-p11-list">
    <li>Zodスキーマでレスポンスを定義</li>
    <li>↑を解析し、型の文字列に</li>
    <li>レスポンスのバリデーション失敗<br />時に、自動でリトライ</li>
  </ul>
</div>

---

layout: llm-tips

<div class="lt lt-p12">
  <h1 class="lt-heading lt-heading-regular">Zod　スキーマ宣言とバリデーション</h1>
  <img class="lt-p12-left" src="/slides/llm-type-safe-tips/p12-code-left.png" alt="成功した場合" />
  <img class="lt-p12-right" src="/slides/llm-type-safe-tips/p12-code-right.png" alt="失敗した場合" />
</div>

---

layout: llm-tips

<div class="lt lt-p13">
  <img class="lt-p13-prompt" src="/slides/llm-type-safe-tips/p13-prompt.png" alt="送信されるプロンプト" />
  <p class="lt-prompt-caption">送信されるプロンプト</p>
</div>

---

layout: llm-tips

<div class="lt lt-p14">
  <img class="lt-p13-prompt" src="/slides/llm-type-safe-tips/p13-prompt.png" alt="送信されるプロンプト" />
  <div class="lt-p14-highlight"></div>
  <div class="lt-callout lt-p14-c"><p>Zodスキーマの<br />情報が含まれる</p></div>
  <p class="lt-prompt-caption">送信されるプロンプト</p>
</div>

---

layout: llm-tips

<div class="lt lt-p15">
  <h1 class="lt-heading">TypeChatの限界</h1>
  <ul class="lt-list lt-p15-list">
    <li>変換タスクに特化している</li>
    <li>型に変換はできるが、文章の校閲までは行えない</li>
    <li>OpenAIとAzure OpenAIのサポートはあるが、他のLLMのサポートは微妙
      <ul>
        <li>createFetchLanguageModelを使えば実現はできるが、型付きSDKの恩恵を受けられない</li>
        <li>AnthropicのClaude3 Opusなどの強力なモデルが登場しているので痛い</li>
      </ul>
    </li>
  </ul>
</div>

---

layout: llm-tips

<div class="lt lt-p16">
  <img class="lt-p16-board" src="/slides/llm-type-safe-tips/lmsys-leaderboard.png" alt="Chatbot Arena Leaderboard" />
  <p class="lt-p16-source">出典: Chatbot Arena Leaderboard（2024/05/14）<br />https://chat.lmsys.org/</p>
</div>

---

layout: llm-tips

<div class="lt lt-section lt-s17">
  <h1>Level3</h1>
</div>

---

layout: llm-tips

<div class="lt lt-p18">
  <h1 class="lt-heading">求められる機能</h1>
  <ul class="lt-list lt-p18-list">
    <li>型と出力フォーマットは常に一致する</li>
    <li>LLMの出力はバリデーションされ、安全に扱える</li>
    <li>リトライ機能</li>
    <li>特定のLLMに依存しない</li>
    <li>変換タスク以外もこなすことができる</li>
  </ul>
</div>

---

layout: llm-tips

<div class="lt lt-p19">
  <h1 class="lt-heading">型と出力フォーマットを一致させる</h1>
  <img class="lt-p19-card" src="/slides/llm-type-safe-tips/zod-to-ts-card.png" alt="zod-to-ts" />
</div>

---

layout: llm-tips

<div class="lt lt-p20">
  <img class="lt-p20-code" src="/slides/llm-type-safe-tips/p20-code.png" alt="zod-to-tsの実装コード" />
  <p class="lt-p20-title">zod-to-ts</p>
  <ul class="lt-list lt-p20-list">
    <li>Zodスキーマでレスポンスを定義</li>
    <li>スキーマが文字列に変換される</li>
  </ul>
</div>

---

layout: llm-tips

<div class="lt lt-p21">
  <img class="lt-p21-left" src="/slides/llm-type-safe-tips/p21-code-left.png" alt="Level3の実装コード" />
  <img class="lt-p21-right" src="/slides/llm-type-safe-tips/p21-code-right.png" alt="Level3の実装コード" />
  <img class="lt-p21-term" src="/slides/llm-type-safe-tips/p21-term.png" alt="実行結果" />
</div>

---

layout: llm-tips

<div class="lt lt-p22">
  <img class="lt-p21-left" src="/slides/llm-type-safe-tips/p21-code-left.png" alt="Level3の実装コード" />
  <img class="lt-p21-right" src="/slides/llm-type-safe-tips/p21-code-right.png" alt="Level3の実装コード" />
  <img class="lt-p21-term" src="/slides/llm-type-safe-tips/p21-term.png" alt="実行結果" />
  <div class="lt-highlight lt-p22-hl-l1"></div>
  <div class="lt-highlight lt-p22-hl-l2"></div>
  <div class="lt-highlight lt-p22-hl-l3"></div>
  <div class="lt-highlight lt-p22-hl-r1"></div>
  <div class="lt-highlight lt-p22-hl-r2"></div>
  <div class="lt-callout lt-p22-c1"><p>レスポンスの<br />バリデーション</p></div>
  <div class="lt-callout lt-p22-c2"><p>型と出力フォーマットの<br />一致</p></div>
  <div class="lt-callout lt-p22-c3"><p>リトライ機構</p></div>
</div>

---

layout: llm-tips

<div class="lt lt-p23">
  <h1 class="lt-heading">求められる機能</h1>
  <ul class="lt-list lt-p23-list">
    <li>型と出力フォーマットは常に一致する<strong>→zod-to-ts</strong></li>
    <li>LLMの出力はバリデーションされ、安全に扱える<strong>→zod</strong></li>
    <li>リトライ機能<strong>→ts-retryなど</strong></li>
    <li>特定のLLMに依存しない<strong>→OK</strong></li>
    <li>変換タスク以外もこなすことができる<strong>→OK</strong></li>
  </ul>
</div>

---

layout: llm-tips

<div class="lt lt-p24">
  <h1>Thank you for listening!</h1>
  <img class="lt-p24-card" src="/slides/llm-type-safe-tips/typesafe-llm-card.png" alt="typesafe-llm" />
</div>
