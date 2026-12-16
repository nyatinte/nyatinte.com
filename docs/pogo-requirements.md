# `/pogo` ポゴホッピング PoC

_Pogostuck: Rage With Your Friends_（開発者 Superku / Hendrik Felix Pohl、2019-02-28、Steam app 688130）の公開情報をまとめた元レポート『Pogostuck 完全挙動解析レポート — 3DGS A8 物理・法線・ボンク・内部仕様』（以下「原レポート」）を仕様の正本とし、`/pogo` 向けの最小 PoC を定義する。原レポート内で数値や記述が食い違う場合は、数式・実測から算出できる値を優先し、差異を「原レポート内の矛盾と採用値」に記録する。定数の正本は `src/lib/pogo/constants.ts`。

## 原レポートの節と対応（R1..R7）

| ID                    | 原レポートの節（日本語表題）                                                                                                                   | 本 PoC での実装                                                                                                                                                                |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R1 射出角             | 「射出角は「機体軸 81.25% ＋ 地形法線 18.75%」で決まり、接地中も微調整が効く」                                                                 | `computeLaunchDirection` が機体軸と接触面法線を 0.8125 : 0.1875 で合成する                                                                                                     |
| R2 ブースト発動角     | 「285° ブースト発動の実質回転閾値（720°モードは 645° ＝ 360°＋285°）」                                                                         | `boost.ts` が接地中と空中の回転を蓄積し 285° でブーストを発動、解除・消費を扱う                                                                                                |
| R3 非線形ブースト数式 | 「非線形ブースト数式と 4G 重力・エッグジャンプの物理的根拠」の BP 数式・到達高表                                                               | `launch.ts` が `pow(vec_length(speed), 0.925) * 1.65` と BP 到達高表から発射速度を決める                                                                                       |
| R4 4G重力             | 「非線形ブースト数式と 4G 重力・エッグジャンプの物理的根拠」の身長約 1.5m・57m 落下約 1.7 秒・重力約 39.45m/s²                                 | `REPORT_GRAVITY_M_PER_SEC2` を 57m/1.7s から計算し、体高 1.5m を 44px に対応させる                                                                                             |
| R5 接地圧縮フェーズ   | 「接地中の微調整と「巻き込み着地」「先行回転」」「Space 保持と接地時間・ボンク感度のトレードオフ」                                             | `contact.ts` / `charge.ts` が 300ms 基準の接地圧縮、A/D 微調整、落下速度スケーリングを扱う（Space 保持による延長なし）                                                         |
| R6 回転慣性           | 「キーボード vs アナログスティックと回転慣性」                                                                                                 | `rotation.ts` が 0.18 秒の立ち上がり、離鍵後と逆入力の慣性、最大角速度を扱う                                                                                                   |
| R7 ボンク             | 「部位別ヒットボックスと失敗着地（ボンク・滑走・クリッピング）の境界条件」「運動量ゼロ化と反発（リコイル）」「スティックロックとクリッピング」 | `landing.ts` / `contact.ts` / `rotation.ts` が体ヒット・浅すぎる先端着地・速度クランプ・640°/s回転・250msスタン・500msジャンプロック・急斜面ペナルティ・スティックロックを扱う |

## 採用仕様（S1–S4）

- S1 接地・ジャンプ: 射出方向は床・斜面・壁・天井で共通に `v_out = normalize(0.8125 d + 0.1875 n)`。45°斜面で垂直の機体軸は約 8.0° 法線側へ押される。先端接触は短い圧縮フェーズを経て自動バウンスし、Space 保持による接地延長や接地中の追加チャージ待ちはしない。接地時間は基準 300ms、落下速度で 12ms/(100px/s) 延長、上限 600ms（`GROUND_CONTACT_BASE_MS = 300`、`GROUND_CONTACT_MAX_MS = 600`）。空中のみ軸別の線形空気抵抗 `dv/dt = g - k v`（`AIR_DRAG_X_PER_SEC = 0.4`、`AIR_DRAG_Y_PER_SEC = 0.2`）を加え、発射速度は垂直抵抗込みの到達高 `h = v0/k - (g/k²) ln(1 + k v0/g)`（`k = AIR_DRAG_Y_PER_SEC`）を数値逆算して BP 到達高表 5/7/10/11/35/57m を満たす。壁・天井へのスティックロックは進行方向が壁へ向かう `v · n < 0` のときだけ角速度を 0 にし、離脱・平行時はロックしない。
- S2 ボンク: 当たり判定は先端（有効）と頭・胴体（失敗）の 2 ゾーン。体ヒットと浅すぎる先端着地（50° 超、急斜面 35° 以上かつチャージ時は 40° 超）はボンクになり、水平速度を `0.5` 倍にして `±BONK_VX_MAX_M_PER_SEC` でクランプし、垂直速度を 0 にする（Lite-C 逆解析 2026-12-16、上限は報告スケール `9.0m/s` を `REPORT_PX_PER_M / PIXELS_PER_METER` で Rapier スケールへ換算した `2.64m/s`）。回転は接触点と胴体中心の差分×接触法線の符号（0 なら現在の角速度と逆符号）に従う `640°/s` に置き換える（`BONK_SPIN_DEG_PER_SEC`、Lite-C の `40〜65°/tick` の下限 `40°/tick × 16`、選択値 / chosen）。ブースト状態は保持し、落下復元はリセットする。ボンク後 `250ms` は通常の接地処理を飛ばし（`BONK_STUNNED_MS`、4 tick）、`500ms` はスプリング発射を止める（`BONK_JUMP_LOCK_MS`、8 tick）。旧 `OUCH_*` 4 定数と法線/接線反発・部位別スピン・スプリングロック定数は撤去した。
- S3 回転: 最大 600°/s（選択値 / chosen）まで 0.18 秒で加速し、離鍵後は 2000°/s²（選択値 / chosen）で慣性減速する（最大からの惰走は 0.30 秒・約 90°）。逆入力はまず 2000°/s² で 0 まで制動してから 0.18 秒で逆方向へ加速する（+600 → -600 は 0.30 + 0.18 = 0.48 秒）。角速度を 0 にするのは壁・天井へ向かう速度でのスティックロックだけで、胴体接地後の先端着地リセットや入力なしによるゼロ化は行わない。接地中の回転が壁へ当たる場合は、そのステップの回転を適用せず前ステップの角度へ戻す（`c_rotate`）。
- S4 ブースト: 落下反発 `BP_fall = max(90, pow(|v_impact| × BP_SPEED_UNITS_PER_M_PER_SEC, 0.925) × 1.65)` と 285° ブーストのボーナス（単発 30、連続 45）を分離して加算し、`BP_total = min(300, BP_fall + bonus)` とする。`BP_SPEED_UNITS_PER_M_PER_SEC` は空気抵抗込み 75m 落下（着地速度 67.265m/s）で `BP_fall = 276`（無ブースト 49m）となるよう較正し、ブースト時は 300BP 上限（57m）に達する。ブーストは 285° 回転で準備状態になり画面に連続の火花パーティクルを出し、Space 保持の着地から離陸するときに消費・解除される。ブースト離陸時だけ `boostLaunchCount`（`data-boost-launch-count`）を 1 増やし、増加を検出して `BOOST_BURST_PARTICLE_COUNT`（12 粒）・`BOOST_BURST_DURATION_MS`（420ms）の単発バースト火花を出す（`prefers-reduced-motion: reduce` では動きを止める）。285° 到達後の逆回転では着地までブーストを維持する。平地 5/7/10/11/35/57m を実 Rapier シミュレーションで確認し、エッグジャンプは専用特殊処理を置かず合成速度からの創発のみとする。

## 原レポート内の矛盾と採用値

| 論点                    | 原レポートの記述                                                                                                                                      | 採用値                                                                                                     | 理由                                          |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| 45°斜面の法線押し出し角 | 図中は約 8.4°、同じ節の式は `0.8125 d + 0.1875 n`                                                                                                     | 式から `atan(0.1875 × sin45° / (0.8125 + 0.1875 × cos45°)) ≈ 7.99°` を採用し、テストは 8.0° ± 0.05° で確認 | 数式を優先（式が図の 8.4° と矛盾する）        |
| 重力加速度              | 約 4 倍（4 × 9.80665 ≈ 39.23m/s²）と約 39.45m/s² が併記                                                                                               | `2 × 57 / 1.7² = 39.446366...m/s²` を採用                                                                  | 57m 落下に 1.7 秒という実測値から導く式を優先 |
| 連続ブーストの BP       | 到達高表・グラフは 135BP（10m）、本文に「通常連続ブースト 7 回の約 130BP」                                                                            | 表の 135BP（10m）を `BP_APEX_TABLE_M` に採用し、`CONSECUTIVE_BOOST_BP_BONUS = 135 - 90 = 45`               | 表とグラフの数値を優先                        |
| 回転の立ち上がり時間    | 本文は「静止状態から最大付近に達するまで約 0.18 秒」、pack の単一コミュニティ測定は 60fps で 2〜3°/frame（約 120〜180°/s）・36 フレーム以上（低信頼） | 原レポートの 0.18 秒を `ROTATION_RAMP_SEC` に採用。pack 測定は低信頼値として記録する                       | 原レポートの記述を優先                        |

## 最大回転速度 600°/s の選択とスティックロック

1. 原レポートの最大回転速度は範囲 500〜700°/s（選択値）。本 PoC は 600°/s を採用し、`ROTATION_RAMP_SEC = 0.18`（レポート値）で 0 から 600°/s まで加速する。離鍵後の惰走は選択値 `ROTATION_RELEASE_DECEL_DEG_PER_SEC2 = 2000` で減速する。
2. `ROTATION_ACCEL_DEG_PER_SEC2 = 600 / 0.18 ≈ 3333.333°/s²`、`ROTATION_RELEASE_DECEL_DEG_PER_SEC2 = 2000°/s²`（選択値の直接値）。逆入力は現在の角速度と入力方向が逆符号のときまず解除減速率で 0 まで制動し、その後加速率で逆方向へ巻き上げる。120Hz 固定ステップでは 0 → 600°/s が 22 ステップ（183.33ms、0.18 秒 ±1 ステップ以内）、600 → 0°/s が 36 ステップ（300ms、離鍵後の回転は約 90°）、+600 → -600°/s の反転は 0.30 秒で 0 を通過し 58 ステップ（483.33ms、0.48 秒 ±1 ステップ以内）で到達する。
3. 角速度を 0 にするのは壁・天井のスティックロックのみ。胴体中心の速度と面法線の内積 `v · n < 0`（面へ向かう速度）のときだけ角速度を 0 にし、面へ押す回転入力を無視する。離脱（`> 0`）・平行（`≈ 0`）ではロックしない。胴体接地後の先端着地リセットや `inputDir === 0` によるゼロ化は行わない。
4. キーボードブースト列は 600°/s に再調整する。離陸 1691.67ms に対し回転開始を 120ms 前（1575.00ms）、離陸後 460ms まで保持し、回転開始から 575.00ms（2150.00ms）で `boostReady`、2675.00ms に左右とも着地角 ±2.4° でクリーン着地、3041.67ms にブースト離陸する。回転予算 1100.00ms に対する到達時間は 52.3% で余裕 47.7%（`R2 キーボードでブーストできる` テストで左右を確認）。

## 定数一覧（`src/lib/pogo/constants.ts` 全 84 定数）

出典区分は `レポート数式`（原レポートの数式から算出）、`レポート値`（原レポートに明記された値）、`pack計測・低信頼`（pack の単一コミュニティ測定など低信頼の計測由来）、`選択値 / chosen`（原レポートの範囲または未指定に対して本仕様・実装が選択した値）、`Lite-C 2026-12-16`（オーナー提供の Lite-C 逆解析値、1 tick = 1/16 s）を表す。仕様節は S1 接地・ジャンプ、S2 ボンク、S3 回転、S4 ブーストへの対応を示す。

| 定数名                                      | 値                                                     | 仕様節 | 出典区分          | 備考                                                                                                                     |
| ------------------------------------------- | ------------------------------------------------------ | ------ | ----------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `FIXED_STEP_HZ`                             | `120`                                                  | S1–S4  | 選択値 / chosen   | 物理の固定ステップ周波数。原レポートは内部tickを非公開                                                                   |
| `FIXED_STEP_MS`                             | `1000 / 120 ≈ 8.333`                                   | S1–S4  | 選択値 / chosen   | `1000 / FIXED_STEP_HZ`                                                                                                   |
| `FIXED_STEP_SEC`                            | `1 / 120 ≈ 0.008333`                                   | S1–S4  | 選択値 / chosen   | `1 / FIXED_STEP_HZ`                                                                                                      |
| `MAX_FRAME_DT_MS`                           | `50`                                                   | S1–S4  | 選択値 / chosen   | 1描画フレームで取り込む最大経過時間                                                                                      |
| `MAX_PHYSICS_STEPS_PER_FRAME`               | `8`                                                    | S1–S4  | 選択値 / chosen   | 1描画フレームの物理ステップ上限                                                                                          |
| `PIXELS_PER_METER`                          | `100`                                                  | S1–S4  | 選択値 / chosen   | ステージpxとRapierメートルの比。報告メートル換算の`REPORT_PX_PER_M`とは別                                                |
| `PLAYER_WIDTH`                              | `18`                                                   | S1–S4  | 選択値 / chosen   | 胴体コライダの幅px。原レポートは先端／頭・胴体の2ゾーン分離のみ規定                                                      |
| `PLAYER_HEIGHT`                             | `44`                                                   | S1–S4  | 選択値 / chosen   | 胴体の高さpx。原レポートの体高約1.5mを44pxへ割り当て                                                                     |
| `BODY_TO_TIP_PX`                            | `46`                                                   | S1–S4  | 選択値 / chosen   | 自然長での胴体中心と先端中心の距離px                                                                                     |
| `TIP_RADIUS`                                | `5`                                                    | S1–S4  | 選択値 / chosen   | 先端コライダの半径px                                                                                                     |
| `TORSO_MASS_KG`                             | `1`                                                    | S1–S4  | 選択値 / chosen   | 胴体の質量kg                                                                                                             |
| `STICK_MASS_KG`                             | `0.15`                                                 | S1–S4  | 選択値 / chosen   | スティックの質量kg                                                                                                       |
| `BODY_FRICTION`                             | `0.45`                                                 | S1–S4  | 選択値 / chosen   | 胴体の摩擦。原レポートはIce以外の摩擦係数を非公開                                                                        |
| `TIP_FRICTION`                              | `0.05`                                                 | S1–S4  | 選択値 / chosen   | 先端の摩擦                                                                                                               |
| `REPORT_BODY_HEIGHT_M`                      | `1.5`                                                  | S1, S4 | レポート値        | キャラクターの身長は約1.5m                                                                                               |
| `REPORT_PX_PER_M`                           | `44 / 1.5 ≈ 29.333`                                    | S1, S4 | 選択値 / chosen   | `PLAYER_HEIGHT` 44pxを原レポートの1.5mへ対応させた報告メートル換算                                                       |
| `REPORT_GRAVITY_M_PER_SEC2`                 | `2 × 57 / 1.7² ≈ 39.446`                               | S1, S4 | レポート数式      | 57m落下に約1.7秒から求める報告スケールの重力m/s²                                                                         |
| `GRAVITY_PX_PER_SEC2`                       | `≈ 1157.093`                                           | S1, S4 | レポート数式      | `REPORT_GRAVITY_M_PER_SEC2 * REPORT_PX_PER_M`。ステージpx/s²                                                             |
| `GRAVITY_M_PER_SEC2`                        | `≈ 11.571`                                             | S1, S4 | レポート数式      | Rapier用m/s²（`GRAVITY_PX_PER_SEC2 / PIXELS_PER_METER`）。報告スケールの39.446m/s²と等価                                 |
| `LAUNCH_STICK_WEIGHT`                       | `0.8125`                                               | S1     | レポート数式      | `v_out = 0.8125 d + 0.1875 n`の機体軸重み                                                                                |
| `LAUNCH_NORMAL_WEIGHT`                      | `0.1875`                                               | S1     | レポート数式      | `v_out = 0.8125 d + 0.1875 n`の接触面法線重み                                                                            |
| `AIR_DRAG_X_PER_SEC`                        | `0.4`                                                  | S1, S4 | Lite-C 2026-12-16 | 空中のX方向線形抵抗係数 k_x。Lite-C `0.025/tick × 16 ≈ 0.4/s`。`dv/dt = g - k v` を軸別に適用                            |
| `AIR_DRAG_Y_PER_SEC`                        | `0.2`                                                  | S1, S4 | 選択値 / chosen   | 空中のY方向線形抵抗係数 k_y。75m落下で276BP程度、5m落下で約86.5BPとなり90BP床を超えない                                  |
| `BOOST_ROTATION_DEGREES`                    | `285`                                                  | S4     | レポート値        | ブースト発動の実質回転閾値285°。645°／720°モードはスコープ外                                                             |
| `BOOST_BURST_PARTICLE_COUNT`                | `12`                                                   | S4     | 選択値 / chosen   | ブースト離陸時のバースト火花パーティクル数                                                                               |
| `BOOST_BURST_DURATION_MS`                   | `420`                                                  | S4     | 選択値 / chosen   | ブースト離陸時のバースト火花表示時間ms                                                                                   |
| `BOOST_POWER_EXPONENT`                      | `0.925`                                                | S4     | レポート数式      | `pow(vec_length(speed), 0.925) * 1.65`                                                                                   |
| `BOOST_POWER_COEFFICIENT`                   | `1.65`                                                 | S4     | レポート数式      | `pow(vec_length(speed), 0.925) * 1.65`                                                                                   |
| `BOOST_POWER_MAX`                           | `300`                                                  | S4     | レポート値        | 上限300BP（到達高57m、75m落下で到達）                                                                                    |
| `BOOST_POWER_NORMAL_FLOOR`                  | `90`                                                   | S4     | レポート値        | 通常ジャンプ90BP（約5m）                                                                                                 |
| `BOOST_BP_BONUS`                            | `30`                                                   | S4     | レポート値        | 単発ブースト120BP − 通常90BP = 30                                                                                        |
| `CONSECUTIVE_BOOST_BP_BONUS`                | `45`                                                   | S4     | レポート値        | 連続ブースト135BP − 通常90BP = 45                                                                                        |
| `BP_SPEED_UNITS_PER_M_PER_SEC`              | `≈ 3.766289`                                           | S4     | レポート数式      | 空気抵抗込み75m落下の着地速度67.265m/sで`BP_fall=276`（無ブースト49m）になるよう逆算した報告m/s→内部単位の係数           |
| `UNCHARGED_APEX_BODY_HEIGHTS`               | `2`                                                    | S4     | 選択値 / chosen   | 無チャージ到達高の体高比。原レポートは早離しで反発高度の大半を失うとのみ記述                                             |
| `UNCHARGED_APEX_PX`                         | `88`                                                   | S4     | 選択値 / chosen   | `PLAYER_HEIGHT * UNCHARGED_APEX_BODY_HEIGHTS`                                                                            |
| `BP_APEX_TABLE_M`                           | `[[90,5],[120,7],[135,10],[150,11],[235,35],[300,57]]` | S4     | レポート値        | 原レポートのBPと到達高度の表・グラフ。間は線形補間                                                                       |
| `GROUND_CONTACT_BASE_MS`                    | `300`                                                  | S1     | pack計測・低信頼  | packの単一コミュニティ測定29フレーム≒483msに合わせた基準値。Space保持による延長は行わない                                |
| `GROUND_CONTACT_MAX_MS`                     | `600`                                                  | S1     | 選択値 / chosen   | 接地時間の上限。原レポートに厳密msの記載なし                                                                             |
| `GROUND_CONTACT_FALL_MS_PER_100_PX_PER_SEC` | `12`                                                   | S1     | 選択値 / chosen   | 落下が深いほど接地時間が長いという原レポートの記述をmsへ数値化                                                           |
| `ROTATION_MAX_DEG_PER_SEC`                  | `600`                                                  | S3     | 選択値 / chosen   | 原レポート範囲500〜700°/sからの選択値。0.18秒で最大へ到達                                                                |
| `ROTATION_RAMP_SEC`                         | `0.18`                                                 | S3     | レポート値        | 静止状態から最大600°/sまで約0.18秒                                                                                       |
| `ROTATION_ACCEL_DEG_PER_SEC2`               | `600 / 0.18 ≈ 3333.333`                                | S3     | 選択値 / chosen   | `ROTATION_MAX_DEG_PER_SEC / ROTATION_RAMP_SEC`                                                                           |
| `ROTATION_RELEASE_DECEL_DEG_PER_SEC2`       | `2000`                                                 | S3     | 選択値 / chosen   | 離鍵・逆入力ブレーキの減速率。最大600°/sから0.30秒で停止し約90°惰走、反転は0.30+0.18=0.48秒                              |
| `TIP_ALIGN_MAX_ANGLE_DEG`                   | `50`                                                   | S2     | 選択値 / chosen   | 先端クリーン着地の角度上限。原レポートは浅い接地角をボンク条件に挙げるが限界角は非公開                                   |
| `CHARGED_STEEP_SLOPE_DEG`                   | `35`                                                   | S2     | 選択値 / chosen   | チャージ時に角度許容が厳しくなる急斜面しきい値。定性記述は原レポートR7                                                   |
| `CHARGED_STEEP_ALIGN_PENALTY_DEG`           | `10`                                                   | S2     | 選択値 / chosen   | 急斜面でチャージ時の角度許容を50°から40°へ下げる                                                                         |
| `BONK_VX_KEEP`                              | `0.5`                                                  | S2     | Lite-C 2026-12-16 | ボンク時の水平速度倍率 `speed.x * 0.5`                                                                                   |
| `BONK_VY_KEEP`                              | `0`                                                    | S2     | Lite-C 2026-12-16 | ボンク時の垂直速度倍率。条件不明のため 0 倍分岐を採用                                                                    |
| `BONK_VX_MAX_REPORT_M_PER_SEC`              | `9.0`                                                  | S2     | Lite-C 2026-12-16 | ボンク時の水平速度クランプ上限の報告スケール値（Lite-C `90 quant/tick` を `160 quant/m` で換算）                         |
| `BONK_VX_MAX_M_PER_SEC`                     | `(9.0 × REPORT_PX_PER_M) / PIXELS_PER_METER = 2.64`    | S2     | Lite-C 2026-12-16 | Rapierスケールの水平速度クランプ上限。報告スケール9.0m/s、ステージ264px/s                                                |
| `BONK_SPIN_DEG_PER_SEC`                     | `640`                                                  | S2     | 選択値 / chosen   | ボンク時の回転角速度。Lite-C の `40〜65°/tick` の下限 `40°/tick × 16` を採用し、符号は接触外積（0 なら現在の角速度と逆） |
| `BONK_STUNNED_MS`                           | `(4 / 16) × 1000 = 250`                                | S2     | Lite-C 2026-12-16 | ボンク後に通常の接地処理を飛ばすスタン時間。`stunnedTimer = 4` tick                                                      |
| `BONK_JUMP_LOCK_MS`                         | `(8 / 16) × 1000 = 500`                                | S2     | Lite-C 2026-12-16 | ボンク後にスプリング発射を止める時間。`jumpTimer = 8` tick                                                               |
| `TORSO_GROUND_CLEARANCE_PX`                 | `7`                                                    | S1     | 選択値 / chosen   | 胴体と地面の幾何余白px                                                                                                   |
| `SAFE_MIN_JOINT_LENGTH_PX`                  | `24`                                                   | S1     | 選択値 / chosen   | `PLAYER_HEIGHT / 2 - TIP_RADIUS + TORSO_GROUND_CLEARANCE_PX`                                                             |
| `MAX_COMPRESSION_PX`                        | `22`                                                   | S1     | 選択値 / chosen   | `BODY_TO_TIP_PX - SAFE_MIN_JOINT_LENGTH_PX`                                                                              |
| `SPRING_CHARGE_STIFFNESS`                   | `20000`                                                | S1     | 選択値 / chosen   | 接地圧縮フェーズのばね剛性                                                                                               |
| `SPRING_CHARGE_DAMPING`                     | `400`                                                  | S1     | 選択値 / chosen   | 接地圧縮フェーズの減衰                                                                                                   |
| `SPRING_LAUNCH_STIFFNESS`                   | `2600`                                                 | S1     | 選択値 / chosen   | 離陸時のばね剛性                                                                                                         |
| `SPRING_LAUNCH_DAMPING`                     | `4`                                                    | S1     | 選択値 / chosen   | 離陸時の減衰                                                                                                             |
| `SPRING_MOTOR_MAX_FORCE`                    | `20000`                                                | S1     | 選択値 / chosen   | ジョイントモーターの最大力                                                                                               |
| `UNCHARGED_COMPRESSION_PX`                  | `14`                                                   | S1     | 選択値 / chosen   | 無チャージ時の圧縮px                                                                                                     |
| `CHARGED_COMPRESSION_PX`                    | `18`                                                   | S1     | 選択値 / chosen   | チャージ時の圧縮px                                                                                                       |
| `BOOST_COMPRESSION_PX`                      | `22`                                                   | S1, S4 | 選択値 / chosen   | ブースト時の圧縮px                                                                                                       |
| `JUMP_PRE_LANDING_BUFFER_MS`                | `120`                                                  | S1     | 選択値 / chosen   | 着地前のジャンプ入力猶予ms                                                                                               |
| `CHARGE_FULL_MS`                            | `45`                                                   | S1     | 選択値 / chosen   | フルチャージまで45ms（3ステップの早離しより長い）                                                                        |
| `BOUNCE_ANGULAR_KEEP`                       | `0.7`                                                  | S3     | 選択値 / chosen   | 反射・離陸時に残すスピン割合                                                                                             |
| `TIP_PIVOT_MAX_SLOPE_DEG`                   | `55`                                                   | S1     | 選択値 / chosen   | 接地中に先端を固定するピボットの斜面角度上限                                                                             |
| `TIP_PIVOT_MAX_FORCE_N`                     | `60`                                                   | S1     | 選択値 / chosen   | 先端ピボットの横方向力上限N                                                                                              |
| `OUCH_FLASH_MS`                             | `260`                                                  | S2     | 選択値 / chosen   | ボンク表示の点滅時間ms                                                                                                   |
| `TERRAIN_MIN_EDGE_PX`                       | `2`                                                    | S1–S4  | 選択値 / chosen   | 地形ポリラインの最小辺長px                                                                                               |
| `KILL_PLANE_MARGIN`                         | `80`                                                   | S1–S4  | 選択値 / chosen   | ステージ境界外でリスポーンする余白px                                                                                     |
| `CAMERA_PAN_SPEED`                          | `420`                                                  | S1–S4  | 選択値 / chosen   | 手動カメラパン速度                                                                                                       |
| `CAMERA_PAN_LIMIT`                          | `320`                                                  | S1–S4  | 選択値 / chosen   | 手動カメラパン上限                                                                                                       |
| `W_S_CAMERA_PAN`                            | `true`                                                 | S1–S4  | 選択値 / chosen   | W/Sでカメラパンを有効化                                                                                                  |
| `GRID_CELL_PX`                              | `40`                                                   | S1–S4  | 選択値 / chosen   | メモリグリッドのセルpx                                                                                                   |
| `GRID_MIN_X`                                | `-4000`                                                | S1–S4  | 選択値 / chosen   | メモリグリッド最小X                                                                                                      |
| `GRID_MAX_X`                                | `6000`                                                 | S1–S4  | 選択値 / chosen   | メモリグリッド最大X                                                                                                      |
| `GRID_MIN_Y`                                | `-4000`                                                | S1–S4  | 選択値 / chosen   | メモリグリッド最小Y                                                                                                      |
| `GRID_MAX_Y`                                | `4000`                                                 | S1–S4  | 選択値 / chosen   | メモリグリッド最大Y                                                                                                      |
| `MODEL_VISUAL_HEIGHT_PX`                    | `73`                                                   | S1–S4  | 選択値 / chosen   | 3Dモデルの視覚的基準高さpx（`BODY_TO_TIP_PX + PLAYER_HEIGHT / 2 + TIP_RADIUS`）                                          |
| `MODEL_CANVAS_SIZE_PX`                      | `180`                                                  | S1–S4  | 選択値 / chosen   | 3Dキャラクター描画用キャンバスの辺長px                                                                                   |
| `MODEL_YAW_RAD`                             | `Math.PI / 2`                                          | S1–S4  | 選択値 / chosen   | 横向き表示のY軸回転角rad（`+Z`正面を`+X`右向きへ揃える）                                                                 |
| `MODEL_MAX_COMPRESSION_OFFSET`              | `0.18`                                                 | S1     | 選択値 / chosen   | 接地圧縮時の`UpperRig`最大沈み込み量（モデル単位）                                                                       |

## 実装メモ

- 経路は `/pogo`。見た目は DOM と SVG、キャラクターは `static/pogo/pogo-model.glb` を `/pogo` のマウント時に遅延取得して描く 3D WebGL キャンバス（火花の背面に透過合成）と DOM フォールバックの二段構えとする。純粋関数の GLB パーサー（`glb-parser.ts` / `glb-binary.ts`）と正射影 WebGL レンダラー（`renderer-3d.ts` / `webgl-program.ts` / `model-transform.ts`）は `/pogo` からのみ動的 import する。`PogoTip` を物理の先端 `(tipX, tipY)` と姿勢角へ揃え、接地圧縮時は `UpperRig` と `PogoSpring` だけを軸方向に縮めて先端位置を動かさない。WebGL・GLB の初期化失敗または `webglcontextlost` 時は自動で `.pogo-body` / `.pogo-stick` / `.pogo-tip` の 2D DOM 描画へ切り替える。物理は Rapier 2D（`@dimforge/rapier2d` 0.21.0）。WASM は別ファイルとし、`/pogo` でのみ動的 import する。CSP の `'wasm-unsafe-eval'` も `/pogo` に限る。
- 胴体とスティックは別剛体で、プリズマティック・ジョイントの位置モーターをばねにする。物理は 120Hz 固定ステップ、1 フレームの取り込みは最大 50ms・ステップは最大 8、描画は直近 2 姿勢を短い弧で補間する。
- ステージは Y 下向き・ピクセル、Rapier は Y 上向き・メートル（`PIXELS_PER_METER = 100`）。体高 1.5m 対応の報告メートル換算は `REPORT_PX_PER_M = 44 / 1.5`。
- 発射速度は `computeLaunchSpeedPxPerSec`。落下反発 BP は 90BP の床と上限 300BP を適用し、ブースト時は単発 +30BP・連続 +45BP を加算して上限 300BP に収め、`apexHeightMFromBp` で到達高を求める。無チャージは体高 2 倍の短いホップにする。`apexSpeedPxPerSec` は垂直空気抵抗込みの到達高式を数値逆算して発射速度を求める。
- 空気抵抗は接地圧縮フェーズ以外の空中で胴体とスティックの線形速度に軸別減衰（`AIR_DRAG_X_PER_SEC = 0.4`、`AIR_DRAG_Y_PER_SEC = 0.2`）を掛ける。接地圧縮中は空気抵抗を適用しない。
- 発射方向は `computeLaunchDirection`。床・斜面・壁・天井で同じ `0.8125 d + 0.1875 n` を使う。接地中は先端を地面に固定するピボット（`TIP_PIVOT_MAX_SLOPE_DEG` / `TIP_PIVOT_MAX_FORCE_N`）で A/D の角度調整を可能にする。
- 接地時間は `GROUND_CONTACT_BASE_MS = 300`、Space 保持による延長なし、落下速度で `12ms/(100px/s)` 延長、上限 `600ms`。フルチャージは `CHARGE_FULL_MS = 45ms`。接地中の圧縮は `UNCHARGED/CHARGED/BOOST_COMPRESSION_PX` とばねモーターで表現する。
- ブーストは S4 の 285° 蓄積（接地中の先行回転を含む）、着地時の蓄積リセットと発動保持、先端接触中のジャンプ保持での維持、離す・体接触・ボンク・離陸での解除と消費を `boost.ts` で扱う。
- 回転は S3 の 0.18 秒立ち上がり、離鍵・逆入力ブレーキの 2000°/s² 慣性減速（最大から 0.30 秒・約 90°）、最大 600°/s。逆入力は 0 まで制動してから逆方向へ加速する。壁・天井へ向かう速度（`v · n < 0`）のときだけスティックロックで角速度を 0 にし、面へ押す回転入力を無視する。接地中の回転が壁へ当たる場合は前ステップの角度へ戻す。
- 失敗着地は S2。体ヒットは角度によらずボンク、先端は 50° 超でボンク（急斜面 35° 以上かつチャージ時は許容 40°）。ボンク時は水平速度を 0.5 倍にして `±BONK_VX_MAX_M_PER_SEC` でクランプし、垂直速度を 0 にする。ブースト状態は保持し落下復元をリセットし、接触点と胴体中心の差分×接触法線の符号（0 なら現在の角速度と逆）に従う 640°/s に回転を置き換える。ボンク後 250ms は通常の接地処理を飛ばし、500ms はスプリング発射を止める。
- ステージは閉じた 1 つの塗りつぶし地形で右上へ進む。`stage-traverse.test.ts` が各段差を本番地形の headless 入力で踏破確認し、`stage-left-wall.test.ts` が左壁の高さと境界を確認する。斜面区間は複数ホップ、張り出しの高い 125px 段差は 2 ホップで到達し、段差形状は変更していない。
- 背景はビューポート固定の CSS / SVG で、ホームページと同じ空と遠い氷のトークンを使う。`prefers-reduced-motion: reduce` では雲のアニメーションを止める。
- 入力は `A` / `D` で回転、`Space` でチャージ、`W` / `S` と矢印でカメラパン、`R` でスタートへ戻る。粗いポインタでは画面上に「左」「右」「ジャンプ」を出し、サイトナビの直上に置く。
- `?tune=1` または `?debug=1` でチューニングパネルが開く。変更は `setTune` / `mergeTune` で、触ったキーだけを保持する。

## hop の実測

`pnpm exec vp test --run src/lib/pogo`、平らな足場、120Hz 固定ステップ、決定論的（spread 0）。到達高は接地時の胴体中心から飛行中の最高点までの差。

| 条件                   | 実測                                              | 目標・備考                   |
| ---------------------- | ------------------------------------------------- | ---------------------------- |
| 無チャージ自動バウンド | 87.4px                                            | 88px（体高 2 倍、独自設定）  |
| 押し切りチャージ       | 145.8px                                           | 146.7px（90BP・5m）          |
| 3 ステップで離す       | 109.0px                                           | 押し切り未満                 |
| 無保持の平地接地       | 300ms                                             | `GROUND_CONTACT_BASE_MS`     |
| 保持した平地接地       | 300ms                                             | Space 保持による延長なし     |
| 深い落下後の保持接地   | 508.3ms                                           | 1600px 落下、上限 600ms 以内 |
| 平地保持ホップ 1 周期  | 接地 375.0ms + 滞空 1008.33ms = 1383.33ms         | 参考値                       |
| 800px 落下後の保持 hop | 800 → 525.2 → 312.4 → 197.1 → 154.4 → 145.8 → …px | 145.8px の 90BP 床へ収束     |

## スコープ外

- Ice モード
- Puzzle モード
- 720° / 645° モード
- FPS キャップ（Sleep() 由来のスタッター・240 FPS 運用・低 FPS スローモーション）
- Skipless（12bit チェックサム 4095）
- 強制ボンク属性（Flag8・トゲ・大砲の蓋など）
- キノコ反発の最大 73m 上限
- エッグジャンプの特殊処理（横倒し着地での水平速度加算）

## 出典

- 原レポート『Pogostuck 完全挙動解析レポート — 3DGS A8 物理・法線・ボンク・内部仕様』（`/workspace/pogostuck-research/text.txt`、`original.html`）
- Superku、Conitec フォーラム #476094（3DGS A8・カスタム 2D 衝突）
- Superku、Discord 2021-11-27（地形法線係数 0.1875）、Steam Discussions 2020-07-19（斜面の法線が押す）
- Superku、Steam Discussions（285° ブースト閾値、ブースト解除、接地時間と回転、720° 設計）
- わさわさ_GNZS（note.com）、入力デバイス・感度・0.18 秒回転加速、Map 3 Puzzle 解説: https://note.com/wasawasazeus/n/n82d9928192de
- k（note.com）、ブースト早溜めについて（低信頼の回転・接地測定）: https://note.com/km_now_/n/n7ac8757ffb71
- Reddit r/PogoStuck、A Big List of Cool Pogostuck Stuff I Found（BP 式・BP 到達高表・重力・体高 1.5m・キノコ 73m）: https://www.reddit.com/r/PogoStuck/comments/1wclylp/a_big_list_of_cool_pogostuck_stuff_i_found/
- NamuWiki、Pogostuck / Speedrun（Head bonk のリコイル、当たり判定）
- フフフ（note.com）、MAP1 Regular のコツ（急斜面のフルチャージボンク）
- 879 gurg、POGOSTUCK CUSTOM MAP MAKING GUIDE（Flag8 強制ボンク）
- Superku、Patch 14 告知（壁隣接時の回転不能は仕様）: https://steamcommunity.com/games/688130/announcements/detail/4828375451929504612
- SteamDB、Pogostuck Patchnotes: https://steamdb.info/app/688130/info/
