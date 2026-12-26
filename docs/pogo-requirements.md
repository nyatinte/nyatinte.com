# `/pogo` ポゴホッピング PoC

_Pogostuck: Rage With Your Friends_（開発者 Superku / Hendrik Felix Pohl、2019-02-28、Steam app 688130）の公開情報をまとめた元レポート『Pogostuck 完全挙動解析レポート — 3DGS A8 物理・法線・ボンク・内部仕様』（以下「原レポート」）を参考にしつつ、プレイ感に合わせて調整した `/pogo` 向けの最小 PoC を定義する。定数の正本は `src/lib/pogo/constants.ts`。

## 原レポートの節と対応（R1..R7）

| ID                    | 原レポートの節（日本語表題）                                                                                                                   | 本 PoC での実装                                                                                                                                                           |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1 射出角             | 「射出角は「機体軸 81.25% ＋ 地形法線 18.75%」で決まり、接地中も微調整が効く」                                                                 | `computeLaunchDirection` が機体軸と接触面法線を 0.8125 : 0.1875 で合成する                                                                                                |
| R2 ブースト発動角     | 「285° ブースト発動の実質回転閾値（720°モードは 645° ＝ 360°＋285°）」                                                                         | `boost.ts` が接地中と空中の回転を蓄積し 285° でブーストを発動、解除・消費を扱う                                                                                           |
| R3 衝撃速度ベース反発 | 「非線形ブースト数式と 4G 重力」                                                                                                               | `launch.ts` が衝撃速度から落下高さ `H` を復元し、ブーストは `max(6m, 0.8 H)`、通常チャージは `max(5m, 0.5 H)` へ収束させる                                                |
| R4 スケール重力       | 「身長約 1.5m・57m 落下約 1.7 秒・重力約 39.45m/s²」                                                                                           | `REPORT_GRAVITY_M_PER_SEC2` に `JUMP_RHYTHM_GRAVITY_SCALE = 0.75` を掛けてテンポを調整し、体高 1.5m を 44px に対応させる                                                  |
| R5 接地圧縮フェーズ   | 「接地中の微調整と「巻き込み着地」「先行回転」」「Space 保持と接地時間・ボンク感度のトレードオフ」                                             | `contact.ts` / `charge.ts` が 200ms 基準・上限 200ms の接地圧縮、A/D 微調整を扱う                                                                                         |
| R6 ゼロ慣性回転       | 「キーボード回転入力」                                                                                                                         | `rotation.ts` が A/D 押下で即座に 500°/s、離鍵で即座に 0°/s となるゼロ慣性回転とスティックロックを扱う                                                                    |
| R7 ボンク             | 「部位別ヒットボックスと失敗着地（ボンク・滑走・クリッピング）の境界条件」「運動量ゼロ化と反発（リコイル）」「スティックロックとクリッピング」 | `landing.ts` / `contact.ts` / `rotation.ts` が体ヒット・全サーフェス先端接地・接地中傾き上限ボンク・反射バウンス・240°/s回転・500msジャンプロック・スティックロックを扱う |

## 採用仕様（S1–S4）

- S1 接地・ジャンプ: 射出方向は床・斜面・壁・天井で共通に `v_out = normalize(0.8125 d + 0.1875 n)`。45°斜面で垂直の機体軸は約 8.0° 法線側へ押される。先端接触は短い圧縮フェーズを経て自動バウンスし、Space 保持による接地延長や接地中の追加チャージ待ちはしない。接地時間は基準 220ms、落下速度による延長なし、上限 220ms（`GROUND_CONTACT_BASE_MS = 220`、`GROUND_CONTACT_MAX_MS = 220`、`GROUND_CONTACT_FALL_MS_PER_100_PX_PER_SEC = 0`）。重力は `REPORT_GRAVITY_M_PER_SEC2` に `JUMP_RHYTHM_GRAVITY_SCALE = 0.75` を掛け、`GRAVITY_PX_PER_SEC2 ≈ 867.820`、`GRAVITY_M_PER_SEC2 ≈ 8.678` とする。空中のみ軸別の線形空気抵抗 `dv/dt = g - k v`（`AIR_DRAG_X_PER_SEC = 0.4`、`AIR_DRAG_Y_PER_SEC = 0.2`）を加え、発射速度は垂直抵抗込みの到達高式 `h = v0/k - (g/k²) ln(1 + k v0/g)`（`k = AIR_DRAG_Y_PER_SEC`）を数値逆算する。壁・天井へのスティックロックは進行方向が壁へ向かう `v · n < 0` のときだけ角速度を 0 にし、離脱・平行時はロックしない。
- S2 ボンク: 当たり判定は先端（有効）と頭・胴体（失敗）の 2 ゾーン。体ヒットは角度によらずボンクになり、先端は角度によらず接地する。接地中に面法線から `PLANTED_LEAN_MAX_DEG = 85` を超えて外側へ傾くとボンクになる。ボンク時は速度の法線成分を反発係数 `BONK_BOUNCE_RESTITUTION = 0.5` で反射し、速度を法線方向のみにして接線成分を落とす。反射後の法線方向速度が `BONK_MIN_NORMAL_SPEED = sqrt(2 × GRAVITY_M_PER_SEC2 × 0.4) ≈ 2.635` 未満なら法線方向へ持ち上げる。回転は接触点と胴体中心の差分×接触法線の符号（0 なら現在の角速度と逆符号、角速度も 0 なら正方向）に従う `240°/s` に置き換え（`BONK_SPIN_DEG_PER_SEC = 240`）、次の入力または着地まで空中でのみ維持する。ブースト状態は保持し、落下復元はリセットする。`500ms` はスプリング発射を止める（`BONK_JUMP_LOCK_MS`、8 tick）。ボンク直後から先端着地で再接地する。
- S3 回転: A/D 入力の角速度は最大 `ROTATION_MAX_DEG_PER_SEC = 500°/s`。押下で `ROTATION_ACCEL_DEG_PER_SEC2 = 6000°/s²` で加速し、離鍵で `ROTATION_DECEL_DEG_PER_SEC2 = 30000°/s²` で減速する。接地中は入力がないとき `GROUND_ALIGN_MAX_DEG_PER_SEC = 50°/s` で地面の法線方向へ自然に傾く。空中回転とカメラの中心は先端から `AIR_ROTATION_CENTER_FROM_TIP_PX = 28px` 上とする。壁・天井へ向かう速度のスティックロック時は角速度を 0 にし、面へ押す回転入力を無視する。接地中の回転が壁へ当たる場合は、そのステップの回転を適用せず前ステップの角度へ戻す（`c_rotate`）。
- S4 ブースト: 衝撃速度 `impactSpeedPxPerSec` から空気抵抗込みの落下高さ `H = fallHeightPxFromSpeed(v)` を逆算し、チェイン加算（+30/+45）と 300BP 上限を廃止する。ブースト時は `max(6m, H * BOOST_REBOUND_HEIGHT_RATIO)`（`BOOST_REBOUND_HEIGHT_RATIO = 0.8`）、通常フルチャージ時は `max(5m, H * NORMAL_REBOUND_HEIGHT_RATIO)`（`NORMAL_REBOUND_HEIGHT_RATIO = 0.5`）、無チャージ時は体高 2 倍（`88px`）へ発射する。高さ `H` からの落下とブーストを同じ場所で繰り返しても発散せず `BOOST_MIN_APEX_M = 6m` へ収束する。ブーストは 285° 回転で準備状態になり画面に連続の火花パーティクルを出し、Space 保持の着地から離陸するときに消費・解除される。ブースト離陸時だけ `boostLaunchCount`（`data-boost-launch-count`）を 1 増やし、単発バースト火花を出す。

## 定数一覧（`src/lib/pogo/constants.ts` 全定数）

出典区分は `レポート数式`（原レポートの数式から算出）、`レポート値`（原レポートに明記された値）、`pack計測・低信頼`（pack の単一コミュニティ測定など低信頼の計測由来）、`選択値 / chosen`（本仕様・実装が選択した値）、`Lite-C 2026-12-16`（Lite-C 逆解析値、1 tick = 1/16 s）を表す。仕様節は S1 接地・ジャンプ、S2 ボンク、S3 回転、S4 ブーストへの対応を示す。

| 定数名                                      | 値                                           | 仕様節 | 出典区分          | 備考                                                                      |
| ------------------------------------------- | -------------------------------------------- | ------ | ----------------- | ------------------------------------------------------------------------- |
| `FIXED_STEP_HZ`                             | `120`                                        | S1–S4  | 選択値 / chosen   | 物理の固定ステップ周波数                                                  |
| `FIXED_STEP_MS`                             | `1000 / 120 ≈ 8.333`                         | S1–S4  | 選択値 / chosen   | `1000 / FIXED_STEP_HZ`                                                    |
| `FIXED_STEP_SEC`                            | `1 / 120 ≈ 0.008333`                         | S1–S4  | 選択値 / chosen   | `1 / FIXED_STEP_HZ`                                                       |
| `PHYSICS_SUBSTEPS`                          | `2`                                          | S1–S4  | 選択値 / chosen   | 120Hz ステップあたりの物理サブステップ数                                  |
| `MAX_FRAME_DT_MS`                           | `50`                                         | S1–S4  | 選択値 / chosen   | 1 描画フレームで取り込む最大経過時間                                      |
| `MAX_PHYSICS_STEPS_PER_FRAME`               | `8`                                          | S1–S4  | 選択値 / chosen   | 1 描画フレームの物理ステップ上限                                          |
| `PIXELS_PER_METER`                          | `100`                                        | S1–S4  | 選択値 / chosen   | ステージ px と物理のメートルの比                                          |
| `PLAYER_WIDTH`                              | `18`                                         | S1–S4  | 選択値 / chosen   | 胴体コライダの幅 px                                                       |
| `PLAYER_HEIGHT`                             | `44`                                         | S1–S4  | 選択値 / chosen   | 胴体の高さ px                                                             |
| `BODY_TO_TIP_PX`                            | `46`                                         | S1–S4  | 選択値 / chosen   | 自然長での胴体中心と先端中心の距離 px                                     |
| `TIP_RADIUS`                                | `5`                                          | S1–S4  | 選択値 / chosen   | 先端コライダの半径 px                                                     |
| `TORSO_MASS_KG`                             | `1`                                          | S1–S4  | 選択値 / chosen   | 胴体の質量 kg                                                             |
| `STICK_MASS_KG`                             | `0.15`                                       | S1–S4  | 選択値 / chosen   | スティックの質量 kg                                                       |
| `BODY_FRICTION`                             | `0.45`                                       | S1–S4  | 選択値 / chosen   | 胴体の摩擦                                                                |
| `TIP_FRICTION`                              | `0.05`                                       | S1–S4  | 選択値 / chosen   | 先端の摩擦                                                                |
| `TERRAIN_FRICTION`                          | `0.5`                                        | S1–S4  | 選択値 / chosen   | 地形の摩擦（胴体・先端の摩擦との平均を使う）                              |
| `REPORT_BODY_HEIGHT_M`                      | `1.5`                                        | S1, S4 | レポート値        | キャラクターの身長は約 1.5m                                               |
| `REPORT_PX_PER_M`                           | `44 / 1.5 ≈ 29.333`                          | S1, S4 | 選択値 / chosen   | `PLAYER_HEIGHT` 44px を 1.5m へ対応させた換算                             |
| `REPORT_GRAVITY_M_PER_SEC2`                 | `2 × 57 / 1.7² ≈ 39.446`                     | S1, S4 | レポート数式      | 57m 落下に約 1.7 秒から求める基本重力 m/s²                                |
| `JUMP_RHYTHM_GRAVITY_SCALE`                 | `0.75`                                       | S1     | 選択値 / chosen   | テンポ調整の重力倍率                                                      |
| `GRAVITY_PX_PER_SEC2`                       | `≈ 867.820`                                  | S1, S4 | レポート数式      | `REPORT_GRAVITY_M_PER_SEC2 * REPORT_PX_PER_M * JUMP_RHYTHM_GRAVITY_SCALE` |
| `GRAVITY_M_PER_SEC2`                        | `≈ 8.678`                                    | S1, S4 | レポート数式      | 物理用 m/s²（`GRAVITY_PX_PER_SEC2 / PIXELS_PER_METER`）                   |
| `LAUNCH_STICK_WEIGHT`                       | `0.8125`                                     | S1     | レポート数式      | `v_out = 0.8125 d + 0.1875 n` の機体軸重み                                |
| `LAUNCH_NORMAL_WEIGHT`                      | `0.1875`                                     | S1     | レポート数式      | `v_out = 0.8125 d + 0.1875 n` の接触面法線重み                            |
| `AIR_DRAG_X_PER_SEC`                        | `0.4`                                        | S1, S4 | Lite-C 2026-12-16 | 空中の X 方向線形抵抗係数                                                 |
| `AIR_DRAG_Y_PER_SEC`                        | `0.2`                                        | S1, S4 | 選択値 / chosen   | 空中の Y 方向線形抵抗係数                                                 |
| `BOOST_ROTATION_DEGREES`                    | `285`                                        | S4     | レポート値        | ブースト発動の回転閾値 285°                                               |
| `BOOST_BURST_PARTICLE_COUNT`                | `12`                                         | S4     | 選択値 / chosen   | ブースト離陸時のバースト火花パーティクル数                                |
| `BOOST_BURST_DURATION_MS`                   | `420`                                        | S4     | 選択値 / chosen   | ブースト離陸時のバースト火花表示時間 ms                                   |
| `BOOST_SPARK_COUNT`                         | `8`                                          | S4     | 選択値 / chosen   | 3D 描画のブースト離陸時先端火花パーティクル数                             |
| `BOOST_SPARK_LIFETIME_MS`                   | `260`                                        | S4     | 選択値 / chosen   | 3D 描画のブースト離陸時先端火花寿命 ms                                    |
| `BOOST_SPARK_COLOR`                         | `[1, 0.82, 0.1]`                             | S4     | 選択値 / chosen   | 3D 描画のブースト離陸時先端火花色（線形 RGB）                             |
| `CHARGED_APEX_M`                            | `5`                                          | S1, S4 | レポート値        | 平地フルチャージの基本到達高 m                                            |
| `CHARGED_APEX_PX`                           | `≈ 146.667`                                  | S1, S4 | 選択値 / chosen   | `CHARGED_APEX_M * REPORT_PX_PER_M`                                        |
| `BOOST_MIN_APEX_M`                          | `6`                                          | S4     | レポート値        | 単発ブーストの最小到達高 m                                                |
| `BOOST_MIN_APEX_PX`                         | `176`                                        | S4     | 選択値 / chosen   | `BOOST_MIN_APEX_M * REPORT_PX_PER_M`                                      |
| `NORMAL_REBOUND_HEIGHT_RATIO`               | `0.5`                                        | S1, S4 | 選択値 / chosen   | 通常チャージ時の落下高さに対する反発比                                    |
| `BOOST_REBOUND_HEIGHT_RATIO`                | `0.8`                                        | S4     | 選択値 / chosen   | ブースト時の落下高さに対する反発比（再ブーストが最小到達高へ収束）        |
| `UNCHARGED_APEX_BODY_HEIGHTS`               | `2`                                          | S4     | 選択値 / chosen   | 無チャージ到達高の体高比                                                  |
| `UNCHARGED_APEX_PX`                         | `88`                                         | S4     | 選択値 / chosen   | `PLAYER_HEIGHT * UNCHARGED_APEX_BODY_HEIGHTS`                             |
| `GROUND_CONTACT_BASE_MS`                    | `220`                                        | S1     | 選択値 / chosen   | 平地の基本接地時間 ms                                                     |
| `GROUND_CONTACT_MAX_MS`                     | `220`                                        | S1     | 選択値 / chosen   | 接地時間の上限 ms                                                         |
| `GROUND_CONTACT_FALL_MS_PER_100_PX_PER_SEC` | `0`                                          | S1     | 選択値 / chosen   | 落下速度 100px/s あたりの接地時間延長 ms                                  |
| `ROTATION_MAX_DEG_PER_SEC`                  | `500`                                        | S3     | 選択値 / chosen   | 回転の最大角速度 deg/s                                                    |
| `ROTATION_ACCEL_DEG_PER_SEC2`               | `6000`                                       | S3     | 選択値 / chosen   | 回転入力時の角加速度 deg/s²                                               |
| `ROTATION_DECEL_DEG_PER_SEC2`               | `30000`                                      | S3     | 選択値 / chosen   | 回転を離したときの角減速度 deg/s²                                         |
| `GROUND_ALIGN_MAX_DEG_PER_SEC`              | `50`                                         | S3     | 選択値 / chosen   | 接地中に法線方向へ自然に傾く最大角速度 deg/s                              |
| `AIR_ROTATION_CENTER_FROM_TIP_PX`           | `28`                                         | S3     | 選択値 / chosen   | 空中回転の中心とカメラの注視点（先端から上に28px）                        |
| `PLANTED_LEAN_MAX_DEG`                      | `85`                                         | S1, S2 | 選択値 / chosen   | 接地中に許容する面法線からの傾き上限                                      |
| `BONK_BOUNCE_RESTITUTION`                   | `0.5`                                        | S2     | 選択値 / chosen   | ボンク時の法線方向反発係数                                                |
| `BONK_MIN_NORMAL_SPEED`                     | `sqrt(2 × GRAVITY_M_PER_SEC2 × 0.4) ≈ 2.635` | S2     | 選択値 / chosen   | ボンク反射後に確保する法線方向の最小速度 m/s                              |
| `BONK_SPIN_DEG_PER_SEC`                     | `240`                                        | S2     | 選択値 / chosen   | ボンク時の回転角速度 deg/s                                                |
| `BONK_JUMP_LOCK_MS`                         | `(8 / 16) × 1000 = 500`                      | S2     | Lite-C 2026-12-16 | ボンク後にスプリング発射を止める時間                                      |
| `TORSO_GROUND_CLEARANCE_PX`                 | `7`                                          | S1     | 選択値 / chosen   | 胴体と地面の幾何余白 px                                                   |
| `SAFE_MIN_JOINT_LENGTH_PX`                  | `24`                                         | S1     | 選択値 / chosen   | `PLAYER_HEIGHT / 2 - TIP_RADIUS + TORSO_GROUND_CLEARANCE_PX`              |
| `MAX_COMPRESSION_PX`                        | `22`                                         | S1     | 選択値 / chosen   | `BODY_TO_TIP_PX - SAFE_MIN_JOINT_LENGTH_PX`                               |
| `SPRING_CHARGE_STIFFNESS`                   | `320`                                        | S1     | 選択値 / chosen   | 接地圧縮フェーズのばね剛性                                                |
| `SPRING_CHARGE_DAMPING`                     | `36`                                         | S1     | 選択値 / chosen   | 接地圧縮フェーズの減衰                                                    |
| `SPRING_LAUNCH_STIFFNESS`                   | `60`                                         | S1     | 選択値 / chosen   | 離陸時のばね剛性                                                          |
| `SPRING_LAUNCH_DAMPING`                     | `6`                                          | S1     | 選択値 / chosen   | 離陸時の減衰                                                              |
| `SPRING_MOTOR_MAX_FORCE`                    | `20000`                                      | S1     | 選択値 / chosen   | ジョイントモーターの最大力                                                |
| `UNCHARGED_COMPRESSION_PX`                  | `14`                                         | S1     | 選択値 / chosen   | 無チャージ時の圧縮 px                                                     |
| `CHARGED_COMPRESSION_PX`                    | `18`                                         | S1     | 選択値 / chosen   | チャージ時の圧縮 px                                                       |
| `BOOST_COMPRESSION_PX`                      | `22`                                         | S1, S4 | 選択値 / chosen   | ブースト時の圧縮 px                                                       |
| `JUMP_PRE_LANDING_BUFFER_MS`                | `120`                                        | S1     | 選択値 / chosen   | 着地前のジャンプ入力猶予 ms                                               |
| `CHARGE_FULL_MS`                            | `52.5`                                       | S1     | 選択値 / chosen   | フルチャージ時間 ms                                                       |
| `OUCH_FLASH_MS`                             | `260`                                        | S2     | 選択値 / chosen   | ボンク表示の点滅時間 ms                                                   |
| `TERRAIN_MIN_EDGE_PX`                       | `2`                                          | S1–S4  | 選択値 / chosen   | 地形ポリラインの最小辺長 px                                               |
| `KILL_PLANE_MARGIN`                         | `80`                                         | S1–S4  | 選択値 / chosen   | ステージ境界外でリスポーンする余白 px                                     |
| `CAMERA_PAN_SPEED`                          | `420`                                        | S1–S4  | 選択値 / chosen   | 手動カメラパン速度                                                        |
| `CAMERA_PAN_LIMIT`                          | `320`                                        | S1–S4  | 選択値 / chosen   | 手動カメラパン上限                                                        |
| `CAMERA_ZOOM`                               | `0.6`                                        | S1–S4  | 選択値 / chosen   | デフォルトカメラの表示倍率（ステージ px に対する描画倍率）                |
| `W_S_CAMERA_PAN`                            | `true`                                       | S1–S4  | 選択値 / chosen   | W/S でカメラパンを有効化                                                  |
| `GRID_CELL_PX`                              | `40`                                         | S1–S4  | 選択値 / chosen   | メモリグリッドのセル px                                                   |
| `GRID_MIN_X`                                | `-4000`                                      | S1–S4  | 選択値 / chosen   | メモリグリッド最小 X                                                      |
| `GRID_MAX_X`                                | `6000`                                       | S1–S4  | 選択値 / chosen   | メモリグリッド最大 X                                                      |
| `GRID_MIN_Y`                                | `-4000`                                      | S1–S4  | 選択値 / chosen   | メモリグリッド最小 Y                                                      |
| `GRID_MAX_Y`                                | `4000`                                       | S1–S4  | 選択値 / chosen   | メモリグリッド最大 Y                                                      |
| `MODEL_CANVAS_SIZE_PX`                      | `180`                                        | S1–S4  | 選択値 / chosen   | 3D キャラクター描画用キャンバスの辺長 px                                  |
| `MODEL_YAW_RAD`                             | `0`                                          | S1–S4  | 選択値 / chosen   | カメラ正面表示の Y 軸回転角 rad（`+Z` 正面をカメラ向きへ揃える）          |
| `MODEL_MAX_COMPRESSION_OFFSET`              | `0.18`                                       | S1     | 選択値 / chosen   | 接地圧縮時の `UpperRig` 最大沈み込み量（モデル単位）                      |

## 実装メモ

- 経路は `/pogo`。見た目は DOM と SVG、キャラクターは `static/pogo/pogo-model.glb` を `/pogo` のマウント時に遅延取得して描く 3D WebGL キャンバス（火花の背面に透過合成）と DOM フォールバックの二段構えとする。`MODEL_YAW_RAD = 0` によりペンギンはカメラ正面を向き、接地圧縮時は `UpperRig` と `PogoSpring` だけを軸方向に縮めて先端位置を動かさない。
- 物理は Blood 製の専用エンジン（`src/lib/pogo/physics/blood/pogo.blood`）。胴体のカプセル、先端の球、それをつなぐばね付きの棒、線分の地形だけを扱う。`.blood` を変えたら `pnpm pogo:wasm` で `pogo.wasm` を作り直す。120Hz 固定ステップあたり `PHYSICS_SUBSTEPS = 2`（240Hz 相当のサブステップ）で進め、高落下速度でもジョイント最小長と胴体クリアランスを保つ。
- `?tune=1` または `?debug=1` でチューニングパネル（`pogo-tune-gate.svelte` / `pogo-tune.svelte`）が開き、`tune.ts` の `POGO_TUNE_FIELDS` に基づいてライブ調整とリセットが行える。

## スコープ外

- Ice モード
- Puzzle モード
- 720° / 645° モード
- FPS キャップ（Sleep() 由来のスタッター・240 FPS 運用・低 FPS スローモーション）
- Skipless（12bit チェックサム 4095）
- 強制ボンク属性（Flag8・トゲ・大砲の蓋など）
- キノコ反発の最大 73m 上限
