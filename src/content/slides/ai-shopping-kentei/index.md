---
title: きなこログイン入門
description: AIお買い物エージェント「きなこ」のログインを追いながら、パスワードを渡さずにセッションを共有する仕組みをまとめた練習スライド
image: /slides/ai-shopping-kentei/og.png
date: 2026-12-17
---

layout: title

# ![きなこ](/slides/ai-shopping-kentei/kinako-login.webp) きなこログイン入門

パスワードを教えていないのに、なぜ買い物できるのか

スライド作成の練習 / 2026.12.17

---

layout: scene

![きなこ](/slides/ai-shopping-kentei/kinako-presenting.webp)

# うちのMuse<br>「**きなこ**」です

---

layout: bullets

# きなこに買い物を任せてみた

- :i-bulb: 電球
- :i-key: キーケース
- :i-lemon: みかん
- :i-shirt: スウェット

完全に冬の引きこもりセット。でもポチる前に**ログインの壁**がある。

---

layout: center

# きなこ：<br>「ログインが必要なんだけど…」

ちょっと待って。パスワード、そのままチャットに貼るの？

---

layout: scene

![きなこ](/slides/ai-shopping-kentei/kinako-login.webp)

# 教えずにログイン<br>させる仕組み

---

layout: bullets

# :i-lock: パスワードはMuseの金庫（`authd`）へ

- 入力はクライアントの専用UIから `authd` に直接送る
- `authd` は **runtime cell の外**にある独立した領域で保管
- きなこ（メインエージェント）は中身を読めない
  - 必要なときだけ `authd` がブラウザに打ち込む

---

layout: sequence

# ログインの裏側で起きていること

```sequence
participants: あなた | きなこ | authd | サイト
あなた -> authd: 専用UIでログイン情報を保存
きなこ -> サイト: ログイン画面を開く
authd -> サイト: フォームに入力（この間、きなこは停止）
サイト --> きなこ: セッションCookie
きなこ -> サイト: そのまま買い物を続行
```

Muse Secure VM 公開資料より

---

layout: scene

![きなこ](/slides/ai-shopping-kentei/kinako-thinking.webp)

# 入力の瞬間、<br>きなこは一時停止される

---

layout: center

# 「目のアイコン押したら<br>平文で見えるじゃん」問題

DOMに平文が入るなら、ブラウザを見てるAIに読まれない？

---

layout: bullets

# :i-eye-off: 入力中は目隠し＋生DOMを見せない

- **Muse**: フォーム入力中はエージェント自体を停止
  - ブラウザ用サブエージェントが見るのは**アクセシビリティツリー**だけ
- 生のDOMは読めないし、入力中は操作もできない
- `authd` が注入を終えたら、きなこはそのまま続行する

---

layout: number

# **0**

きなこに渡したパスワードの数<br>借りているのは**Cookie / セッション**だけ。用が済んだらサインアウトさせる。

---

layout: bullets

# :i-server: ちなみに、APIトークンも同じノリで隠す

- Museではエージェントに本物のキーではなく **surrogate token** を渡す
  - 代理トークンのこと
- 許可された通信の出口で、**Sentinel** が本物にこっそり差し替える
- 秘密をVMの外に追い出す徹底ぶり

---

layout: bullets

# :i-world: 他のエージェントはまだバラバラ

- :i-browser: Browserbase、:i-robot: Grok Bot など
  - 買い物の実装も秘密の扱いも各社バラバラ
- :i-key: Bitwardenの **Agent Access SDK**（アルファ）は、人間承認・E2EEで子プロセスへ注入
  - 現在はCLI中心。ブラウザ拡張への対応はこれから
- 「こうすれば安全」という共通の規約はまだ決まっていない

---

layout: scene

![きなこ](/slides/ai-shopping-kentei/kinako-searching.webp)

# ここで最大のボス：<br>パスキー

---

layout: bullets

# :i-lock: パスキー専用サイトで急に詰む

- WebAuthnは **Face ID / 指紋 / PIN** など、OSレベルの人間確認が必須
- ブラウザ用サブエージェントはOSの認証ダイアログを触れない
- BitwardenのSDKもブラウザのパスキー自動入力はまだ未対応
- つまり現状、パスキーオンリーのサイトはきなこ単独では突破できない

---

layout: bullets

# パスキーはどう解決すべきか

- パスキーはあくまで「人間本人の証明」。AIに代行させるものではない
- これから期待されるのは **passkey delegation** のような仕組み
  - 人間がFace ID等で承認し、エージェントには限定的なトークンだけ渡す
  - WebAuthnの標準仕様として確定した機能ではない
- 「代理で押させる」のではなく「人間が許可証を切る」設計へ

---

layout: bullets

# :i-alert-triangle: 「読めないから安心」は大間違い

- パスワードは隠せても、**ログイン後のセッション**はきなこが普通に使える
- 権限が広すぎれば、みかん1箱のつもりが高級家電を買われるかもしれない
- 承認は**タスク単位・期限付き**に絞る。終わったら必ずサインアウト

---

layout: bullets

# :i-brand-stripe: 支払いも同じ考え方で縛る

- Linkは実カード番号の代わりに**使い捨てPAN**を使い、モデルには一切見せない
- **SPT**（支払いトークン）で「上限額・店・期限」をガチガチに制限する
- 危ないのは秘密の漏洩だけじゃない。権限の暴走をどう止めるかが本番

---

layout: bullets

# :i-forms: Web開発者のみなさんへのお願い

- 自動入力拡張がフォームを見つけられるように標準属性を書く
  - `autocomplete`、`name` / `id`、`type="password"`、`<label>`
- 2段階ログインなら、パスワード画面に **hidden username** を置く
- 送信完了はURL遷移、`pushState` / `replaceState`、フォーム非表示のいずれかで伝える
- 保存時とログイン時のドメインを揃える

---

layout: code

# 結局、素直なHTMLが一番強い

```html
<form action="/login" method="post">
  <input name="username" autocomplete="username" />
  <input name="password" type="password" autocomplete="current-password" />
  <button type="submit">ログイン</button>
</form>
```

---

layout: scene

![きなこ](/slides/ai-shopping-kentei/kinako-done.webp)

# きなこは今日も<br>パスワードを知らない<br>（みかんは届いた）

---

layout: refs

# 参考リンク

- https://about.fb.com/news/2026/09/introducing-muse-personal-ai-agent/
- https://muse.ai/blog/security-and-safety-for-ai-agents-our-approach-with-muse
- https://muse.ai/blog/how-we-designed-muse
- https://bitwarden.com/blog/introducing-agent-access-sdk/
- https://bitwarden.com/resources/browser-webmcp-security/
- https://stripe.com/newsroom/news/stripe-helps-meta-muse-shop-with-link
- https://docs.stripe.com/agentic-commerce/agents/link-agent-wallet/use-link-wallet-pay-online
- https://www.corbado.com/blog/ai-agents-passkeys
- https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#autofill
