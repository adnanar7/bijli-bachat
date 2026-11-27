import { describe, expect, it } from "vitest";
import { authErrorKey, isEmptyLocal, mergeSnapshots, needsWelcome, parseSnapshot, toSnapshot, type SyncedState } from "../cloudData";
import { buildSample, SAMPLE_IDS } from "@/data/samples";
import { defaultAppliances } from "@/data/appliances";

const bill = buildSample(SAMPLE_IDS[0], "2026-11-27");

const h = (billId: string, savedAt: string) => ({
  id: `h-${billId}-${savedAt}`,
  billId,
  billingMonth: "Nov 2026",
  readingDate: "2026-11-10",
  units: 150,
  isProtected: true,
  total: 2500,
  sample: false,
  savedAt,
});

const empty: SyncedState = { bill: null, tracker: null, appliances: defaultAppliances(), history: [] };
const local: SyncedState = {
  bill,
  tracker: { billId: bill.id, prevReading: 1000, prevDate: "2026-11-10", nextDate: "2026-12-10", readings: [] },
  appliances: defaultAppliances(),
  history: [h("a", "2026-11-01T00:00:00.000Z")],
};

describe("toSnapshot / parseSnapshot", () => {
  it("round-trips and validates", () => {
    const snap = toSnapshot(local, "2026-11-27T10:00:00.000Z");
    expect(parseSnapshot(snap)).toEqual(snap);
  });

  it("drops undefined values (Firestore rejects them)", () => {
    const withUndef = { ...local, appliances: [{ ...local.appliances[0], name: undefined }] };
    const snap = toSnapshot(withUndef, "2026-11-27T10:00:00.000Z");
    expect("name" in snap.appliances[0]).toBe(false);
  });

  it("rejects malformed or foreign documents", () => {
    expect(parseSnapshot(null)).toBeNull();
    expect(parseSnapshot({ v: 2 })).toBeNull();
    expect(parseSnapshot({ ...toSnapshot(local, "x"), history: "nope" })).toBeNull();
  });

  it("strips unknown keys such as PII from downloaded data", () => {
    const snap = { ...toSnapshot(local, "x"), customerName: "Ali", cnic: "12345-1234567-1" };
    const parsed = parseSnapshot(snap)!;
    expect(parsed).not.toHaveProperty("customerName");
    expect(parsed).not.toHaveProperty("cnic");
  });

  it("never includes drafts or AI text", () => {
    const snap = toSnapshot({ ...local, draft: { x: 1 }, explainCache: { k: "t" } } as unknown as SyncedState, "x");
    expect(Object.keys(snap).sort()).toEqual(["appliances", "bill", "history", "tracker", "updatedAt", "v"]);
  });
});

describe("mergeSnapshots", () => {
  const cloud = toSnapshot(
    { ...local, bill: { ...bill, unitsConsumed: 190 }, history: [h("b", "2026-11-05T00:00:00.000Z")] },
    "2026-11-20T00:00:00.000Z",
  );

  it("keeps local when there is no cloud copy", () => {
    expect(mergeSnapshots(local, "2026-11-01T00:00:00.000Z", null)).toBe(local);
  });

  it("an empty device takes the cloud copy", () => {
    expect(isEmptyLocal(empty)).toBe(true);
    expect(mergeSnapshots(empty, "2026-11-30T00:00:00.000Z", cloud).bill?.unitsConsumed).toBe(190);
  });

  it("newer cloud wins for bill; history is a union", () => {
    const m = mergeSnapshots(local, "2026-11-10T00:00:00.000Z", cloud);
    expect(m.bill?.unitsConsumed).toBe(190);
    expect(m.history.map((x) => x.billId)).toEqual(["b", "a"]);
  });

  it("newer local wins for bill", () => {
    const m = mergeSnapshots(local, "2026-11-25T00:00:00.000Z", cloud);
    expect(m.bill?.unitsConsumed).toBe(bill.unitsConsumed);
  });

  it("history dedupes by billId keeping the newest save, max 36", () => {
    const many = Array.from({ length: 40 }, (_, i) => h(`m${i}`, `2026-10-${String((i % 28) + 1).padStart(2, "0")}T00:00:00.000Z`));
    const m = mergeSnapshots(
      { ...local, history: [h("a", "2026-11-26T00:00:00.000Z"), ...many] },
      "2026-11-26T00:00:00.000Z",
      toSnapshot({ ...local, history: [h("a", "2026-11-02T00:00:00.000Z")] }, "2026-11-01T00:00:00.000Z"),
    );
    expect(m.history).toHaveLength(36);
    expect(m.history.filter((x) => x.billId === "a")).toHaveLength(1);
    expect(m.history[0].savedAt).toBe("2026-11-26T00:00:00.000Z");
  });
});

describe("needsWelcome", () => {
  const fresh = { welcomed: false, signedIn: false, hasData: false };
  it("sends only a brand-new visitor on an app page to /welcome", () => {
    expect(needsWelcome("/", fresh)).toBe(true);
    expect(needsWelcome("/tracker", fresh)).toBe(true);
  });
  it("never blocks sign-in, sample or about pages", () => {
    for (const p of ["/welcome", "/login", "/signup", "/sample", "/about"]) expect(needsWelcome(p, fresh)).toBe(false);
  });
  it("skips returning users", () => {
    expect(needsWelcome("/", { ...fresh, welcomed: true })).toBe(false);
    expect(needsWelcome("/", { ...fresh, signedIn: true })).toBe(false);
    expect(needsWelcome("/", { ...fresh, hasData: true })).toBe(false);
  });
});

describe("authErrorKey", () => {
  it("maps Firebase codes to messages and never leaks which part of a login was wrong", () => {
    expect(authErrorKey("auth/user-not-found")).toBe("wrongLogin");
    expect(authErrorKey("auth/wrong-password")).toBe("wrongLogin");
    expect(authErrorKey("auth/invalid-credential")).toBe("wrongLogin");
    expect(authErrorKey("auth/email-already-in-use")).toBe("emailInUse");
    expect(authErrorKey("auth/weak-password")).toBe("weakPassword");
    expect(authErrorKey("auth/unauthorized-domain")).toBe("badDomain");
    expect(authErrorKey("auth/something-new")).toBe("generic");
  });
});
