"use client";

import { useT } from "@/i18n";
import type { TrackerState } from "@/lib/store";
import { fmtDate, todayISO } from "@/lib/format";
import { googleCalendarUrl, reminderIcs, reminderWindow, type Reminder } from "@/lib/reminder";
import { Button, Card } from "@/components/ui";
import { IconCalendar } from "@/components/icons";

const EVERY_DAYS = 3;

/** Adds a repeating "read your meter" event to the user's own calendar. */
export function ReminderCard({ tracker }: { tracker: TrackerState }) {
  const { t, lang } = useT();
  const win = reminderWindow(todayISO(), tracker.nextDate);
  if (!win) return null;

  const reminder = (): Reminder => ({
    ...win,
    everyDays: EVERY_DAYS,
    title: t("reminder.eventTitle"),
    body: t("reminder.eventBody"),
    url: `${window.location.origin}/tracker`,
  });

  const download = () => {
    const blob = new Blob([reminderIcs(reminder())], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "bijlibachat-meter-reminder.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 font-bold text-brand-800">
        <IconCalendar /> {t("reminder.title")}
      </h2>
      <p className="text-sm text-muted">{t("reminder.desc", { days: EVERY_DAYS, date: fmtDate(win.until, lang) })}</p>
      <Button variant="secondary" onClick={download}>
        {t("reminder.ics")}
      </Button>
      <Button variant="ghost" onClick={() => window.open(googleCalendarUrl(reminder()), "_blank", "noopener")}>
        {t("reminder.google")}
      </Button>
    </Card>
  );
}
