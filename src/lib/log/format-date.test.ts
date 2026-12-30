import { expect, test } from "vite-plus/test";
import {
  formatLogDate,
  formatRelativeDate,
  millisecondsUntilNextLocalDay,
} from "./format-date";

const now = new Date(2026, 11, 26);

test("formats a log date in Japanese long style", () => {
  expect(formatLogDate("2026-12-23")).toBe("2026年12月23日");
});

test("counts milliseconds until the next local day", () => {
  expect(
    millisecondsUntilNextLocalDay(new Date(2026, 11, 26, 23, 59, 30, 500)),
  ).toBe(29_500);
});

test.each([
  ["2026-12-26", "今日"],
  ["2026-12-23", "3日前"],
  ["2026-11-26", "30日前"],
  ["2026-11-25", "1か月前"],
  ["2026-10-27", "1か月前"],
  ["2026-09-01", "3か月前"],
  ["2025-12-26", "1年前"],
  ["2025-12-21", "1年前"],
  ["2025-11-26", "1年1か月前"],
  ["2024-10-05", "2年2か月前"],
  ["2027-01-10", "15日後"],
  ["2027-01-25", "30日後"],
  ["2027-01-26", "1か月後"],
  ["2027-02-01", "1か月後"],
  ["2027-03-26", "3か月後"],
  ["2027-12-26", "1年後"],
  ["2028-02-26", "1年2か月後"],
])("formats %s as %s relative to 2026-12-26", (value, expected) => {
  expect(formatRelativeDate(value, now)).toBe(expected);
});

test("handles month-end and leap-day boundaries", () => {
  expect(formatRelativeDate("2026-02-28", new Date(2026, 2, 31))).toBe(
    "1か月前",
  );
  expect(formatRelativeDate("2028-02-29", new Date(2028, 2, 31))).toBe(
    "1か月前",
  );
  expect(formatRelativeDate("2026-01-31", new Date(2026, 2, 31))).toBe(
    "2か月前",
  );
  expect(formatRelativeDate("2026-01-31", new Date(2026, 3, 30))).toBe(
    "3か月前",
  );
  expect(formatRelativeDate("2028-02-29", new Date(2029, 1, 28))).toBe("1年前");
  expect(formatRelativeDate("2029-02-28", new Date(2028, 1, 29))).toBe("1年後");
});
