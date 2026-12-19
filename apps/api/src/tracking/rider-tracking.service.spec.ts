import { describe, expect, it } from "vitest";

import { parseTrackerDate } from "./rider-tracking.service";

describe("parseTrackerDate", () => {
  it("interprets a timezone-free NavNaija timestamp as UTC", () => {
    expect(parseTrackerDate("2026-12-19T21:24:01")?.toISOString()).toBe("2026-12-19T21:24:01.000Z");
  });

  it("preserves an explicit timezone", () => {
    expect(parseTrackerDate("2026-12-19T22:24:01+01:00")?.toISOString()).toBe(
      "2026-12-19T21:24:01.000Z",
    );
  });

  it("rejects missing or invalid timestamps", () => {
    expect(parseTrackerDate(undefined)).toBeNull();
    expect(parseTrackerDate("invalid")).toBeNull();
  });
});
