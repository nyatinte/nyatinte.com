---
title: AIお買い物検定1級を目指そう
description: 秘密を保管庫からサイトのフォームまで平文を見せずに届けるE2EEの仕組みと、標準のフォームで受け止めるWeb開発者の役割
date: 2026-12-17
theme: light
---

layout: title

# AIお買い物検定<br>**1級**を目指そう

にゃちんて (@nyatinte)

---

layout: number

# ==53%==

---

layout: center

# AIエージェント経由の注文の<br>**53%**が**Muse**

Forter加盟店の集計（世界、11/22〜28）

---

layout: center

# 小売企業の対応は真っ二つ

:i-ng: **アマゾン**：アクセスを遮断<br>:i-ok: **Shopify**：基盤の店舗へのアクセスを許可

---

layout: center

# 「普及の鍵は<br>==小売企業の許可==」

Forbes JAPAN（2026-11-30）

---

layout: scene

![きなこ](/slides/ai-shopping-kentei/kinako-presenting.webp)

# うちのMuse<br>「**きなこ**」です

---

layout: center

# クラウドVMのブラウザで<br>買い物を代行する

Meta **Muse**（2026年10月23日に日本提供開始）

---

layout: scene

![きなこ](/slides/ai-shopping-kentei/kinako-shopping.webp)

# きなこ、<br>お買い物に行く

---

layout: center

# 「注文を確定する」だけ<br>==本人が押した==

KONCENTのキーパック（**6,600円**）。チェックアウトまではMuse

---

layout: center

# iPad miniケースを<br>==予約注文==できた

CASEFINITE「THE FROST AIR」（**6,980円**）

---

layout: center

# （ここに自分の体験：<br>買い物代行）

---

layout: scene

![きなこ](/slides/ai-shopping-kentei/kinako-login.webp)

# 買い物の壁は<br>==ログイン==と支払い

---

layout: scene

![きなこ](/slides/ai-shopping-kentei/kinako-thinking.webp)

# チャットにパスワード<br>貼っちゃう？

---

layout: center

# 1Password：<br>「どちらも==受け入れられない==」

:i-ng: チャットに貼る（タスク以上に秘密を渡す）<br>:i-ng: 毎回人が手で入れる（遅くて面倒）

---

layout: center

# :i-shield-lock: 生の秘密をLLMの<br>==コンテキストに渡さない==

---

layout: section

# ==E2EE==で秘密を届ける

---

layout: center

# **TLS**は==接続の相手==で<br>平文になる

TLSはクライアントとサーバーの間を守る（RFC 8446）

---

layout: center

# **E2EE**は==使う端点だけ==が<br>復号できる

:i-ng: TLS：接続の相手で平文　:i-ok: E2EE：中継者は暗号のまま

---

layout: center

# Q. この構成で<br>秘密の「==端点==」は誰？

LLM？ エージェント開発者？ 1Passwordのサーバー？

---

layout: bullets

# :i-eye-off: A. その3つは全部「==中継者==」

- **LLM**（AIモデル）
- **エージェント開発者**のサーバー
- **1Password**の通常サーバー

---

layout: bullets

# :i-key: 復号できる「==端点==」はこの3つ

- 本人の**1Passwordアプリ**
- 復号専用の隔離**enclave**
- ブラウザ内の**1Password拡張**

---

layout: center

# パスワード ＋ ==Secret Key==<br>＝ 暗号化の鍵

覚える鍵（約40bit）＋ 端末の鍵（**128bit**）を組み合わせる

---

layout: center

# **SRP**でパスワードは<br>==ネットワークに送らない==

盗聴者は有用な情報を得られない。相互認証もする

---

layout: center

# ① **OAuth 2.0**で接続し<br>専用の==鍵セット==を作る

1Password for Agents（RFC 9700のベストプラクティス）

---

layout: center

# ② **integration key**は<br>==開発者だけ==が受け取る

:i-eye-off: 鍵セットを暗号化する鍵。1Passwordのサーバーは受け取らない

---

layout: scene

![きなこ](/slides/ai-shopping-kentei/kinako-mail.webp)

# 本人の1Passwordに<br>==承認==の画面が出る

---

layout: center

# ③ 本人のアプリで==承認==する

:i-ng: エージェントは自分で承認できない（承認は**最大30日**有効）

---

layout: center

# ④ **client key**を端末で<br>==ローカル導出==する

保管庫鍵から作り、暗号化して開発者へ渡す

---

layout: center

# ⑤ 開発者が**client key**を<br>1Passwordの==enclave==へ送る

integration keyで鍵セットを復号して取り出す

---

layout: center

# ⑥ 復号は==enclaveの中だけ==

:i-cpu: client keyで保管庫鍵を、保管庫鍵でアイテムを復号

---

layout: center

# ⑦ ==承認済みアイテムだけ==を<br>E2EEチャネルで拡張へ

エージェントのブラウザ内の**1Password拡張**に直結

---

layout: center

# ⑧ 拡張がフォームに<br>==直接入力==してすぐ送信

一致するページだけに入れ、失敗したら値を消す

---

layout: center

# :i-key: 1Passwordも開発者も<br>==単独では復号できない==

---

layout: center

# Q. ちょっと待って、<br>その==enclave==は本物？

差し替えられた偽物でないと、どう確かめるのか

---

layout: center

# 土台は**AWS Nitro Enclaves**

独自カーネル・メモリ・CPUを持つ隔離VM（外部監査で重大な脆弱性ゼロ）

---

layout: bullets

# ==アテステーション==で中身を証明

- **PCR0**：enclaveイメージ
- **PCR1**：カーネルとブートストラップ
- **PCR2**：動くアプリのハッシュ

---

layout: center

# A. 署名・**Rekor**・証明が<br>合わなければ==接続拒否==

1Passwordの署名と公開透明性ログ**Rekor**（Sigstore）を照合

---

layout: center

# 検証済みの公開鍵とだけ<br>==Noise==で暗号路を張る

**Noise_NX_25519_ChaChaPoly_SHA256**（証明文書内の静的公開鍵）

---

layout: flow

# 秘密の通り道と読める人

- :i-lock: 保管庫
  - 暗号化して保存
- :i-device-mobile: 本人のアプリ
  - 本人が承認
- :i-cpu: enclave
  - 中だけで復号
- :i-shield-lock: E2EEチャネル
  - 中継者は読めない
- :i-puzzle: 1P拡張
  - 拡張が受け取る
- :i-forms: フォーム（DOM）
  - DOMに平文
- :i-world: サイト
  - サイトが受け取る

---

layout: bullets

# **Browserbase**の自動入力

- **Noise**で端末と拡張をE2EE直結
- 拡張が送信し==値をアプリに返さない==
- 入力中は**ページ読取とスクショを止める**

---

layout: center

# **Bitwarden**は==E2EEトンネル==から<br>環境変数へ注入する

CLIで本人が承認し、子プロセスへ渡す（Agent Access SDK）

---

layout: bullets

# :i-alert-triangle: 1Passwordが明記する==残るリスク==

- 送信後の秘密は**サイトのもの**
- ログイン後の操作は**エージェントを信頼**
- モデルが見うるかは**開発者の作り方次第**

---

layout: center

# ラストワンマイルは<br>==DOM==と**TLS**

入力後の値はDOMの中。Browserbaseの例は入力中の読み取りを止める

---

layout: center

# **Muse**の認証情報ストアは<br>E2EEか==公式に記載なし==

Secure Credentials Store（1Password連携にも対応）

---

layout: center

# （ここに自分の意見：<br>残る信頼境界）

---

layout: section

# :i-credit-card: 決済も==同じ発想==

---

layout: center

# **Link**は購入ごとに<br>==使い捨てカード番号==を発行

購入前に本人が承認し、**Museは支払い情報を見ない**

---

layout: center

# **Stripe SPT**は<br>==最大額と期限==を絞った利用権

売り手限定のスコープ付きトークン（Shared Payment Token）

---

layout: center

# :i-shield-lock: カード番号も<br>==エージェントに届かない==

---

layout: code

# :i-ok: 拡張が見つけられる標準フォーム

```html
<form action="/login" method="post">
  <input id="email" name="email" autocomplete="username" />
  <input
    id="password"
    name="password"
    type="password"
    autocomplete="current-password"
  />
  <button type="submit">ログイン</button>
</form>
```

---

layout: code

# :i-ng: 自動入力が壊れるフォーム

```html
<div class="login">
  <input placeholder="メールアドレス" />
  <input placeholder="パスワード" onpaste="return false" />
  <div class="submit-btn">ログイン</div>
</div>
```

---

layout: center

# （ここに自分の体験：<br>自動入力の罠）

---

layout: center

# エージェントの身元は<br>**Web Bot Auth**で確かめる

HTTPメッセージ署名（Ed25519）と `Signature-Agent` ヘッダ

---

layout: scene

![きなこ](/slides/ai-shopping-kentei/kinako-done.webp)

# 秘密を見せずに<br>お買い物==完了==！

---

layout: center

# （ここに自分の意見：<br>Web開発者の役割）

---

layout: center

# 秘密は誰にも見せずに届けられる<br>最後は==標準のフォーム==で受け止める

LLM・開発者・1Pサーバーに平文は見せない／残る境界はDOMとサイト

---

layout: refs

# 参考（1/3）

- https://news.yahoo.co.jp/articles/9ee82b84d1fef1d2f1b884aee50950dfa55209b7
- https://about.fb.com/ja/news/2026/10/muse-personal-ai-agent-launches-in-japan/
- https://www.meta.com/help/superintelligence/1436362127544482/
- https://www.meta.com/ja-jp/help/superintelligence/1047255454427887/
- https://stripe.com/newsroom/news/stripe-helps-meta-muse-shop-with-link
- https://www.rfc-editor.org/rfc/rfc8446
- https://support.1password.com/secret-key-security/
- https://1password.com/blog/developers-how-we-use-srp-and-you-can-too

---

layout: refs

# 参考（2/3）

- https://1password.com/blog/1password-for-ai-agents
- https://support.1password.com/1password-for-agents/
- https://support.1password.com/1password-for-agents-security/
- https://support.1password.com/confidential-computing-security/
- https://1password.com/blog/confidential-computing
- https://1password.com/blog/closing-the-credential-risk-gap-for-browser-use-ai-agents
- https://docs.browserbase.com/integrations/1password/agentic-autofill
- https://bitwarden.com/blog/introducing-agent-access-sdk/

---

layout: refs

# 参考（3/3）

- https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/Content_scripts
- https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto
- https://docs.stripe.com/agentic-commerce/concepts/shared-payment-tokens
- https://www.1password.dev/web/compatible-website-design
- https://www.chromium.org/developers/design-documents/create-amazing-password-forms/
- https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#autofill
- https://developers.cloudflare.com/bots/reference/bot-verification/web-bot-auth/
