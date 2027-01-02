---
title: キャッシュヒットの構成要素
description: DeepSeek の 99% cache hit をきっかけに、LLM のプロンプトキャッシュでヒット率が決まる要因を整理
date: 2027-01-02
---

「DeepSeek の 99% cache hit ってどういうことやねん」と思って、LLM のプロンプトキャッシュで何が再利用され、ヒット率が何で決まるのかを調べた。

ざっくり言うと、キャッシュヒットは**同じ先頭部分の prefill を省く仕組み**だ。ヒット率は「キャッシュから再利用した入力トークン数 ÷ 入力トークンの総数」で決まる（[OpenAI: Prompt caching](https://platform.openai.com/docs/guides/prompt-caching)）。DeepSeek の API レスポンスでは、`usage.prompt_cache_hit_tokens` と `usage.prompt_cache_miss_tokens` の合計が入力の `prompt_tokens` になる（[DeepSeek: Create Chat Completion](https://api-docs.deepseek.com/api/create-chat-completion)）。

プロンプトキャッシュは、入力を処理する prefill で計算した KV をリクエスト終了後も保存しておき、同じ先頭部分（プレフィックス）を持つ次のリクエストで再利用する。KV キャッシュ自体の仕組みは [KVキャッシュを完全に理解する](https://zenn.dev/sre_holdings/articles/f15290860986ad) が詳しいので、ここでは省く。

なお、DeepSeek のダッシュボードに出る「99%」がどの期間・どの式で集計された数字なのかは未確認。ここでの定義は API の使用量フィールドと OpenAI のドキュメントに基づいている。

## ヒット率を決める 3 つの要因

影響が大きい順（目安）に並べると、ヒット率を決める主な要因は次の 3 つ。

1. **プロンプトの形**: 先頭を変えず末尾に足していくか
2. **キャッシュが残る期間**: 次のリクエストまで保存されているか
3. **届く先**: 同じキャッシュを使えるサーバーに振り分けられるか

### 1. プロンプトの形

一致の判定は入力の先頭トークンから行う。途中で 1 トークンでも変わると、それより後ろは内容が同じでも再利用できない（[DeepSeek: Context Caching](https://api-docs.deepseek.com/guides/kv_cache)、[Gemini API: Context caching](https://ai.google.dev/gemini-api/docs/caching)）。

Codex や Claude Code のようなコーディングエージェントは、システムプロンプトとツール定義を先頭に固定し、毎ターン末尾にモデルの出力やツール結果を足していく（[OpenAI: Unrolling the Codex agent loop](https://openai.com/index/unrolling-the-codex-agent-loop/)、[Anthropic: Prompt caching is everything](https://claude.dev/blog/lessons-from-building-claude-code-prompt-caching-is-everything/)）。保存済みのプレフィックス全体を再利用できる場合（説明用の仮定）で考えると、前回までが 100,000 トークン、今回の追加が 1,000 トークンなら `100,000 ÷ 101,000 ≒ 99.0%` になる。追加分が同程度のまま文脈が長くなるほど、ヒット率は 100% に近づく。

逆に、次のような変更が入ると、変えた位置から後ろがヒットしなくなる（[OpenAI](https://platform.openai.com/docs/guides/prompt-caching)、[Anthropic](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)）。

- システムプロンプトなど前方に現在日時を入れる
- ツール定義を追加・削除する、内容や順序を変える
- 過去の会話履歴を編集する、切り詰める、要約（compaction）する（要約を作るリクエスト自体は、元の会話の末尾に要約指示を足せばキャッシュを使えるが、要約後の新しい履歴では変更箇所から再利用できなくなる）

また、会話の途中でモデルを切り替えるとキャッシュは共有されない（モデルごとに別）。thinking や effort の設定変更でもキャッシュが外れることが多いが、対応モデルでは回避する仕組みも出てきている（後述）。

### 2. キャッシュが残る期間

GPU メモリ（HBM）は容量が小さく、いっぱいになると古いキャッシュから消される。たとえば [SGLang の RadixAttention](https://lmsys.org/blog/2024-01-17-sglang/)（[Eviction Policies](https://docs.sglang.io/docs/advanced_features/radix_eviction_policy)）や [vLLM の Automatic Prefix Caching](https://github.com/vllm-project/vllm/blob/main/docs/design/prefix_caching.md) は、最後に使われてから最も時間が経ったものから削除する（LRU）。

リクエストの間隔が空くと、プロバイダーごとの保持期間の差がそのままヒット率に出る。

| プロバイダー                                                                      | 保持期間の目安                                               | 補足                                                        |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------- |
| [Anthropic](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) | デフォルト 5 分（再利用で延長）                              | `cache_control` の指定が必要。追加料金で 1 時間保持も選べる |
| [OpenAI](https://platform.openai.com/docs/guides/prompt-caching)                  | 最低 30 分（GPT-5.6 以降のデフォルト）                       | 対応モデルでデフォルト有効                                  |
| [DeepSeek](https://api-docs.deepseek.com/guides/kv_cache)                         | 通常、数時間〜数日                                           | 全ユーザーで自動有効。大容量の SSD にも保存                 |
| [Gemini](https://ai.google.dev/gemini-api/docs/caching)                           | メモリ削除後、SSD に最大 12 時間保存する場合あり（Gemini 4） | Gemini 2.5 以降は暗黙的キャッシュがデフォルト有効           |

たとえば 10 分ほど間が空いて再開したとき、デフォルト 5 分の Anthropic はミスになるが、OpenAI（GPT-5.6 以降）や DeepSeek ならキャッシュが残ってヒットし得る。

### 3. 届く先

[OpenAI のドキュメント](https://platform.openai.com/docs/guides/prompt-caching) によると、キャッシュは個別のマシン上にあり、そのマシンにリクエストが届かないと再利用できない。振り分けはマシンの負荷や入力先頭部分のハッシュで決まるため、リクエストが多いと別マシンに振られて同じ入力でもミスになり得る（組織間・処理リージョン間でも共有されない）。

一方、DeepSeek は分散ファイルシステム [3FS](https://raw.githubusercontent.com/deepseek-ai/3FS/vnext/README.md) の 300 台のクラスターを共有の保存先にしている。また、[SGLang Router](https://github.com/sgl-project/sglang/blob/main/sgl-router/README.md) には、最も長く一致するプレフィックスを持つサーバーを優先する `cache_aware` の振り分け方もある。

### そのほかの細かい条件

- **保存の区切りと最小長**: 短い入力はキャッシュ対象外になることがある（OpenAI の GPT-5.6 以降は最小 1,024 トークン、Gemini 4 は最小 4,096 トークン）。DeepSeek は Sliding Window Attention の都合で、保存されたプレフィックス単位と完全に一致したときだけヒットする。
- **料金の仕組み**: DeepSeek のヒット単価は通常（ミス）より大幅に安く、`deepseek-flash` は 1/50、`deepseek-v4-pro` は 1/30（単価はピーク時に 2 倍、[DeepSeek: Models & Pricing](https://api-docs.deepseek.com/quick_start/pricing)）。一方、Anthropic（5 分保持で 1.25 倍、1 時間保持で 2 倍）や OpenAI の GPT-5.6 以降（1.25 倍）は、キャッシュへの書き込みが通常入力より高い。
- **ベストエフォート**: DeepSeek を含め、100% のヒットを保証する仕組みではない。同じ入力を続けて送っても、保存状況や振り分け次第でミスになることはある。

## 疑問になりやすい点

### DeepSeek だけが極端に高いのか

その前提は半分ずれている。エージェントが履歴の末尾に足していく形なら、どのプロバイダーでもヒット率は高くなりやすい。

DeepSeek が目立つのは、ディスク保存で数時間〜数日残ることと、全ユーザーで自動的に有効なことで、外れる場面が少ないからだ。さらにダッシュボードでヒット率が見えて、`deepseek-flash` ならヒット料金が 1/50 なので数字も目に入りやすい。なお、同じ条件で他社と比べた実測値は確認できていない。

### キャッシュはどこに残り、なぜ長く残せるのか

DeepSeek ではキャッシュは利用者の PC ではなく、サーバー側の SSD に残る。クライアントは毎回、会話のメッセージを全部送り直している（[DeepSeek: Your First API Call](https://api-docs.deepseek.com/)）。

保存先は分散ファイルシステム [3FS](https://raw.githubusercontent.com/deepseek-ai/3FS/vnext/README.md) で、2026 年 12 月公開の資料によると、本番の 300 台クラスターに約 100 PiB の KV キャッシュがあり、読み出し時間の中央値は 14.7 ms（DeepSeek 自身の社内計測）。

長く残せるのは、SSD が GPU メモリより大容量で安価なことに加えて、DeepSeek が MLA（Multi-head Latent Attention）で KV キャッシュを潜在ベクトルに圧縮し、サイズを小さくしているためだ。[DeepSeek-V2 論文](https://arxiv.org/abs/2405.04434) では前モデルの DeepSeek 67B に比べて KV キャッシュを 93.3% 削減したと報告しており、安価なディスクへの保存が可能になったと説明している（[DeepSeek: Context Caching on Disk](https://www.deepseek.com/en/news/context-caching/)）。保存済みの KV を読み込むだけなので、長い入力を prefill し直すより速く済む。

### KV は prefill と decode のどちらで使うのか

1 回のリクエストでは、prefill で入力全体の KV を作り、decode でその KV を読みながら生成したトークンの KV を追加していく（[SGLang: HiCache System Design](https://docs.sglang.io/advanced_features/hicache_design.html)）。プロンプトキャッシュはこの KV をリクエストをまたいで再利用するので、2 回目以降は共通部分の prefill を省き、追加分だけを計算すれば済む。

### 他社プロバイダー経由で DeepSeek を使ってもヒット率が高いのはなぜか

エージェントが送るプロンプトの形は、使うプロバイダーが変わっても同じだ。また、オープンソースの推論エンジンでも、vLLM の V1 は prefix caching がデフォルトで有効で（[vLLM: CacheConfig](https://docs.vllm.ai/en/stable/api/vllm/config/cache.html)）、SGLang の RadixAttention もデフォルトで有効になっている（止めるには `--disable-radix-cache` を指定する。[SGLang memory settings](https://github.com/sgl-project/sglang/blob/main/python/sglang/srt/arg_groups/fields/memory.py)）。

ただし、各プロバイダーが本番環境で実際にどの推論エンジンを使っているかは未確認。

### 会話の途中で effort を変えるとキャッシュは外れるか

以前は、リクエスト全体の thinking や effort 設定を変えるとキャッシュが外れるのが普通だった。Anthropic では thinking 設定を変えるとメッセージ部分のキャッシュが無効になり（`output_config.effort` の変更でも無効になることがある。[Anthropic: Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)）、Gemini 4 では `thinking_level` がリクエストの先頭に並ぶため、途中で変えるとプロンプトの先頭部分が 100% 無効になるとドキュメントに書かれている（[Gemini API: Context caching](https://ai.google.dev/gemini-api/docs/caching)）。

一方で 2026 年 9 月に、キャッシュを残したまま途中で effort を変える仕組みが相次いで出た。Anthropic は `messages` の中に effort 指定の `system` メッセージを入れるベータ機能（2026-09-01、[changelog](https://claude.com/changelog/mid-conversation-effort-and-system-context) / [effort-per-message](https://platform.claude.com/docs/en/build-with-claude/effort-per-message)）、OpenAI は GPT-6 以降向けの `configuration_update`（2026-09-22、[Better prompt caching for GPT-6](https://openai.com/index/better-prompt-caching-for-gpt-6/) / [reasoning guide](https://developers.openai.com/api/docs/guides/reasoning)）を公開している。どちらもリクエスト全体の設定は変えず、会話履歴の後ろ側に変更を差し込むことで先頭の一致を保つ設計だ。

Claude Code、Codex、OpenCode、pi といったエージェントは対応モデルではすでにこの方式を使っている。ただ、機能がまだ新しく対応モデルや接続経路（Vertex や ChatGPT サブスク共有など）に制限があること、プロバイダーごとに仕様が違うこと、履歴の保存・再開・圧縮まわりの実装が重いこともあり、どこでも使える状態にはなっていない（Claude Code の対応条件は [Claude Code: Prompt caching](https://code.claude.com/docs/en/prompt-caching) を参照）。

なお、DeepSeek で `reasoning_effort` や `thinking.type` を途中で変えたときにキャッシュが外れるか、途中変更用の仕組みがあるかは公式ドキュメントに記載がなく未確認（[DeepSeek: Thinking Mode](https://api-docs.deepseek.com/guides/thinking_mode/)）。pi 1.6.0 のモデル定義でも、DeepSeek 系には途中変更の対応フラグが付いていない。

## 見落としやすい点

- **長いリクエストの影響が大きい**: ヒット率はトークン数の合計で計算するため、10 万トークンのリクエストが 1 回ヒットすると、短いリクエストが何回ミスしても全体の数字は下がりにくい（[OpenAI: Prompt caching](https://platform.openai.com/docs/guides/prompt-caching)）。
- **出力は別料金**: キャッシュヒットするのは入力だけ。出力（`completion_tokens`）はヒット率の計算に入らず、通常の出力料金がかかる（[DeepSeek: Create Chat Completion](https://api-docs.deepseek.com/api/create-chat-completion)、[Models & Pricing](https://api-docs.deepseek.com/quick_start/pricing)）。
- **保存済みの回答が返るわけではない**: ヒットしても出力は毎回計算して生成し直す（[DeepSeek: Context Caching](https://api-docs.deepseek.com/guides/kv_cache)）。
- **新しく足した末尾はミスになる**: 再利用できるのは前回までに保存された部分だけ。

## 参考資料

- [KVキャッシュを完全に理解する](https://zenn.dev/sre_holdings/articles/f15290860986ad)
- [DeepSeek: Context Caching](https://api-docs.deepseek.com/guides/kv_cache)
- [DeepSeek: Create Chat Completion](https://api-docs.deepseek.com/api/create-chat-completion)
- [DeepSeek: Models & Pricing](https://api-docs.deepseek.com/quick_start/pricing)
- [DeepSeek: Your First API Call](https://api-docs.deepseek.com/)
- [DeepSeek: Thinking Mode](https://api-docs.deepseek.com/guides/thinking_mode/)
- [DeepSeek: Context Caching on Disk（2024 年 8 月）](https://www.deepseek.com/en/news/context-caching/)
- [DeepSeek: 3FS README (vnext)](https://raw.githubusercontent.com/deepseek-ai/3FS/vnext/README.md)
- [DeepSeek-V2 論文](https://arxiv.org/abs/2405.04434)
- [OpenAI: Prompt caching](https://platform.openai.com/docs/guides/prompt-caching)
- [OpenAI: Unrolling the Codex agent loop](https://openai.com/index/unrolling-the-codex-agent-loop/)
- [OpenAI: Better prompt caching for GPT-6](https://openai.com/index/better-prompt-caching-for-gpt-6/)
- [OpenAI: Reasoning guide](https://developers.openai.com/api/docs/guides/reasoning)
- [Anthropic: Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)
- [Anthropic: Lessons from building Claude Code (Prompt caching is everything)](https://claude.dev/blog/lessons-from-building-claude-code-prompt-caching-is-everything/)
- [Anthropic: Mid-conversation effort and system context](https://claude.com/changelog/mid-conversation-effort-and-system-context)
- [Anthropic: Effort per message](https://platform.claude.com/docs/en/build-with-claude/effort-per-message)
- [Claude Code: Prompt caching](https://code.claude.com/docs/en/prompt-caching)
- [Gemini API: Context caching](https://ai.google.dev/gemini-api/docs/caching)
- [SGLang: Efficiently Programming Large Language Models using SGLang](https://lmsys.org/blog/2024-01-17-sglang/)
- [SGLang: HiCache System Design](https://docs.sglang.io/advanced_features/hicache_design.html)
- [SGLang: Radix Cache Eviction Policies](https://docs.sglang.io/docs/advanced_features/radix_eviction_policy)
- [SGLang: memory settings](https://github.com/sgl-project/sglang/blob/main/python/sglang/srt/arg_groups/fields/memory.py)
- [SGLang Router](https://github.com/sgl-project/sglang/blob/main/sgl-router/README.md)
- [vLLM: Automatic Prefix Caching](https://github.com/vllm-project/vllm/blob/main/docs/design/prefix_caching.md)
- [vLLM: CacheConfig](https://docs.vllm.ai/en/stable/api/vllm/config/cache.html)
