import { expect, test } from "vite-plus/test";
import {
  beginHomeTransition,
  homeTransitionDirection,
  isLatestHomeTransition,
} from "./home-transition";

test("ホームから他ページへの遷移を out と判定する", () => {
  expect(homeTransitionDirection("/", "/log")).toBe("out");
  expect(homeTransitionDirection("/", "/works")).toBe("out");
  expect(homeTransitionDirection("/", "/favorites")).toBe("out");
});

test("他ページからホームへの遷移を in と判定する", () => {
  expect(homeTransitionDirection("/log", "/")).toBe("in");
  expect(homeTransitionDirection("/works", "/")).toBe("in");
  expect(homeTransitionDirection("/favorites", "/")).toBe("in");
});

test("ホームが関与しない遷移は方向なしと判定する", () => {
  expect(homeTransitionDirection("/log", "/works")).toBeNull();
  expect(homeTransitionDirection("/", "/")).toBeNull();
  expect(homeTransitionDirection("", "/")).toBeNull();
  expect(homeTransitionDirection("/", "")).toBeNull();
});

test("最後に開始したホーム遷移のトークンだけを最新と判定する", () => {
  const first = beginHomeTransition();
  expect(isLatestHomeTransition(first)).toBe(true);
  const second = beginHomeTransition();
  expect(isLatestHomeTransition(first)).toBe(false);
  expect(isLatestHomeTransition(second)).toBe(true);
});
