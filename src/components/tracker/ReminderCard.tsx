"use client";

import { useT } from "@/i18n";
import type { TrackerState } from "@/lib/store";
import { fmtDate, todayISO } from "@/lib/format";
import { googleCalendarUrl, reminderWindow } from "@/lib/reminder";
import { Button, Card } from "@/components/ui";
import { IconCalendar } from "@/components/icons";

const EVERY_DAYS = 3;

/** Adds a repeating "read your meter" event to the user's Google Calendar. */
export function ReminderCard({ tracker }: { tracker: TrackerState }) {
  const { t, lang } = useT();
  const win = reminderWindow(todayISO(), tracker.nextDate);
  if (!win) return null;

  const open = () => {
    const url = googleCalendarUrl({
      ...win,
      everyDays: EVERY_DAYS,
      title: t("reminder.eventTitle"),
      body: t("reminder.eventBody"),
      url: `${window.location.origin}/tracker`,
    });
    window.open(url, "_blank", "noopener");
  };

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 font-bold text-brand-800">
        <IconCalendar /> {t("reminder.title")}
      </h2>
      <p className="text-sm text-muted">{t("reminder.desc", { days: EVERY_DAYS, date: fmtDate(win.until, lang) })}</p>
      <Button onClick={open}>
        <IconCalendar size={18} /> {t("reminder.google")}
      </Button>
    </Card>
  );
}
