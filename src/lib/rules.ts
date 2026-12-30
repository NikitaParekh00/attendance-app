import type { AttendanceDay, ClockEvent, CompanySettings, DayStatus } from "./types";
import { dateKey, minutesOnDate, parseHm } from "./time";

export function deriveDay(
  userId: string,
  date: string,
  events: ClockEvent[],
  settings: CompanySettings,
): AttendanceDay {
  const dayEvents = events
    .filter((e) => e.userId === userId && dateKey(e.serverTime, settings.timezone) === date)
    .sort((a, b) => a.serverTime.localeCompare(b.serverTime));

  const firstIn = dayEvents.find((e) => e.kind === "in") ?? null;
  const lastOut = [...dayEvents].reverse().find((e) => e.kind === "out") ?? null;

  const shiftStart = parseHm(settings.shiftStart);
  const graceUntil = shiftStart + settings.graceMinutes;
  const halfDayAfter = parseHm(settings.halfDayAfter);

  let lateMinutes = 0;
  if (firstIn) {
    const inMinutes = minutesOnDate(firstIn.serverTime, settings.timezone);
    lateMinutes = Math.max(0, inMinutes - graceUntil);
  }

  let minutesWorked = 0;
  if (firstIn && lastOut && lastOut.serverTime > firstIn.serverTime) {
    minutesWorked = Math.round(
      (new Date(lastOut.serverTime).getTime() - new Date(firstIn.serverTime).getTime()) /
        60000,
    );
  }

  let status: DayStatus = "absent";
  if (firstIn) {
    const inMinutes = minutesOnDate(firstIn.serverTime, settings.timezone);
    const isHalfByTime = inMinutes >= halfDayAfter;
    const isHalfByHours =
      lastOut != null && minutesWorked > 0 && minutesWorked < settings.minHalfDayMinutes;
    if (isHalfByTime || isHalfByHours) status = "half_day";
    else if (lateMinutes > 0) status = "late";
    else status = "present";
  }

  return {
    userId,
    date,
    firstIn: firstIn?.serverTime ?? null,
    lastOut: lastOut?.serverTime ?? null,
    status,
    minutesWorked,
    lateMinutes,
  };
}

export function payableAmount(day: AttendanceDay, dailyRate: number, latePenalty: number) {
  if (day.status === "absent") return 0;
  const base = day.status === "half_day" ? dailyRate / 2 : dailyRate;
  const penalty = day.status === "late" ? latePenalty : 0;
  return Math.max(0, base - penalty);
}
