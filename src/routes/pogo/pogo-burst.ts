import { BOOST_BURST_DURATION_MS } from "../../lib/pogo/constants";

export type BoostBurstState = {
  readonly active: boolean;
  readonly burstId: number;
  readonly lastLaunchCount: number;
  readonly remainingMs: number;
};

export function createBoostBurstState(initialLaunchCount = 0): BoostBurstState {
  return {
    active: false,
    burstId: 0,
    lastLaunchCount: initialLaunchCount,
    remainingMs: 0,
  };
}

export function stepBoostBurst(
  state: BoostBurstState,
  boostLaunchCount: number,
  dtMs: number,
): BoostBurstState {
  if (boostLaunchCount > state.lastLaunchCount) {
    return {
      active: true,
      burstId: boostLaunchCount,
      lastLaunchCount: boostLaunchCount,
      remainingMs: BOOST_BURST_DURATION_MS,
    };
  }
  if (!state.active) {
    return state;
  }
  const remainingMs = Math.max(0, state.remainingMs - Math.max(0, dtMs));
  return {
    active: remainingMs > 0,
    burstId: state.burstId,
    lastLaunchCount: state.lastLaunchCount,
    remainingMs,
  };
}
