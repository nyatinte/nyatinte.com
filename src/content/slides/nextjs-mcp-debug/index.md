---
title: MCPで実現するAIエージェント駆動のNext.jsアプリデバッグ手法
description: MCPを活用してAIエージェントが自律的にNext.jsアプリをデバッグする手法とエラーナレッジベースの運用について紹介
image: /slides/nextjs-mcp-debug/og.png
date: 2025-08-26
---

layout: nextjs-mcp

<div class="nj nj-title">
  <h1>MCPで実現する<br />AIエージェント駆動の<br />Next.jsアプリデバッグ手法</h1>
  <p class="nj-author">Takumi Nakamura (@nyatinte)</p>
  <p class="nj-event">2025/8/27 <span class="nj-hashtag">#Nextjs_findy</span></p>
</div>

---

layout: nextjs-mcp

<div class="nj nj-about">
  <h1>About Me</h1>
  <div class="nj-about-left">
    <img class="nj-avatar" src="/slides/nextjs-mcp-debug/avatar.png" alt="nyatinte" />
    <p class="nj-handles">GitHub: nyatinte<br />X: nyatinte</p>
    <p class="nj-note">にゃちんてと読みます</p>
  </div>
  <div class="nj-about-right">
    <p class="nj-name">Takumi Nakamura (<span class="nj-teal">@nyatinte</span> にゃちんて)</p>
    <ul>
      <li>新卒フロントエンドエンジニア</li>
      <li>Next.js, TypeScript, AIが好き</li>
      <li>気になっているNext.jsの機能はDynamic IO</li>
    </ul>
    <p class="nj-oss-label">OSS</p>
    <ul>
      <li>ccexp (claude-code-explorer)</li>
      <li>ccusage Raycast Extension</li>
    </ul>
  </div>
  <img class="nj-follow-me" src="/slides/nextjs-mcp-debug/follow-me.png" alt="follow me!" />
</div>

---

layout: nextjs-mcp

<div class="nj nj-scatter">
  <span class="nj-scatter-tl">仕様そのものの難しさ</span>
  <span class="nj-scatter-tr">バージョン間差異の多さ</span>
  <p class="nj-scatter-center">Next.js 難しい</p>
  <span class="nj-scatter-bl">アップデート頻度</span>
</div>

---

layout: nextjs-mcp

<div class="nj nj-center-statement">
  <p><span class="nj-teal">AIエージェント</span>に<br />デバッグさせましょう！</p>
</div>

---

layout: nextjs-mcp

<div class="nj nj-problem">
  <h1>AIにNext.js v15のエラー解決をさせてみる</h1>
  <p class="nj-subtitle">例: Next.js v15のparamsのPromise化</p>

  <div class="nj-p5-badge nj-p5-tl">
    <div class="nj-p5-circle">
      <img class="nj-p5-term" src="/slides/nextjs-mcp-debug/icon-term.png" alt="" />
    </div>
    <svg class="nj-p5-x" viewBox="0 0 32 32" fill="none" stroke="#ff3131" stroke-width="5.5" stroke-linecap="round"><line x1="6" y1="6" x2="26" y2="26" /><line x1="26" y1="6" x2="6" y2="26" /></svg>
    <p>ログ見れない</p>
  </div>

  <div class="nj-p5-badge nj-p5-bl">
    <div class="nj-p5-circle">
      <img class="nj-p5-doc" src="/slides/nextjs-mcp-debug/icon-doc.png" alt="" />
    </div>
    <svg class="nj-p5-x" viewBox="0 0 32 32" fill="none" stroke="#ff3131" stroke-width="5.5" stroke-linecap="round"><line x1="6" y1="6" x2="26" y2="26" /><line x1="26" y1="6" x2="6" y2="26" /></svg>
    <p>ドキュメント見れない</p>
  </div>

  <div class="nj-p5-badge nj-p5-tr">
    <div class="nj-p5-circle nj-p5-circle-gh">
      <img class="nj-p5-github" src="/slides/nextjs-mcp-debug/github.png" alt="GitHub" />
    </div>
    <svg class="nj-p5-x" viewBox="0 0 32 32" fill="none" stroke="#ff3131" stroke-width="5.5" stroke-linecap="round"><line x1="6" y1="6" x2="26" y2="26" /><line x1="26" y1="6" x2="6" y2="26" /></svg>
    <p>GitHub見れない</p>
  </div>

  <div class="nj-p5-badge nj-p5-br">
    <div class="nj-p5-circle">
      <img class="nj-p5-globe" src="/slides/nextjs-mcp-debug/icon-globe.png" alt="" />
    </div>
    <svg class="nj-p5-cursor" viewBox="0 0 36 44" fill="#252629" stroke="#fff" stroke-width="2.5" stroke-linejoin="round">
      <polygon points="4,4 4,34 12,26 19,40 24,37 17,23 29,23" />
    </svg>
    <svg class="nj-p5-x" viewBox="0 0 32 32" fill="none" stroke="#ff3131" stroke-width="5.5" stroke-linecap="round"><line x1="6" y1="6" x2="26" y2="26" /><line x1="26" y1="6" x2="6" y2="26" /></svg>
    <p>ブラウザ操作できない</p>
  </div>

  <div class="nj-p5-robot">
    <img src="/slides/nextjs-mcp-debug/robot.png" alt="AI" />
  </div>

  <div class="nj-p5-bubble">
    <p>"実際に試すことができないので"<br />"v14の情報から推測すると..."<br />"申し訳ございません..."</p>
  </div>

  <p class="nj-p5-footer">課題解決の精度が悪い・本質的解決ではないケースも</p>
</div>

---

layout: nextjs-mcp

<div class="nj nj-center-statement">
  <p><span class="nj-teal">MCP</span>を活用して<br />AIエージェントが自律的に<br />デバッグできないか？</p>
</div>

---

layout: nextjs-mcp

<div class="nj nj-cycle">
  <h1>AIエージェント駆動デバッグの流れ</h1>

  <div class="nj-card nj-card-1">
    <p class="nj-card-title">1. エラーを探索・検出してログ収集</p>
    <ul>
      <li>Background dev server</li>
      <li>Playwright MCP</li>
    </ul>
  </div>

  <div class="nj-card nj-card-2">
    <p class="nj-card-title">2. エラー解決法を調査</p>
    <ul>
      <li>Context7 MCP</li>
      <li>Deepwiki MCP</li>
      <li>GitHub MCP</li>
      <li class="nj-green-item">エラーナレッジ</li>
    </ul>
  </div>

  <div class="nj-card nj-card-3">
    <p class="nj-card-title">3. 修正→再実行してログ収集</p>
    <ul>
      <li>AIによるコード編集</li>
      <li>Playwright MCP</li>
    </ul>
  </div>

  <div class="nj-cycle-mask"></div>
  <svg class="nj-cycle-arrows" viewBox="0 0 1920 1080" fill="none">
    <path d="M 1097 282 A 325 325 0 0 1 1275 656" stroke="#196eca" stroke-width="9.6" stroke-dasharray="23 9" stroke-dashoffset="4" />
    <polygon points="1275,660 1289,630 1257,638" fill="#196eca" />
    <path d="M 1132 853 A 325 325 0 0 1 788 853" stroke="#196eca" stroke-width="9.6" stroke-dasharray="23 9" stroke-dashoffset="4" />
    <polygon points="784,851 796,880 813,850" fill="#196eca" />
    <path d="M 645 656 A 325 325 0 0 1 823 282" stroke="#196eca" stroke-width="9.6" stroke-dasharray="23 9" stroke-dashoffset="4" />
    <polygon points="826,280 796,271 809,301" fill="#196eca" />
  </svg>

  <div class="nj-node nj-node-top">
    <img src="/slides/nextjs-mcp-debug/icon-warn.png" alt="" />
  </div>

  <div class="nj-node nj-node-br">
    <img src="/slides/nextjs-mcp-debug/icon-search.png" alt="" />
  </div>

  <div class="nj-node nj-node-bl">
    <img src="/slides/nextjs-mcp-debug/icon-monitor.png" alt="" />
  </div>

  <div class="nj-cycle-robot">
    <img src="/slides/nextjs-mcp-debug/robot.png" alt="AI" />
  </div>

  <div class="nj-kb-arrow-right">
    <p>4. 問題の解決</p>
    <svg viewBox="0 0 210 26" fill="none">
      <line x1="4" y1="13" x2="196" y2="13" stroke="#00bf63" stroke-width="7" stroke-dasharray="18 10" />
      <polyline points="186,4 202,13 186,22" stroke="#00bf63" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  </div>

  <div class="nj-kb-box">
    <img src="/slides/nextjs-mcp-debug/icon-db.png" alt="" />
    <p>エラー<br />ナレッジベース</p>
  </div>

  <p class="nj-kb-caption">AIが学び続け、<br />“人間も成長できる”</p>

  <svg class="nj-kb-arrow-down" viewBox="0 0 28 80" fill="none">
    <line x1="14" y1="4" x2="14" y2="68" stroke="#00bf63" stroke-width="7" stroke-dasharray="16 10" />
    <polyline points="5,58 14,74 23,58" stroke="#00bf63" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
</div>

---

layout: nextjs-mcp

<div class="nj nj-step">
  <h1 class="nj-h1-wide">1. エラーを探索・検出してログ収集</h1>
  <ul class="nj-bullets-lg">
    <li>Claude CodeではBackgroundで開発サーバーを起動(npm run dev)しておい<br />て、出力されたログを見ることができる
      <ul class="nj-subbullets">
        <li><span class="nj-pink-code">browserDebugIntoInTerminal</span> でブラウザのログをターミナルに出力</li>
        <li class="nj-dimmed">tmuxの活用やログファイルの出力で他AIエージェントもできる</li>
      </ul>
    </li>
    <li>これを利用して、<span class="nj-teal">Playwright MCP</span>や<span class="nj-teal">Browser use MCP</span>などを使い、自動テス<br />ト実行 → エラーを発見・再現</li>
    <li>開発サーバーからデバッグ情報が取得でき、AIエージェントに対するフィード<br />バックを与えることができる</li>
  </ul>
</div>

---

layout: nextjs-mcp

<div class="nj nj-step">
  <h1>2. エラー解決法を調査</h1>
  <p class="nj-underlined-sub">人間のエラー解決プロセスをそのまま模倣させる</p>
  <ul class="nj-bullets-lg nj-bullets-spaced">
    <li>Next.jsのIssueを調査する → <span class="nj-teal">GitHub MCP</span></li>
    <li>Next.jsの最新ドキュメントを見に行く → <span class="nj-teal">Context7 MCP</span>, <span class="nj-teal">Deepwiki MCP</span></li>
    <li>コミュニティブログを参考にする → <span class="nj-teal">WebSearch系 MCP</span></li>
    <li>Next.js MCP開発の動きもある https://github.com/vercel/next.js/pull/81770</li>
  </ul>
  <p class="nj-step-footer"><strong>Next.jsコミュニティの情報量の多さ</strong>が強みになる</p>
</div>

---

layout: nextjs-mcp

<div class="nj nj-step">
  <h1>3. 修正→再実行してログ収集</h1>
  <ul class="nj-bullets-lg">
    <li>MCPを活用した調査で、エラーの原因と解決策が明らかになる</li>
    <li>AIエージェントが自律的に修正できるように</li>
  </ul>
</div>

---

layout: nextjs-mcp

<div class="nj nj-step">
  <h1>3. 修正→再実行してログ収集</h1>
  <ul class="nj-bullets-lg">
    <li>MCPを活用した調査で、エラーの原因と解決策が明らかになる</li>
    <li>AIエージェントが自律的に修正できるように</li>
  </ul>
  <div class="nj-green-reveal">
    <p>もし解決したら、「エラーナレッジベース」に追加する</p>
    <p>→ AIコーディングで不足する “人間の学び” を増やしつつ、</p>
    <p class="nj-indent">AI自身も強化する</p>
  </div>
</div>

---

layout: nextjs-mcp

<div class="nj nj-step">
  <h1>4. エラーナレッジベースの活用</h1>
  <p class="nj-step4-sub">エラーの原因・解決策・関連情報を体系的にまとめたドキュメント</p>
  <p class="nj-merit-label">メリット</p>
  <ul class="nj-bullets-lg nj-merit-list">
    <li>プロジェクト全体として解決策を統一できる</li>
    <li>チーム全体に共有することができる</li>
    <li><span class="nj-underline">人間が学習できる！！！</span></li>
  </ul>
  <p class="nj-step4-footer">AIエージェントがエラー発生時に必ず参照するようにプロンプトしておくと👍</p>
</div>

---

layout: nextjs-mcp

<div class="nj nj-kb-example">
  <h1>エラーナレッジベースの例</h1>
  <p class="nj-subtitle">例: Next.js v15のparamsのPromise化</p>
  <div class="nj-kb-panels">
    <div class="nj-kb-panel">
      <pre><code><span class="nj-w"># Dynamic Route Params Promise Error</span>
<span> </span>
<span class="nj-w">## エラー名</span>
<span class="nj-w">動的ルートparamsのPromise化エラー</span>
<span> </span>
<span class="nj-w">## キーワード</span>
<span class="nj-w">params, Promise, dynamic route, Next.js 15, TypeError, undefined, slug, id, async</span>
<span> </span>
<span class="nj-w">## エラー</span>
<span class="nj-g">```</span>
<span class="nj-g">TypeError: Cannot read properties of undefined (reading 'id')</span>
<span class="nj-g">TypeError: Cannot read properties of undefined (reading 'slug')</span>
<span class="nj-g">Unhandled Runtime Error: params is not defined</span>
<span class="nj-g">```</span>
<span> </span>
<span class="nj-w">## エラー内容</span>
<span class="nj-w">Next.js 15では動的ルートのparamsもPromiseになりました。従来の同期的なアクセス方法ではエラーが発</span>
<span class="nj-w">生します。</span>
<span> </span>
<span class="nj-w">## 原因</span>
<span class="nj-w">Next.js 15の破壊的変更により、パフォーマンス最適化のため動的ルートのparamsが非同期化されました。</span>
<span class="nj-w">`/blog/[slug]`や`/user/[id]`などの動的ルートで発生します。</span></code></pre>
    </div>
    <div class="nj-kb-panel">
      <pre><code><span class="nj-w">## 解決策</span>
<span class="nj-g">```typescript</span>
<span class="nj-g">// app/blog/[slug]/page.tsx</span>
<span class="nj-g">export default async function BlogPost(&#123;</span>
<span class="nj-g">  params,</span>
<span class="nj-g">&#125;: &#123;</span>
<span class="nj-g">  params: Promise&lt;&#123; slug: string &#125;&gt;</span>
<span class="nj-g">&#125;) &#123;</span>
<span class="nj-g">  const &#123; slug &#125; = await params;</span>
<span> </span>
<span class="nj-g">  return (</span>
<span class="nj-g">    &lt;article&gt;</span>
<span class="nj-g">      &lt;h1&gt;Blog Post: &#123;slug&#125;&lt;/h1&gt;</span>
<span class="nj-g">    &lt;/article&gt;</span>
<span class="nj-g">  );</span>
<span class="nj-g">&#125;</span>
<span> </span>
<span class="nj-g">```</span>
<span class="nj-g">```</span>
<span> </span>
<span class="nj-w">## 参考リンク</span>
<span class="nj-g">- [Next.js Dynamic Routes](https://nextjs.org/docs/app/building-your-</span>
<span class="nj-g">application/routing/dynamic-routes)</span>
<span class="nj-g">- [Next.js 15 Upgrade Guide](https://nextjs.org/docs/app/building-your-</span>
<span class="nj-g">application/upgrading/version-15)</span></code></pre>
    </div>
  </div>
</div>

---

layout: nextjs-mcp

<div class="nj nj-example">
  <h1>Example</h1>
  <img class="nj-repo-card" src="/slides/nextjs-mcp-debug/example-repo-card.png" alt="nyatinte/nextjs-mcp-debug-example" />
  <img class="nj-follow-me" src="/slides/nextjs-mcp-debug/follow-me.png" alt="follow me!" />
</div>

---

layout: nextjs-mcp

<div class="nj nj-cycle">
  <h1>Thank you for listening!</h1>

  <div class="nj-card nj-card-1">
    <p class="nj-card-title">1. エラーを探索・検出してログ収集</p>
    <ul>
      <li>Background dev server</li>
      <li>Playwright MCP</li>
    </ul>
  </div>

  <div class="nj-card nj-card-2">
    <p class="nj-card-title">2. エラー解決法を調査</p>
    <ul>
      <li>Context7 MCP</li>
      <li>Deepwiki MCP</li>
      <li>GitHub MCP</li>
      <li class="nj-green-item">エラーナレッジ</li>
    </ul>
  </div>

  <div class="nj-card nj-card-3">
    <p class="nj-card-title">3. 修正→再実行してログ収集</p>
    <ul>
      <li>AIによるコード編集</li>
      <li>Playwright MCP</li>
    </ul>
  </div>

  <div class="nj-cycle-mask"></div>
  <svg class="nj-cycle-arrows" viewBox="0 0 1920 1080" fill="none">
    <path d="M 1097 282 A 325 325 0 0 1 1275 656" stroke="#196eca" stroke-width="9.6" stroke-dasharray="23 9" stroke-dashoffset="4" />
    <polygon points="1275,660 1289,630 1257,638" fill="#196eca" />
    <path d="M 1132 853 A 325 325 0 0 1 788 853" stroke="#196eca" stroke-width="9.6" stroke-dasharray="23 9" stroke-dashoffset="4" />
    <polygon points="784,851 796,880 813,850" fill="#196eca" />
    <path d="M 645 656 A 325 325 0 0 1 823 282" stroke="#196eca" stroke-width="9.6" stroke-dasharray="23 9" stroke-dashoffset="4" />
    <polygon points="826,280 796,271 809,301" fill="#196eca" />
  </svg>

  <div class="nj-node nj-node-top">
    <img src="/slides/nextjs-mcp-debug/icon-warn.png" alt="" />
  </div>

  <div class="nj-node nj-node-br">
    <img src="/slides/nextjs-mcp-debug/icon-search.png" alt="" />
  </div>

  <div class="nj-node nj-node-bl">
    <img src="/slides/nextjs-mcp-debug/icon-monitor.png" alt="" />
  </div>

  <div class="nj-cycle-robot">
    <img src="/slides/nextjs-mcp-debug/robot.png" alt="AI" />
  </div>

  <div class="nj-kb-arrow-right">
    <p>4. 問題の解決</p>
    <svg viewBox="0 0 210 26" fill="none">
      <line x1="4" y1="13" x2="196" y2="13" stroke="#00bf63" stroke-width="7" stroke-dasharray="18 10" />
      <polyline points="186,4 202,13 186,22" stroke="#00bf63" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  </div>

  <div class="nj-kb-box">
    <img src="/slides/nextjs-mcp-debug/icon-db.png" alt="" />
    <p>エラー<br />ナレッジベース</p>
  </div>

  <p class="nj-kb-caption">AIが学び続け、<br />“人間も成長できる”</p>

  <svg class="nj-kb-arrow-down" viewBox="0 0 28 80" fill="none">
    <line x1="14" y1="4" x2="14" y2="68" stroke="#00bf63" stroke-width="7" stroke-dasharray="16 10" />
    <polyline points="5,58 14,74 23,58" stroke="#00bf63" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
</div>
