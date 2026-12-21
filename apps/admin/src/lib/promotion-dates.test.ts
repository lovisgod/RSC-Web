import { describe, expect, it } from "vitest";

import { isValidPromotionWindow, parsePromotionDateTime } from "./promotion-dates";

describe("promotion date validation", () => {
  it("rejects oversized years and incomplete dates", () => {
    expect(parsePromotionDateTime("202613-12-21T03:00")).toBeNull();
    expect(parsePromotionDateTime("2026-12-21T03:")).toBeNull();
    expect(parsePromotionDateTime("2101-01-01T00:00")).toBeNull();
  });

  it("rejects impossible dates and end times before the start", () => {
    expect(parsePromotionDateTime("2026-02-30T03:00")).toBeNull();
    expect(isValidPromotionWindow("2026-12-21T03:00", "2026-12-21T02:59")).toBe(false);
  });

  it("accepts a valid date range", () => {
    expect(isValidPromotionWindow("2026-12-21T03:00", "2026-12-22T03:00")).toBe(true);
  });
});
