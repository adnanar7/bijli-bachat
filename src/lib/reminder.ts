/**
 * Meter-reading reminder as a repeating Google Calendar event the user adds themselves.
 * No server, no push notifications, nothing stored by us.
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

/** Google Calendar "add event" link. */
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

/**
 * Reminders run from tomorrow until the next reading date. If that date is tomorrow or already
 * past (an older bill), roll it forward in 30-day cycles, since DISCOs read about monthly.
 */
export function reminderWindow(today: string, nextDate: string): { start: string; until: string } {
  const start = addDays(today, 1);
  let until = nextDate;
  while (until <= start) until = addDays(until, 30);
  return { start, until };
}
