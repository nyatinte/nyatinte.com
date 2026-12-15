import { describe, expect, it } from "vite-plus/test";
import {
  BOOST_APEX_BODY_HEIGHTS,
  CHARGED_APEX_BODY_HEIGHTS,
} from "./constants";

describe("apex body height scale", () => {
  it("keeps the community base 5 m and boost 7 m ratios with a 1.5 m body", () => {
    expect(CHARGED_APEX_BODY_HEIGHTS).toBe(5 / 1.5);
    expect(BOOST_APEX_BODY_HEIGHTS).toBe(7 / 1.5);
  });
});
