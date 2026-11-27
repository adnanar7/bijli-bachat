/**
 * Meter-reading reminder as a calendar event: a repeating event the user adds to their own
 * calendar. No server, no push notifications, nothing stored by us.
 */
import { addDays } from "@/engine/dates";

export interface Reminder {
  /** First reminder day, YYYY-MM-DD. */
  start: string;
  /** Last day reminders may fire (the expected next reading date), YYYY-MM-DD. */
  until: string;
  everyDays: number;
  title: string;
  body: string;
  url: string;
}

const HOUR = "200000"; // 8 pm, floating time = the phone's own time zone
const ymd = (iso: string) => iso.replaceAll("-", "");
const rrule = (r: Reminder) => `FREQ=DAILY;INTERVAL=${r.everyDays};UNTIL=${ymd(r.until)}T235959`;
const dates = (r: Reminder) => `${ymd(r.start)}T${HOUR}/${ymd(r.start)}T201000`;

/** RFC 5545 text escaping. */
const esc = (s: string) =>
  s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** RFC 5545 line folding: at most 75 bytes per line, never splitting a character. */
function fold(line: string): string {
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const b = new TextEncoder().encode(ch).length;
    if (bytes + b > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
      bytes = 0;
    }
    cur += ch;
    bytes += b;
  }
  out.push(cur);
  return out.join("\r\n ");
}

/** .ics file contents (iPhone, Samsung, Outlook, desktop calendars). */
export function reminderIcs(r: Reminder, now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const [start, end] = dates(r).split("/");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//BijliBachat//Meter reminder//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:meter-${ymd(r.start)}-${ymd(r.until)}@bijlibachat`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `RRULE:${rrule(r)}`,
    `SUMMARY:${esc(r.title)}`,
    `DESCRIPTION:${esc(`${r.body}\n${r.url}`)}`,
    `URL:${r.url}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${esc(r.title)}`,
    "TRIGGER:PT0M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .map(fold)
    .join("\r\n");
}

/** Google Calendar "add event" link (most Android phones). */
export function googleCalendarUrl(r: Reminder): string {
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: r.title,
    details: `${r.body}\n${r.url}`,
    dates: dates(r),
    recur: `RRULE:${rrule(r)}`,
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}

/** Reminders run from tomorrow until the next reading date; null when that date is too close or past. */
export function reminderWindow(today: string, nextDate: string): { start: string; until: string } | null {
  const start = addDays(today, 1);
  return start < nextDate ? { start, until: nextDate } : null;
}
