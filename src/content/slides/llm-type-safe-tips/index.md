---
title: LLMを型安全に使うTips
description: TSKaigi 学生LTで話した、LLMの出力をTypeScriptで型安全に扱うためのTips
image: /slides/llm-type-safe-tips/og.png
date: 2024-05-17
---

layout: title

# LLMを型安全に使う<br>Tips

Takumi Nakamura (@nyatinte)

2024/5/17 **#TSKaigi_学生LT**

---

layout: center

# LLM + **TypeScript**で<br>アプリを作りたい

---

layout: bullets

# LLMを使った擬似アプリを**TS**で実装したい

- 「LLMを利用した日本語添削ツール」

---

layout: section

# Level1<br>工夫なしで実装する

---

layout: code

```ts
const content = response.choices[0]?.message.content;
if (!content) {
  throw new Error("OpenAIからのレスポンスが不正です");
}
const result = JSON.parse(content) as {
  originalText: string;
  fixedText: string;
  reason: string;
}[];
```

> 型アサーション（as）
