import {
  BOOST_COMPRESSION_PX,
  CHARGED_COMPRESSION_PX,
  CHARGE_FULL_MS,
  GROUND_CONTACT_BASE_MS,
  GROUND_CONTACT_FALL_MS_PER_100_PX_PER_SEC,
  GROUND_CONTACT_MAX_MS,
  IMPACT_SURPLUS_EXPONENT,
  IMPACT_SURPLUS_GAIN,
  JUMP_PRE_LANDING_BUFFER_MS,
  MAX_COMPRESSION_PX,
  OUCH_BODY_LINEAR_KEEP,
  OUCH_BODY_RESTITUTION,
  OUCH_TUMBLE_ANGULAR_IMPULSE_DEG_PER_SEC,
  ROTATION_ACCEL_DEG_PER_SEC2,
  ROTATION_MAX_DEG_PER_SEC,
  LAUNCH_NORMAL_WEIGHT,
  LAUNCH_STICK_WEIGHT,
  ROTATION_RELEASE_DECEL_DEG_PER_SEC2,
  TIP_ALIGN_MAX_ANGLE_DEG,
  UNCHARGED_COMPRESSION_PX,
} from "./constants";

export type PogoTunables = {
  readonly boostCompressionPx: number;
  readonly chargedCompressionPx: number;
  readonly chargeFullMs: number;
  readonly groundContactBaseMs: number;
  readonly groundContactFallMsPer100PxPerSec: number;
  readonly groundContactMaxMs: number;
  readonly impactSurplusExponent: number;
  readonly impactSurplusGain: number;
  readonly jumpPreLandingBufferMs: number;
  readonly launchNormalWeight: number;
  readonly launchStickWeight: number;
  readonly ouchBodyLinearKeep: number;
  readonly ouchBodyRestitution: number;
  readonly ouchTumbleAngularImpulseDegPerSec: number;
  readonly rotationAccelDegPerSec2: number;
  readonly rotationMaxDegPerSec: number;
  readonly rotationReleaseDecelDegPerSec2: number;
  readonly tipAlignMaxAngleDeg: number;
  readonly unchargedCompressionPx: number;
};

export type PogoTuneOverrides = Partial<PogoTunables>;

export type PogoTuneField = {
  readonly key: keyof PogoTunables;
  readonly label: string;
  readonly max: number;
  readonly min: number;
  readonly step: number;
  readonly unit: string;
};

export const POGO_TUNE_FIELDS: ReadonlyArray<PogoTuneField> = [
  {
    key: "chargeFullMs",
    label: "チャージ完了時間",
    max: 200,
    min: 10,
    step: 1,
    unit: "ms",
  },
  {
    key: "unchargedCompressionPx",
    label: "無チャージ圧縮",
    max: MAX_COMPRESSION_PX,
    min: 2,
    step: 0.5,
    unit: "px",
  },
  {
    key: "chargedCompressionPx",
    label: "チャージ圧縮",
    max: MAX_COMPRESSION_PX,
    min: 4,
    step: 0.5,
    unit: "px",
  },
  {
    key: "boostCompressionPx",
    label: "ブースト圧縮",
    max: MAX_COMPRESSION_PX,
    min: 8,
    step: 0.5,
    unit: "px",
  },
  {
    key: "impactSurplusGain",
    label: "衝撃速度の上乗せ係数",
    max: 1,
    min: 0,
    step: 0.01,
    unit: "",
  },
  {
    key: "impactSurplusExponent",
    label: "衝撃速度の収穫逓減",
    max: 1,
    min: 0.1,
    step: 0.01,
    unit: "",
  },
  {
    key: "rotationMaxDegPerSec",
    label: "回転の最大速度",
    max: 1200,
    min: 60,
    step: 10,
    unit: "deg/s",
  },
  {
    key: "rotationAccelDegPerSec2",
    label: "回転の加速度",
    max: 20_000,
    min: 200,
    step: 50,
    unit: "deg/s²",
  },
  {
    key: "rotationReleaseDecelDegPerSec2",
    label: "離鍵時の減速度",
    max: 20_000,
    min: 200,
    step: 50,
    unit: "deg/s²",
  },
  {
    key: "launchStickWeight",
    label: "発射の機体軸の重み",
    max: 1,
    min: 0,
    step: 0.01,
    unit: "",
  },
  {
    key: "launchNormalWeight",
    label: "発射の法線の重み",
    max: 1,
    min: 0,
    step: 0.01,
    unit: "",
  },
  {
    key: "jumpPreLandingBufferMs",
    label: "着地前入力バッファ",
    max: 400,
    min: 0,
    step: 5,
    unit: "ms",
  },
  {
    key: "groundContactBaseMs",
    label: "接地時間（基本）",
    max: 400,
    min: 10,
    step: 5,
    unit: "ms",
  },
  {
    key: "groundContactFallMsPer100PxPerSec",
    label: "接地時間（落下 100px/s あたり）",
    max: 80,
    min: 0,
    step: 1,
    unit: "ms",
  },
  {
    key: "groundContactMaxMs",
    label: "接地時間（上限）",
    max: 1000,
    min: 50,
    step: 10,
    unit: "ms",
  },
  {
    key: "tipAlignMaxAngleDeg",
    label: "着地の角度上限",
    max: 90,
    min: 0,
    step: 1,
    unit: "°",
  },
  {
    key: "ouchBodyLinearKeep",
    label: "Ouch の運動量残し",
    max: 1,
    min: 0,
    step: 0.01,
    unit: "",
  },
  {
    key: "ouchTumbleAngularImpulseDegPerSec",
    label: "Ouch の転倒",
    max: 720,
    min: 0,
    step: 5,
    unit: "deg/s",
  },
  {
    key: "ouchBodyRestitution",
    label: "体ヒットの反発",
    max: 1,
    min: 0,
    step: 0.05,
    unit: "",
  },
];

export function defaultTunables(): PogoTunables {
  return {
    boostCompressionPx: BOOST_COMPRESSION_PX,
    chargedCompressionPx: CHARGED_COMPRESSION_PX,
    chargeFullMs: CHARGE_FULL_MS,
    groundContactBaseMs: GROUND_CONTACT_BASE_MS,
    groundContactFallMsPer100PxPerSec:
      GROUND_CONTACT_FALL_MS_PER_100_PX_PER_SEC,
    groundContactMaxMs: GROUND_CONTACT_MAX_MS,
    impactSurplusExponent: IMPACT_SURPLUS_EXPONENT,
    impactSurplusGain: IMPACT_SURPLUS_GAIN,
    jumpPreLandingBufferMs: JUMP_PRE_LANDING_BUFFER_MS,
    launchNormalWeight: LAUNCH_NORMAL_WEIGHT,
    launchStickWeight: LAUNCH_STICK_WEIGHT,
    ouchBodyLinearKeep: OUCH_BODY_LINEAR_KEEP,
    ouchBodyRestitution: OUCH_BODY_RESTITUTION,
    ouchTumbleAngularImpulseDegPerSec: OUCH_TUMBLE_ANGULAR_IMPULSE_DEG_PER_SEC,
    rotationAccelDegPerSec2: ROTATION_ACCEL_DEG_PER_SEC2,
    rotationMaxDegPerSec: ROTATION_MAX_DEG_PER_SEC,
    rotationReleaseDecelDegPerSec2: ROTATION_RELEASE_DECEL_DEG_PER_SEC2,
    tipAlignMaxAngleDeg: TIP_ALIGN_MAX_ANGLE_DEG,
    unchargedCompressionPx: UNCHARGED_COMPRESSION_PX,
  };
}

export function mergeTune(overrides: PogoTuneOverrides = {}): PogoTunables {
  return {
    ...defaultTunables(),
    ...overrides,
  };
}

export function patchTuneOverrides(
  overrides: PogoTuneOverrides,
  key: keyof PogoTunables,
  value: number,
): PogoTuneOverrides {
  return { ...overrides, [key]: value };
}
