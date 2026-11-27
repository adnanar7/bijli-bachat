import { describe, expect, it } from "vitest";
import { monthKey, protectedFromHistory, protectionOutlook, sortUsage } from "../protection";

// Printed history tables from two real IESCO bills (Oct 2026), oldest first.
const protectedBill = [164, 23, 34, 26, 33, 59.5, 60, 113, 192, 165, 172, 136]; // billed protected (120 units)
const nonProtectedBill = [276, 206, 136, 124, 123, 164, 164, 257, 305, 353, 363, 289]; // billed non-protected (254 units)

describe("protectedFromHistory", () => {
  it("matches how both real bills were billed", () => {
    expect(protectedFromHistory(protectedBill)).toBe(true);
    expect(protectedFromHistory(nonProtectedBill)).toBe(false);
  });
  it("200 is fine, 201 is not; needs 6 months", () => {
    expect(protectedFromHistory([200, 200, 200, 200, 200, 200])).toBe(true);
    expect(protectedFromHistory([200, 200, 201, 200, 200, 200])).toBe(false);
    expect(protectedFromHistory([100, 100, 100, 100, 100])).toBeNull();
  });
});

describe("protectionOutlook", () => {
  it("counts months back to protected after crossing", () => {
    expect(protectionOutlook([...nonProtectedBill, 254])).toEqual({ streak: 0, monthsToProtected: 6, lockMonths: 6 });
    expect(protectionOutlook([300, 150, 160])).toEqual({ streak: 2, monthsToProtected: 4, lockMonths: 6 });
  });
  it("is 0 once six months in a row are under the limit", () => {
    expect(protectionOutlook([...protectedBill, 120])?.monthsToProtected).toBe(0);
  });
  it("is unknown when the visible months are few and all under the limit", () => {
    expect(protectionOutlook([150, 160])).toBeNull();
  });
});

describe("month labels", () => {
  it("parses printed formats", () => {
    expect(monthKey("Sep 26")).toBe(202609);
    expect(monthKey("SEPT-2026")).toBe(202609);
    expect(monthKey("Oct 25")).toBe(202510);
    expect(monthKey("LK")).toBeNull();
  });
  it("sorts oldest first, or keeps printed order if unreadable", () => {
    const rows = [{ month: "Feb 26", units: 2 }, { month: "Dec 25", units: 1 }];
    expect(sortUsage(rows).map((r) => r.units)).toEqual([1, 2]);
    const odd = [{ month: "x", units: 2 }, { month: "Dec 25", units: 1 }];
    expect(sortUsage(odd)).toBe(odd);
  });
});

describe("sample bills", () => {
  it("have a printed history that agrees with their protected status, in month order", async () => {
    const { buildSample, SAMPLE_IDS } = await import("@/data/samples");
    for (const id of SAMPLE_IDS) {
      const b = buildSample(id, "2026-11-27");
      expect(protectedFromHistory(b.usageHistory.map((u) => u.units)), id).toBe(b.isProtected);
      expect(sortUsage(b.usageHistory), id).toEqual(b.usageHistory);
    }
    expect(buildSample("lockedout", "2026-11-27").usageHistory.at(-1)?.month).toBe("Oct 26");
  });
});
