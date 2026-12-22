import { describe, expect, it } from "vite-plus/test";
import { spawnBoostSparks, stepBoostSparks } from "./boost-sparks";
import {
  BOOST_BURST_DURATION_MS,
  BOOST_BURST_PARTICLE_COUNT,
  BOOST_SPARK_COLOR,
  BOOST_SPARK_COUNT,
  BOOST_SPARK_LIFETIME_MS,
} from "./constants";

describe("boost sparks", () => {
  it("spawns dense, longer-lived, bright boost sparks", () => {
    expect(BOOST_SPARK_COUNT).toBeGreaterThanOrEqual(24);
    expect(BOOST_BURST_PARTICLE_COUNT).toBeGreaterThanOrEqual(36);
    expect(BOOST_SPARK_LIFETIME_MS).toBeGreaterThan(260);
    expect(BOOST_BURST_DURATION_MS).toBeGreaterThan(420);
    expect(
      BOOST_SPARK_COLOR[0] + BOOST_SPARK_COLOR[1] + BOOST_SPARK_COLOR[2],
    ).toBeGreaterThan(2.5);

    const sparks = spawnBoostSparks({ x: 100, y: 200 });
    expect(sparks).toHaveLength(BOOST_SPARK_COUNT);
    for (const spark of sparks) {
      expect(spark.x).toBe(100);
      expect(spark.y).toBe(200);
      expect(spark.ageMs).toBe(0);
      expect(spark.lifetimeMs).toBe(BOOST_SPARK_LIFETIME_MS);
      expect(spark.vy).toBeLessThan(0);
    }
  });

  it("advances sparks under gravity and expires them at lifetime", () => {
    const initial = spawnBoostSparks({ x: 0, y: 0 });
    const mid = stepBoostSparks(initial, BOOST_SPARK_LIFETIME_MS / 2);
    expect(mid).toHaveLength(BOOST_SPARK_COUNT);
    for (let i = 0; i < mid.length; i += 1) {
      expect(mid[i].ageMs).toBe(BOOST_SPARK_LIFETIME_MS / 2);
      expect(mid[i].vy).toBeGreaterThan(initial[i].vy);
    }
    const expired = stepBoostSparks(mid, BOOST_SPARK_LIFETIME_MS / 2);
    expect(expired).toHaveLength(0);
  });
});
