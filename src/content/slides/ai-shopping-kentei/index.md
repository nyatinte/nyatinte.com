---
title: AIお買い物検定1級を目指そう
description: 生のパスワードやカード番号をLLMに渡さずAIエージェントが買い物する仕組みとWeb技術
date: 2026-12-17
---

layout: title

# AIお買い物検定<br>**1級**を目指そう

にゃちんて (@nyatinte)

---

layout: center

# AIに**自腹の買い物**<br>任せてますか？

---

layout: center

# **53%**

---

layout: bullets

# ブラックフライデー週の集計

- AIエージェント経由の注文の**53%**がMuse
- Forter加盟店（世界）11/22〜28
- 出典：Forbes JAPAN（11/30）

---

layout: bullets

# Adobe集計を読むときの注意

- 米BFでAI経由の訪問が**2倍**
- ※**AI経由の訪問**の数字
- **エージェントの購入完了ではない**

---

layout: bullets

# 割れる小売企業の対応

- **Shopify**：アクセスを**許可**
- **アマゾン**：アクセスを**遮断**
- エージェント経由の売上**3.3倍**（Shopify社長談）

---

layout: center

# 「普及の鍵は<br>**小売企業の許可**」

---

layout: scene

![きなこ](/slides/ai-shopping-kentei/kinako-presenting.webp)

# うちの Muse<br>「**きなこ**」です

---

layout: bullets

# Meta Muse って何？

- 2026年10月23日に日本提供開始
- クラウドのVMで動きブラウザを操作
- 購入など承認が要る時に通知

---

layout: scene

![きなこ](/slides/ai-shopping-kentei/kinako-shopping.webp)

# きなこ、お買い物に行く

---

layout: scene

![きなこ](/slides/ai-shopping-kentei/kinako-searching.webp)

# ほしいものを探して<br>実際に買ってみた

---

layout: bullets

# 実例①：KONCENT

- キーパック **6,600円**
- チェックアウトまでMuseが進行
- 「注文を確定する」は**本人が押した**

---

layout: bullets

# 実例②：CASEFINITE

- THE FROST AIR
- iPad miniケース **6,980円**
- **予約注文**を実施

---

layout: center

# （ここに自分の体験：<br>買い物代行）

---

layout: scene

![きなこ](/slides/ai-shopping-kentei/kinako-login.webp)

# 第1の壁：<br>**ログイン**が必要

---

layout: scene

![きなこ](/slides/ai-shopping-kentei/kinako-mail.webp)

# ワンタイムコードや<br>承認通知も届く

---

layout: bullets

# 第2の壁：支払いが必要

- クレジットカード番号の入力
- 配送先や連絡先の確認
- 合計金額への最終承認

---

layout: scene

![きなこ](/slides/ai-shopping-kentei/kinako-thinking.webp)

# チャットにパスワード<br>貼っちゃう？

---

layout: center

# 1Password：<br>どちらも**受け入れられない**

---

layout: bullets

# 何が危ないのか？

- LLMのコンテキストに秘密が入る
- **プロンプトインジェクション**の脅威
- 秘密が会話やログに残る

---

layout: center

# 生のパスワードやカード番号を<br>**LLMのコンテキストに一切渡さない**

---

layout: bullets

# 1級合格の2大アーキテクチャ

- ログイン：**E2EE＋鍵分割＋隔離注入**
- 決済：**トークン化＋暗号署名の委任**
- 許可チェックは**AIモデルと分離**

---

layout: section

# 安全にする技術①<br>**ログイン**編

---

layout: bullets

# Meta Muse の認証情報保護

- 専用ストアに認証情報を保管
- **AIモデルはパスワードを見ない**
- 許可判定は**AIモデルと別動作**

---

layout: bullets

# 1Password for Agents

- 2026年10月発表（Muse対応）
- 承認後に**拡張が直接自動入力**
- 入力中の画面はエージェントに見せない

---

layout: bullets

# 鍵の分割とEnclave復号

- 開発者側の**integration key**
- 保管庫由来の**client key**
- **enclave**内だけで復号し拡張へ

---

layout: center

# 1Passwordも開発者も<br>**単独では復号できない**

---

layout: bullets

# 隔離注入のいろいろ

- Browserbase：**OAuth(PKCE)**で接続
- **Noise Framework**でE2EEの通り道
- Bitwarden：子プロセスの**環境変数**へ

---

layout: bullets

# パスキー（WebAuthn）は？

- 端末の認証器と生体/PINに紐づく
- 1Password for Agentsは**未対応**
- OTPは対応・承認は最大30日

---

layout: center

# （ここに自分の意見：<br>パスキー）

---

layout: section

# 安全にする技術②<br>**決済**編

---

layout: bullets

# Museはどう支払う？

- 購入前に**必ずユーザーが承認**
- **Link**の使い捨てカード番号
- **Museは支払い情報を見ない**

---

layout: bullets

# 日本のウォレット観察例

- **Stripe Link**と**Shop Pay**
- カード全情報にはアクセス不可
- ログにShopify **UCP**コネクター

---

layout: bullets

# トークン化：Stripe SPT

- **Shared Payment Token**
- 売り手限定のスコープ付き利用権
- 通貨・最大額・有効期限を制限

---

layout: bullets

# カード網もトークン化

- **Visa** Intelligent Commerce：欧州でライブ取引
- **Mastercard** Agent Pay：agentic token
- **ACP**（OpenAI+Stripe）はSPTで支払う

---

layout: bullets

# 暗号署名の委任：Google AP2

- 2026/4/28 v0.2で**FIDO Alliance**へ寄贈
- **Checkout** / **Payment**委任
- 委任状は**SD-JWT**で署名

---

layout: bullets

# 不在購入と機械決済 x402

- AP2は**人間不在**の購入にも対応
- **x402**：HTTP **402**＋USDC
- チャージバックの仕組みはない

---

layout: section

# **サイトを作る側**は<br>何をすればいいか

---

layout: center

# サイト側で<br>**できること**

---

layout: bullets

# よくあるアンチパターン①

- `<form>`なしのJSだけフォーム
- method未処理で**GET漏洩**
- 登録とログインが同じ`<form>`

---

layout: bullets

# よくあるアンチパターン②

- `autocomplete`属性がない
- `input`/`change`イベント頼みの検証
- ペースト禁止・パスワード規則隠し

---

layout: code

# NG：`<form>`も`autocomplete`もない

```html
<div class="login-box">
  <input type="text" placeholder="ID" />
  <input type="password" onpaste="return false" />
  <button onclick="login()">ログイン</button>
</div>
```

---

layout: center

# （ここに自分の体験：<br>自動入力の罠）

---

layout: bullets

# なぜ標準フォームが効くのか

- 拡張はDOMへ直接値を注入する
- 送信は`element.click()`
- `fetch`送信時は成功応答を返す

---

layout: code

# OK：`<form>`＋`autocomplete`

```html
<form action="/login" method="post">
  <input id="user" name="user" autocomplete="username" />
  <input
    id="pass"
    name="pass"
    type="password"
    autocomplete="current-password"
  />
  <button type="submit">ログイン</button>
</form>
```

---

layout: code

# hidden・OTP・カード・規則

```html
<input type="hidden" name="user" autocomplete="username" value="kinako" />
<input name="otp" autocomplete="one-time-code" />
<input name="cc" autocomplete="cc-number" />
<input
  type="password"
  autocomplete="new-password"
  passwordrules="minlength: 12;"
/>
```

---

layout: bullets

# エージェントの身元確認

- **Web Bot Auth**でボット検証
- 決済網は**Visa TAP**で身元確認
- どちらも**RFC 9421**のHTTP署名

---

layout: code

# Web Bot Auth のリクエスト

```http
GET /checkout HTTP/1.1
Host: shop.example
Signature-Agent: "https://agent.example"
Signature-Input: sig1=("@authority" "signature-agent")
  ;created=1797465600
  ;keyid="poqkLGiymh_W0uP6..."
  ;alg="ed25519"
  ;tag="web-bot-auth"
Signature: sig1=:jdq0SqOwHdyHr9+r5jw3...:
```

---

layout: center

# 公開鍵は<br>**/.well-known/**<br>http-message-signatures-directory

---

layout: bullets

# UI操作からWebMCPへ

- 提案中の標準（**Chrome 149**〜）
- 宣言的API：HTMLフォームに注釈
- 命令的API：JSでツールを登録

---

layout: code

# WebMCP（命令的API）

```js
await document.modelContext.registerTool({
  name: "add-to-cart",
  description: "商品をカートに入れる",
  inputSchema: {
    type: "object",
    properties: { sku: { type: "string" } },
  },
  execute({ sku }) {
    addToCart(sku);
  },
});
```

---

layout: bullets

# Cookie引き継ぎと権限委任

- 既存の**Cookie**をエージェントが継承
- **短命・スコープ付きトークン**で防御
- **Poppy 1.0**：OAuthで委任

---

layout: bullets

# ブラウザ決済認証：W3C SPC

- Touch ID等で決済を承認
- **支払先・金額**を暗号的に紐付け
- 現状**Chromium系のみ**対応

---

layout: center

# （ここに自分の意見：<br>Web開発者の役割）

---

layout: scene

![きなこ](/slides/ai-shopping-kentei/kinako-done.webp)

# 安全にお買い物<br>**完了**！

---

layout: bullets

# AIお買い物検定1級のまとめ

- **生の秘密をLLMに一切渡さない**
- ログイン：**E2EE＋鍵分割＋隔離注入**
- 決済：**トークン化＋暗号署名の委任**

---

layout: bullets

# サイト側が備えるWeb技術

- `<form>`と`autocomplete`
- **RFC 9421**でエージェント検証
- **WebMCP**・**SPC**・短命トークン

---

layout: refs

# 参考（1/4）

- https://news.yahoo.co.jp/articles/9ee82b84d1fef1d2f1b884aee50950dfa55209b7
- https://about.fb.com/ja/news/2026/10/muse-personal-ai-agent-launches-in-japan/
- https://www.meta.com/help/superintelligence/1436362127544482/
- https://www.meta.com/ja-jp/help/superintelligence/1047255454427887/
- https://stripe.com/newsroom/news/stripe-helps-meta-muse-shop-with-link
- https://revtrona.com/blogs/meta-muse-shop-pay-agentic-checkout-japan
- https://1password.com/blog/1password-for-ai-agents
- https://support.1password.com/1password-for-agents/

---

layout: refs

# 参考（2/4）

- https://support.1password.com/1password-for-agents-security/
- https://1password.com/blog/closing-the-credential-risk-gap-for-browser-use-ai-agents
- https://docs.browserbase.com/integrations/1password/agentic-autofill
- https://bitwarden.com/blog/introducing-agent-access-sdk/
- https://bitwarden.com/resources/browser-webmcp-security/
- https://www.1password.dev/web/compatible-website-design
- https://www.chromium.org/developers/design-documents/create-amazing-password-forms/
- https://developer.apple.com/password-rules/

---

layout: refs

# 参考（3/4）

- https://ap2-protocol.org/
- https://cloud.google.com/blog/ja/products/ai-machine-learning/announcing-agents-to-payments-ap2-protocol
- https://arxiv.org/html/2608.23858v1
- https://docs.stripe.com/agentic-commerce/concepts/shared-payment-tokens
- https://www.agenticcommerce.dev/
- https://www.roe-ai.com/guides/agent-payment-protocols
- https://www.untype.jp/blog/ai-wallet-agent-protocols-convergence/
- https://www.shopify.com/ucp

---

layout: refs

# 参考（4/4）

- https://www.visa.co.uk/about-visa/newsroom/press-releases.3457328.html
- https://developer.visa.com/docs/trusted-agent-protocol
- https://www.mastercard.com/us/en/business/artificial-intelligence/mastercard-agent-pay/insights/agentic-tokenization-explained.html
- https://developers.cloudflare.com/bots/reference/bot-verification/web-bot-auth/
- https://developer.chrome.com/docs/ai/webmcp
- https://personalagentprotocol.org/docs/1.0/spec
- https://developer.chrome.com/docs/payments/secure-payment-confirmation
