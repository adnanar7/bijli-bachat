import { describe, expect, it } from "vitest";
import { googleCalendarUrl, reminderWindow, type Reminder } from "../reminder";

const r: Reminder = {
  start: "2026-11-28",
  until: "2026-12-10",
  everyDays: 3,
  title: "Read your meter, BijliBachat",
  body: "بجلی کا میٹر پڑھیں اور ٹریکر میں لکھیں تاکہ 200 یونٹ سے اوپر نہ جائیں۔ Type the kWh number into the tracker; stay under 200.",
  url: "https://example.app/tracker",
};

describe("googleCalendarUrl", () => {
  it("carries the same dates and repeat rule", () => {
    const u = new URL(googleCalendarUrl(r));
    expect(u.searchParams.get("dates")).toBe("20261128T200000/20261128T201000");
    expect(u.searchParams.get("recur")).toBe("RRULE:FREQ=DAILY;INTERVAL=3;UNTIL=20261210T235959");
  });
});

describe("reminderWindow", () => {
  it("starts tomorrow and ends on the next reading date", () => {
    expect(reminderWindow("2026-11-27", "2026-12-10")).toEqual({ start: "2026-11-28", until: "2026-12-10" });
  });
  it("is null when the reading date is tomorrow or past", () => {
    expect(reminderWindow("2026-12-09", "2026-12-10")).toBeNull();
    expect(reminderWindow("2026-12-12", "2026-12-10")).toBeNull();
  });
});
