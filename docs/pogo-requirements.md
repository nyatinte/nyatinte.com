# `/pogo` ポゴホッピング PoC

_Pogostuck: Rage With Your Friends_（開発者 Superku / Hendrik Felix Pohl、2019-02-28、Steam app 688130）の公開情報を根拠に、`/pogo` 向けの最小 PoC を定義する。検証済みの主張は `verification.md` の ID（`A..`）と URL を付け、公開情報に無い数式・定数・補完は「仮定」とし、`src/lib/pogo/constants.ts` の定数名へ結ぶ。

## 事実

### 元ゲーム（出典あり）

- ブーストは空中で回転し、ジャンプを押し続けたまま着地して出す。成立に必要な回転は 285°（A01: https://steamcommunity.com/app/688130/discussions/0/2948124408713778310/ 、https://steamcommunity.com/app/688130/discussions/0/2788242183271372329/ 、https://steamcommunity.com/app/688130/discussions/0/1642041886379797100/ ）。着地前にジャンプを離すか、先端以外が地形に触れるとブーストは失われる（A02: https://steamcommunity.com/app/688130/discussions/0/1642041886379797100/ 、https://steamcommunity.com/app/688130/discussions/0/2788242183271372329/ ）。
- 落下が深いほど接地時間が長く、次の hop の狙いを合わせる余裕が増える（A18: https://steamcommunity.com/app/688130/discussions/0/2788242183271372329/ ）。ジャンプを押し続けると高く跳び、早く離すと短い hop になる（A19: https://steamcommunity.com/app/688130/discussions/0/2788242183271372329/ 、https://steamcommunity.com/sharedfiles/filedetails/?id=3323449872 、https://note.com/retsu_teno/n/nd7518b0df608 ）。高所から落ちても着地前にジャンプを離すと反発高度の大半を失う（A21: https://www.reddit.com/r/PogoStuck/comments/1wclylp/a_big_list_of_cool_pogostuck_stuff_i_found/ 、https://steamcommunity.com/app/688130/discussions/0/2788242183271372329/ ）。
- 回転はジャンプ開始から始められる（A24: https://note.com/km_now_/n/n7ac8757ffb71 、https://steamcommunity.com/app/688130/discussions/0/2948124408713778310/ ）。回転角速度が徐々に上がり、60fps で 2〜3°/frame（約 120〜180°/s）に収束し、36 フレーム以上かけて最大付近に達するという単一コミュニティ測定があるが、筆者自身が精度は悪いと注記している（A23 / 低信頼: https://note.com/km_now_/n/n7ac8757ffb71 ）。平地の押し切りブースト hop の接地が 29 フレーム（60fps 基準、約 483ms）という同記事の測定もある（低信頼、impl-brief M11: https://note.com/km_now_/n/n7ac8757ffb71 ）。
- 斜面では地形の法線がプレイヤーを押す。数値は公開されていない（A15: https://steamcommunity.com/app/688130/discussions/0/4260919351473575452/ ）。
- 当たり判定は先端と頭・胴体の 2 ゾーンで、先端以外が触れるとブーストを失う（A02、A27: https://steamcommunity.com/app/688130/discussions/0/1642041886379797100/ 、https://note.com/retsu_teno/n/nd7518b0df608 、https://steamcommunity.com/sharedfiles/filedetails/?id=3323449872 ）。体が段差に当たると運動量を失う（A27、A29 一部: https://steamcommunity.com/sharedfiles/filedetails/?id=3323449872 、https://en.namu.wiki/w/Pogostuck:%20Rage%20With%20Your%20Friends/%EC%8A%A4%ED%94%BC%EB%93%9C%EB%9F%B0 、https://steamcommunity.com/app/688130/discussions/0/1642041886379797100/ ）。
- コミュニティの高さ一覧では、体高約 1.5m（A09: https://www.reddit.com/r/PogoStuck/comments/1wclylp/a_big_list_of_cool_pogostuck_stuff_i_found/ ）に対して base 5m（90BP）、boost 7m（120BP）などとされる（A05: https://www.reddit.com/r/PogoStuck/comments/1wclylp/a_big_list_of_cool_pogostuck_stuff_i_found/ 、https://steamcommunity.com/app/688130/discussions/0/2149846913185253501/ ）。開発者発言ではなく、低〜中程度の信頼度のコミュニティ測定である。
- エンジンは 3D Gamestudio A8 で、2D 衝突はカスタム実装である。内部 tick の公式値は非公開である（既存の出典 9）。

### この PoC の実装

- 経路は `/pogo`。見た目は DOM と SVG。物理は Rapier 2D（`@dimforge/rapier2d` 0.21.0）。WASM は別ファイルとし、`/pogo` でのみ動的 import する。CSP の `'wasm-unsafe-eval'` も `/pogo` に限る。
- 胴体とスティックは別剛体で、プリズマティック・ジョイントの位置モーターをばねにする。
- 物理は 120Hz 固定ステップ（`FIXED_STEP_HZ`）。1 フレームの取り込みは最大 50ms、ステップは最大 8。描画は直近 2 姿勢を短い弧で補間する。ステージは Y 下向き・ピクセル、Rapier は Y 上向き・メートル（`PIXELS_PER_METER = 100`）。
- 発射速度は `computeLaunchSpeedPxPerSec`。無チャージ・チャージ・ブーストの床はそれぞれ `UNCHARGED_APEX_PX`（88px、体高の 2 倍）、`CHARGED_APEX_PX`（約 146.7px、体高の 5/1.5 倍）、`BOOST_APEX_PX`（約 205px、体高の 7/1.5 倍）。チャージ 5/1.5 とブースト 7/1.5 はコミュニティの base 5m / boost 7m と体高 1.5m に一致させて固定する（A05、A09、低〜中程度の信頼度）。無チャージ 2 は base より低いまま保つ（A21 の「離すと大きく失う」と整合）。床を超える衝撃の余りは、仮定の `IMPACT_SURPLUS_GAIN = 0.85` と `IMPACT_SURPLUS_EXPONENT = 0.85` で上乗せする。
- 発射方向は `computeLaunchDirection`。`normalize(stickAxis + SLOPE_NORMAL_PUSH_WEIGHT * (contactNormal - worldUp))` とし、`SLOPE_NORMAL_PUSH_WEIGHT = 0.15` は A15 の定性情報（法線が斜面で押す）を本実装向けに数値化した独自の仮定値で、ゲームの数値ではない。`worldUp` は Rapier の `(0, 1)`。平地では `contactNormal - worldUp` が 0 になり、従来と同一の stickAxis 発射になる。有効な接触は先端のみ（A02）。
- 接地時間は `GROUND_CONTACT_BASE_MS = 300`、`GROUND_CONTACT_MAX_MS = 480` を既定とし、落下速度に応じて `GROUND_CONTACT_FALL_MS_PER_100_PX_PER_SEC = 12` ms/（100px/s）で延ばして上限で切る。落下が深いほど長くなる挙動は A18 に合わせ、300/480 は低信頼のコミュニティ測定（A23 / impl-brief M11 の 29 フレーム ≒ 483ms）を参考にした仮定で、ゲームの値ではない。Space 長押しで接地時間が延びる処理は入れない（A20 は未確認）。
- 回転は `ROTATION_MAX_DEG_PER_SEC = 352`、`ROTATION_RAMP_SEC = 0.4`、`ROTATION_ACCEL_DEG_PER_SEC2 = 352 / 0.4 = 880` を既定とする。`BOOST_ROTATION_DEGREES = 285` は変更しない（A01）。回転はジャンプ開始から入力を始め、接地時間を含めて回転が進む（A24）。平地チャージ hop の 1 周期（接地 383.33ms + 滞空 858.33ms = 1241.67ms）で 285° に 15% の時間余裕を取るには `t285 <= 1055.42ms` が必要で、実シミュレーションの整数走査では 351°/s が 1058.33ms（余裕 14.77%）で不合格、352°/s が 1050.00ms（余裕 15.44%）で最小の合格値だった。低信頼測定の 120〜180°/s と検討範囲 120〜240°/s は、0.4s の立ち上がりでは 240°/s でも 285° に届かず（t285 1350ms > T_avail 1241.67ms）、15% 余裕を満たせないため、要件の時間余裕を優先して 352°/s を独自の導出値として選ぶ。352°/s と 0.4s はゲームの確定値ではない。
- 圧縮の下限は、胴体が床に埋まらないよう `SAFE_MIN_JOINT_LENGTH_PX = 24`（幾何上の接触 17px に余裕 7px）。`MAX_COMPRESSION_PX = 22`。1 ステップでジョイント下限を突き抜けないよう、`cycle.ts` で閉じ速度を制限する。
- 失敗着地（先端以外、または先端の角度超過）は "Ouch"。体ヒットは運動量とブーストを失い（A02、A27、A29 一部）、既定では体ヒットの反発を 0 にする。`TIP_ALIGN_MAX_ANGLE_DEG = 50` と `OUCH_*` の値は本実装独自の仮定で、ゲームの数値ではない。操作はロックせず、自動では起き上がらない。強制ボンク面や壁密着時の回転ロックは入れない（A30 は壁隣接時の回転不能が意図的という一部確認のみ）。
- ステージは閉じた 1 つの塗りつぶし地形で、右上へ進む。落ち穴はなく、見た目の落下回数と赤いキルラインは出さない。境界の外へ出たときのリスポーン用にキルプレーンの判定だけ残す。`R` と「スタートへ戻す」は手動リスポーンで、落下としては数えない。
- 背景はビューポート固定の CSS / SVG で、ホームページと同じ空と遠い氷のトークンを使う。`prefers-reduced-motion: reduce` では雲のアニメーションを止める。
- 入力は `A` / `D` で回転、`Space` でチャージ、`W` / `S` と矢印でカメラパン、`R` でスタートへ戻る。粗いポインタでは画面上に「左」「右」「ジャンプ」を出し、サイトナビの直上に置く。そのときカメラは下端に 160px の余白を取る。
- `?tune=1` または `?debug=1` でチューニングパネルが開く。変更は `setTune` / `mergeTune` で、触ったキーだけを保持する。接地時間の基本・上限、回転の最大速度・加速度、斜面法線の押し、着地の角度上限もパネルから変更できる。

### hop の実測

`pnpm exec vp test --run src/lib/pogo`、平らな足場、120Hz 固定ステップ。到達高は接地時の胴体中心から飛行中の最高点までの差。乱数を使わないため、同じ条件では同じ値になる。

| 条件                           | 実測                       | 目標（仮定） |
| ------------------------------ | -------------------------- | ------------ |
| 無チャージ自動バウンド         | 87.4px                     | 88px         |
| 押し切りチャージ               | 145.9–146.3px              | 146.7px      |
| チャージ 3 ステップで離す      | 107.4px                    | 押し切り未満 |
| 30/60/120/144Hz の無チャージ差 | 0.3px 未満                 | 数 px 以内   |
| 800px 落下後の hop             | 472 → 313 → 229 → … → 87px | 床へ減衰     |
| 接地中の先端 x 変位（A/D）     | 0.08px                     | 実質 0       |

平地の接地時間は、無落下の平地で約 300ms（`GROUND_CONTACT_BASE_MS`）、深い落下で上限 480ms へ延びる。平地チャージ hop の回転は、既定値で 285° 到達に 1050ms（15.44% の余裕）を要する。

ステージ各区間の段差はチャージ hop の上限（約 146.7px）から 16px の余裕に収まる。踏破は本番地形を使った headless 入力で確認する。

### 仮定の定数

公式の数値式は非公開である。初期値はすべて仮定で、`src/lib/pogo/constants.ts` が正本である。

| 定数名                                                    | 値                       | 説明                                                                      |
| --------------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------- |
| `FIXED_STEP_HZ`                                           | `120`                    | 物理の固定ステップ周波数                                                  |
| `MAX_FRAME_DT_MS`                                         | `50`                     | 1 フレームで取り込む最大経過時間（ms）                                    |
| `MAX_PHYSICS_STEPS_PER_FRAME`                             | `8`                      | 1 フレームの物理ステップ上限                                              |
| `PIXELS_PER_METER`                                        | `100`                    | ステージ px と Rapier メートルの比                                        |
| `GRAVITY_M_PER_SEC2`                                      | `16`                     | 重力（m/s²）。1600px/s² に相当                                            |
| `PLAYER_WIDTH` / `PLAYER_HEIGHT`                          | `18` / `44`              | 胴体の当たり判定（px）。コミュニティの体高 1.5m に `PLAYER_HEIGHT` を対応 |
| `BODY_TO_TIP_PX`                                          | `46`                     | 自然長での胴体中心と先端中心の距離（px）                                  |
| `TIP_RADIUS`                                              | `5`                      | 先端円の半径（px）                                                        |
| `TORSO_MASS_KG` / `STICK_MASS_KG`                         | `1` / `0.15`             | 質量（kg）                                                                |
| `BODY_FRICTION` / `TIP_FRICTION`                          | `0.45` / `0.05`          | 摩擦                                                                      |
| `SAFE_MIN_JOINT_LENGTH_PX`                                | `24`                     | ジョイント長の下限（px）                                                  |
| `MAX_COMPRESSION_PX`                                      | `22`                     | 圧縮上限（px）                                                            |
| `UNCHARGED_APEX_PX` / `CHARGED_APEX_PX` / `BOOST_APEX_PX` | `88` / `≈146.7` / `≈205` | 各 hop の到達高の床（px）。体高比 2 / 5/1.5 / 7/1.5                       |
| `IMPACT_SURPLUS_GAIN` / `IMPACT_SURPLUS_EXPONENT`         | `0.85` / `0.85`          | 衝撃余りの上乗せ                                                          |
| `JUMP_PRE_LANDING_BUFFER_MS`                              | `120`                    | 着地前のジャンプ入力猶予（ms）                                            |
| `CHARGE_FULL_MS`                                          | `45`                     | フルチャージまでの時間（ms）                                              |
| `GROUND_CONTACT_BASE_MS`                                  | `300`                    | 平地の接地時間の基準（ms、低信頼ブロック・仮定）                          |
| `GROUND_CONTACT_MAX_MS`                                   | `480`                    | 接地時間の上限（ms、低信頼ブロック・仮定）                                |
| `GROUND_CONTACT_FALL_MS_PER_100_PX_PER_SEC`               | `12`                     | 落下速度 100px/s あたりの接地延長（ms、仮定）                             |
| `ROTATION_MAX_DEG_PER_SEC`                                | `352`                    | 回転の最大角速度（低信頼ブロック・要件から導出した仮定）                  |
| `ROTATION_RAMP_SEC`                                       | `0.4`                    | 最大角速度までの立ち上がり時間（s、低信頼ブロック・仮定）                 |
| `ROTATION_ACCEL_DEG_PER_SEC2`                             | `880`                    | `ROTATION_MAX_DEG_PER_SEC / ROTATION_RAMP_SEC`                            |
| `ROTATION_RELEASE_DECEL_DEG_PER_SEC2`                     | `4000`                   | 離鍵時の減速度                                                            |
| `BOUNCE_ANGULAR_KEEP`                                     | `0.7`                    | バウンド時に残すスピンの割合                                              |
| `BOOST_ROTATION_DEGREES`                                  | `285`                    | ブースト成立角（A01 の出典あり。値そのものは出典あり）                    |
| `SLOPE_NORMAL_PUSH_WEIGHT`                                | `0.15`                   | 斜面法線の押しの重み（A15 は定性のみ。本実装独自の仮定）                  |
| `TIP_ALIGN_MAX_ANGLE_DEG`                                 | `50`                     | クリーン着地とみなす最大角度（本実装独自の仮定）                          |
| `OUCH_BODY_LINEAR_KEEP`                                   | `0.05`                   | 体ヒット後に残す線形速度の割合（独自の仮定）                              |
| `OUCH_BODY_RESTITUTION`                                   | `0`                      | 体ヒットの反発（A27/A29 の定性に合わせた仮定）                            |
| `OUCH_GLANCING_LINEAR_KEEP`                               | `0.3`                    | かすり着地で残す線形速度の割合（独自の仮定）                              |
| `KILL_PLANE_MARGIN`                                       | `80`                     | ステージ境界の外でリスポーンする余白（px）                                |
| `CAMERA_PAN_SPEED` / `CAMERA_PAN_LIMIT`                   | `420` / `320`            | 手動カメラパン                                                            |

`src/lib/pogo/constants.ts` では、低信頼のコミュニティ測定（A23 / impl-brief M11）に対応する `GROUND_CONTACT_BASE_MS`、`GROUND_CONTACT_MAX_MS`、`ROTATION_MAX_DEG_PER_SEC`、`ROTATION_RAMP_SEC`、`ROTATION_ACCEL_DEG_PER_SEC2` を 1 つの連続したブロックにまとめている。これらはゲームの確定値ではなく、単一のコミュニティ測定を参考にした仮定である。

ばね剛性・減衰、接地時間の伸ばし方、先端ピボットの力と角度上限、`TIP_ALIGN_MAX_ANGLE_DEG`、`OUCH_*` も仮定で、同ファイルに置く。

### 除外した未確認の機構

- 発射ベクトル `v = 0.8125*d + 0.1875*n` と 0.1875 の法線係数は出典が無く、A13 / A14 / A16 で誤りまたは未確認とされたため実装しない。
- Space 長押しで接地時間が延びる処理は A20 が未確認のため入れない。
- 強制ボンク面と壁密着時の回転ロックは入れない（A28 一部、A30 一部のみ確認）。

### アーキテクチャ

物理は `simulate.ts`（アキュムレータ・補間・スナップショット）、`cycle.ts`（固定ステップ）、`contact.ts`（接地・ピボット・失敗着地）、`rapier-world.ts`（剛体・ジョイント・地形）に閉じる。チャージ・発射・ブースト・着地分類・回転は純粋関数として分け、テストする。描画は DOM と SVG のみである。

### スコープ外

- エモート（`E`）とスケートモード
- 連続ブーストでジャンプ力が段階的に増えること（A05 はコミュニティ測定のみで、専用ロジックは置かない）
- 横向き着地を繰り返す技（egg jump、A06）
- グローバルナビゲーションと `/sitemap.xml` への `/pogo` 登録

## 出典

### 公式・開発者

1. Steam ストア「About This Game」: https://store.steampowered.com/app/688130/Pogostuck_Rage_With_Your_Friends/
2. 公式サイト: https://www.pogostuck.com/
3. 開発者 Superku、2020-09-02（ブースト取消、A01 / A02 / A24）: https://steamcommunity.com/app/688130/discussions/0/2948124408713778310/
4. 開発者 Superku、2020-07-15（hop、チャージ、ブースト、接地時間、A01 / A02 / A18）: https://steamcommunity.com/app/688130/discussions/0/2788242183271372329/
5. 開発者 Superku、2019-07-06（先端以外の接触でブーストを失う、A01 / A02 / A27 / A29）: https://steamcommunity.com/app/688130/discussions/0/1642041886379797100/
6. 開発者 Superku、2019-07-22: https://steamcommunity.com/app/688130/discussions/0/1643169167159043608/
7. 開発者 Superku、2019-03-04（アナログ入力から回転速度への写像）: https://steamcommunity.com/app/688130/discussions/0/1842440600615114556/
8. 開発者 Superku、2020-03-27（ジャンプ力は衝突速度が主、A05）: https://steamcommunity.com/app/688130/discussions/0/2149846913185253501/
9. 開発者 Superku、2022-12-21（3D Gamestudio A8 とカスタム 2D 衝突）: https://steamcommunity.com/app/688130/discussions/1/3722819643253374346/
10. 開発者 Superku、2020-07-19（斜面の法線が押す、A15）: https://steamcommunity.com/app/688130/discussions/0/4260919351473575452/
11. 開発者 Superku、Patch 14 告知（壁隣接時の回転不能は仕様、A30 一部）: https://steamcommunity.com/games/688130/announcements/detail/4828375451929504612

### コミュニティ

10. レツ「これからPogostuckを始める方の為の基礎知識」（2020-10-09、A27）: https://note.com/retsu_teno/n/nd7518b0df608
11. アンブラルたかし（2026-09-15）: https://note.com/umbraltakashi/n/n8b898b54c6ab
12. NamuWiki: https://en.namu.wiki/w/Pogostuck:%20Rage%20With%20Your%20Friends
13. Steam ガイド「Beating map 1」（k3llyapplebee、A27 / A29）: https://steamcommunity.com/sharedfiles/filedetails/?id=3323449872
14. Speedrun.com: https://www.speedrun.com/pogostuck
15. コミュニティ投稿 kakitsubata（2019-07-21、出典 6 と同じスレッド）: https://steamcommunity.com/app/688130/discussions/0/1643169167159043608/
16. Reddit r/PogoStuck、u/Dracibatic（2022-02-01、非公式のコミュニティ測定）: https://www.reddit.com/r/PogoStuck/comments/shtkev/a_small_list_of_pogostuck_stuff_i_found_neat/
17. Reddit r/PogoStuck、u/Willing-Loan-1700（2026-09-10、出典 16 の再掲に見える非公式測定、A05 / A09 / A21）: https://www.reddit.com/r/PogoStuck/comments/1wclylp/a_big_list_of_cool_pogostuck_stuff_i_found/
18. Reddit r/PogoStuck、u/realSuperglue（2021-04-13。開発者本人かは確認できない）: https://www.reddit.com/r/PogoStuck/comments/m5mm0o/how_does_one_use_the_double_jump/
19. NamuWiki Speedrun 記事（Head bonk の呼称、A29）: https://en.namu.wiki/w/Pogostuck:%20Rage%20With%20Your%20Friends/%EC%8A%A4%ED%94%BC%EB%93%9C%EB%9F%B0
20. わさわさ_GNZS「アナログスティックで Pogostuck を遊ぶときに意識すること」（更新 2026-02-08）: https://note.com/wasawasazeus/n/n82d9928192de
21. k「ブースト早溜めについて」（単一コミュニティ測定、低信頼、A23 / A24 / impl-brief M11）: https://note.com/km_now_/n/n7ac8757ffb71

出典 17 にはジャンプ力の式 `pow(vec_length(speed), 0.925)*1.65` が引用されているが、開発者本人の投稿かは確認できず、単位も不明なため採用しない（A04）。出典 17 の base 5m / boost 7m / 体高 1.5m は低〜中程度の信頼度のコミュニティ測定として hop 高の仮定に使う（A05 / A09）。出典 22 の回転 2〜3°/frame と接地 29 フレームは単一コミュニティ測定かつ筆者が精度に留保を付けており、ゲームの確定値ではない（A23 / M11）。出典 20 の「最大回転のおよそ 0.18 秒」は入力の先行目安に関する記述で、回転モデルの目標値ではない（A23）。

ばね・スライダ・先端ピボットの公式記述、着地バッファの公式ミリ秒、接地摩擦の公式数値、体ヒットの反射式は、上記の範囲では見つからない。一般的なポゴ力学や汎用の jump buffer 解説は、本家の出典にしない。

## 調査方法

- 公式ストア、公式サイト、開発者 Superku の Steam スレッド、コミュニティの解説（note、Steam ガイド、Reddit、NamuWiki、Speedrun.com）を読む。開発者の発言とコミュニティ観測を分け、数値や式が無い項目は仮定として定数へ置く。各主張は `verification.md` の ID で確認する。
- 到達高や落下後の減衰など、仮定の目標は固定 120Hz の headless シミュレーションと `src/lib/pogo` のテストで測る。測定条件と目標は「事実」の表に書く。接地時間と回転の時間余裕も実シミュレーションのテスト（`contact-time.test.ts`、`rotation-behavior.test.ts`）で確認する。
- ステージ各区間がチャージ hop の高さで届くことは、本番地形を使う headless の入力系列（`src/routes/pogo/stage-traverse.test.ts`）で確認する。
- 画面の確認は、ビルド済み Worker をローカルで起動し、Playwright でデスクトップとスマートフォン幅を撮る。プレビュー URL の Cloudflare Access は外さない。
