import { describe, expect, it } from "vite-plus/test";
import { shouldCountFall } from "./respawn";

describe("shouldCountFall", () => {
  it("キルプレーンへの落下だけを数える", () => {
    expect(shouldCountFall("fall")).toBe(true);
    expect(shouldCountFall("manual")).toBe(false);
  });
});
