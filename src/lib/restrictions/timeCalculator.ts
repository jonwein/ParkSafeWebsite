// Port of Shared/RestrictionTimeCalculator.swift: when restrictions start and end, in New York time

import { parseTime, weekdayNumber } from './days';
import { nycDateAfter, nycInstant, nycParts } from './nycTime';

/**
 * The part of each year a seasonal sign applies ("NO PARKING ANYTIME MAY 15 - SEPT 30"), from the
 * backend's "MM-DD" season_start/season_end. A season can run over New Year. Port of Season.
 */
export interface Season {
  startMonth: number;
  startDay: number;
  endMonth: number;
  endDay: number;
}

export function parseSeason(start: string | null | undefined, end: string | null | undefined): Season | undefined {
  const parse = (text: string | null | undefined) => {
    const parts = (text ?? '').split('-').filter(Boolean).map(Number);
    if (parts.length !== 2 || !parts.every(Number.isInteger)) return undefined;
    const [month, day] = parts;
    return month >= 1 && month <= 12 && day >= 1 && day <= 31 ? { month, day } : undefined;
  };
  const from = parse(start);
  const to = parse(end);
  if (!from || !to) return undefined;
  return { startMonth: from.month, startDay: from.day, endMonth: to.month, endDay: to.day };
}

/** Whether the instant's New York day falls in the season */
export function seasonContains(season: Season, instant: number): boolean {
  const { month, day } = nycParts(instant);
  const date = month * 100 + day;
  const start = season.startMonth * 100 + season.startDay;
  const end = season.endMonth * 100 + season.endDay;
  return start <= end ? date >= start && date <= end : date >= start || date <= end;
}

/** `instant` if it's in season, otherwise the start (midnight, New York) of the next season */
export function seasonNextStart(season: Season, instant: number): number {
  if (seasonContains(season, instant)) return instant;
  const { year } = nycParts(instant);
  const thisYear = nycInstant(year, season.startMonth, season.startDay);
  return thisYear > instant ? thisYear : nycInstant(year + 1, season.startMonth, season.startDay);
}

/**
 * Whether a New York date is one of the six major legal holidays, or the day one is observed.
 * Port of MajorHoliday. Both rules are in the city's traffic rules (34 RCNY):
 * - 4-08(a)(7): stopping, standing, parking and meter rules are suspended on New Year's Day,
 *   Memorial Day, Independence Day, Labor Day, Thanksgiving and Christmas, except where the signs
 *   are in effect seven days a week. When New Year's, July 4 or Christmas is observed on another
 *   day, on both days.
 * - 4-01: "Holiday" on a sign means these six.
 * The other holidays lift street cleaning only, and those come from the 311 calendar.
 */
export function isMajorHoliday(date: { year: number; month: number; day: number; weekday: number }): boolean {
  const { year, month, day, weekday } = date;
  const isMonday = weekday === 2;
  const isFriday = weekday === 6;
  if (month === 5 && isMonday && day >= 25) return true; // Memorial Day: last Monday
  if (month === 9 && isMonday && day <= 7) return true; // Labor Day: first Monday
  if (month === 11 && weekday === 5 && day >= 22 && day <= 28) return true; // Thanksgiving: fourth Thursday
  if (isFixedHoliday(month, day)) return true;
  // One on a Saturday is observed the Friday before, one on a Sunday the Monday after
  if (!isFriday && !isMonday) return false;
  const neighbor = new Date(Date.UTC(year, month - 1, day + (isFriday ? 1 : -1)));
  return isFixedHoliday(neighbor.getUTCMonth() + 1, neighbor.getUTCDate());
}

function isFixedHoliday(month: number, day: number): boolean {
  return (month === 1 && day === 1) || (month === 7 && day === 4) || (month === 12 && day === 25);
}

/**
 * Whether the window starting at `start` is suspended for a major legal holiday. Signs in effect
 * seven days a week (`signDays`: the days of every window on the sign) and signs naming holidays
 * (`onHolidays`) stay in effect. The days are only counted on a holiday: this runs for every pin.
 */
export function suspendedForHoliday(start: number, endTime: string, signDays: string[], onHolidays: boolean): boolean {
  if (onHolidays || !isMajorHoliday(nycParts(start)) || isEveryDay(signDays)) return false;
  // The suspension ends at midnight. A window that runs past it is back in force then, so it's
  // kept whole: calling the night clear would miss the morning after.
  const end = restrictionEndDate(start, endTime);
  const next = nycDateAfter(start, 1);
  return end !== undefined && end <= nycInstant(next.year, next.month, next.day);
}

/** Whether `days` (every window's, together) name all seven days of the week */
export function isEveryDay(days: string[]): boolean {
  return new Set(days.map(weekdayNumber).filter((w) => w !== undefined)).size === 7;
}

/**
 * The next restriction start after `after` for a days/start-time rule, in season if it has one.
 * `onHolidays`: it applies on major legal holidays too, whatever the weekday.
 */
export function nextRestrictionStart(
  days: string[],
  startTime: string,
  after: number,
  season?: Season,
  onHolidays = false,
): number | undefined {
  if (!season) return nextStartIgnoringSeason(days, startTime, after, onHolidays);
  // Search from the season's start when out of season, and again past a season's end
  let from = after;
  for (let attempt = 0; attempt < 3; attempt++) {
    const seasonStart = seasonNextStart(season, from);
    const searchFrom = seasonStart > from ? seasonStart - 1000 : from;
    const start = nextStartIgnoringSeason(days, startTime, searchFrom, onHolidays);
    if (start === undefined) return undefined;
    if (seasonContains(season, start)) return start;
    from = start;
  }
  return undefined;
}

function nextStartIgnoringSeason(
  days: string[],
  startTime: string,
  after: number,
  onHolidays: boolean,
): number | undefined {
  if (!days.length) return undefined;
  const time = parseTime(startTime);
  if (!time) return undefined;
  const weekdays = days.map(weekdayNumber).filter((w): w is number => w !== undefined);
  if (!weekdays.length) return undefined;

  let soonest: number | undefined;
  for (let offset = 0; offset < 8; offset++) {
    const date = nycDateAfter(after, offset);
    if (!weekdays.includes(date.weekday) && !(onHolidays && isMajorHoliday(date))) continue;
    const start = nycInstant(date.year, date.month, date.day, time.hour, time.minute);
    if (start > after && (soonest === undefined || start < soonest)) soonest = start;
  }
  return soonest;
}

/** Next notification time: the next restriction start minus the lead time */
export function nextNotificationTime(
  days: string[],
  startTime: string,
  leadTimeMinutes: number,
  after: number,
): number | undefined {
  // The first start whose notification is still ahead
  const lead = leadTimeMinutes * 60_000;
  const start = nextRestrictionStart(days, startTime, after + lead);
  return start === undefined ? undefined : start - lead;
}

/**
 * The window of a days/start/end rule in force at `now`, if any. A window starts on one of
 * `days` and lasts at most 24 hours, running past midnight when it ends before it starts
 * ("Mon 10PM-6AM" is Monday night into Tuesday morning), so only yesterday's and today's
 * windows can contain `now`. `isSuspended` says whether the window starting at an instant
 * doesn't apply (street cleaning on an ASP-suspended day). `onHolidays`: windows start on major
 * legal holidays too.
 */
export function activeWindow(
  days: string[],
  startTime: string,
  endTime: string,
  now: number,
  isSuspended: (start: number) => boolean = () => false,
  onHolidays = false,
): { start: number; end: number } | undefined {
  const time = parseTime(startTime);
  if (!time) return undefined;
  const weekdays = new Set(days.map(weekdayNumber).filter((w) => w !== undefined));

  for (const offset of [-1, 0]) {
    const date = nycDateAfter(now, offset);
    if (!weekdays.has(date.weekday) && !(onHolidays && isMajorHoliday(date))) continue;
    const start = nycInstant(date.year, date.month, date.day, time.hour, time.minute);
    if (start > now) continue;
    const end = restrictionEndDate(start, endTime);
    if (end === undefined || end <= now || isSuspended(start)) continue;
    return { start, end };
  }
  return undefined;
}

/**
 * When a restriction in force lets up: `end`, unless another window takes over by then. "NO PARKING
 * SATURDAY SUNDAY" is a window for each day, midnight to midnight, and Saturday's end read as when
 * the car could stay. `endInForce`: when the sign's window in force at an instant ends, the last to
 * end if several.
 */
export function endOfRun(end: number, endInForce: (at: number) => number | undefined): number {
  // A week of them is as far as a sign's days go before they repeat
  const limit = end + 7 * 86_400_000;
  while (end < limit) {
    // A minute on, as a window until midnight can be written as ending at 23:59
    const next = endInForce(end + 60_000);
    if (next === undefined || next <= end) break;
    end = next;
  }
  return end;
}

/** When a restriction that started at `start` ends; an end at or before the start is the next day */
export function restrictionEndDate(start: number, endTime: string): number | undefined {
  const time = parseTime(endTime);
  if (!time) return undefined;
  const { year, month, day } = nycParts(start);
  const end = nycInstant(year, month, day, time.hour, time.minute);
  if (end > start) return end;
  // Set on the next day's own clock: the night after the clocks went forward, a day added to a 2 AM
  // that never came was 3 AM
  return nycInstant(year, month, day + 1, time.hour, time.minute);
}

/** Every day (or a keyword like "daily") and a 24-hour window */
export function isAlwaysRestricted(
  days: string[] | null | undefined,
  startTime: string | null | undefined,
  endTime: string | null | undefined,
): boolean {
  if (!days?.length || startTime == null || endTime == null) return false;

  const hasAllDaysKeyword = days
    .map((day) => day.toLowerCase().replace(/^[ \t]+|[ \t]+$/g, ''))
    .some((day) =>
      ['daily', 'every', 'all day', 'anytime', 'at all times'].some((keyword) => day.includes(keyword)),
    );
  const uniqueWeekdays = new Set(days.map(weekdayNumber).filter((w) => w !== undefined));
  if (uniqueWeekdays.size < 7 && !hasAllDaysKeyword) return false;

  const start = parseTime(startTime);
  const end = parseTime(endTime);
  if (!start || !end) return false;
  const startTotal = start.hour * 60 + start.minute;
  const endTotal = end.hour * 60 + end.minute;
  return (
    startTotal === endTotal ||
    (startTotal === 0 && endTotal >= 1439) ||
    (start.hour === 0 && start.minute === 0 && end.hour === 24 && end.minute === 0)
  );
}
