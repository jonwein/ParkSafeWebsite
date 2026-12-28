// Port of Extensions/RestrictionCalculator.swift: whether a sign restricts parking now, and for
// how long. Checked against the iOS app's own output in calculator.test.ts.

import type { AspCalendar } from './asp';
import { parseTime } from './days';
import { nycDateKey } from './nycTime';
import {
  activeWindow,
  endOfRun,
  isAlwaysRestricted,
  nextRestrictionStart,
  seasonContains,
  seasonNextStart,
  suspendedForHoliday,
  type Season,
} from './timeCalculator';

export type RestrictionStatus =
  /** Safe to park, with minutes until the next restriction (undefined when none is coming) */
  | { kind: 'safe'; minutes: number | undefined }
  /** Restricted now, with minutes until it ends */
  | { kind: 'restricted'; minutes: number }
  /** Restricted at all times */
  | { kind: 'neverAvailable' }
  | { kind: 'unknown' };

export type PinColor = 'red' | 'orange' | 'green' | 'gray';

export interface Window {
  days: string[] | null | undefined;
  startTime: string | null | undefined;
  endTime: string | null | undefined;
  /** For a seasonal sign, the part of each year it applies */
  season?: Season;
  /** Applies only on days the public schools are open */
  schoolDays?: boolean;
  /** Applies on major legal holidays too, whatever the weekday ("SATURDAY SUNDAY & HOLIDAYS") */
  onHolidays?: boolean;
}

export interface StatusOptions {
  /** Sign category; "StreetCleaning" is lifted on ASP-suspended days */
  category?: string | null;
  /** The 311 calendar: ASP suspensions and school closures */
  calendar?: AspCalendar;
  /**
   * The days of every window on the sign, when it has more than this one. A sign in effect seven
   * days a week isn't lifted on major legal holidays.
   */
  signDays?: string[];
}

/**
 * Whether the window starting at `start` doesn't apply: out of season, a school-day sign on a day
 * schools are closed, street cleaning on an ASP-suspended day, or a major legal holiday.
 */
function isSuspended(window: Window, start: number, options: StatusOptions): boolean {
  if (window.season && !seasonContains(window.season, start)) return true;
  const day = options.calendar?.get(nycDateKey(start));
  if (window.schoolDays && day?.schoolsOpen === false) return true;
  if (options.category === 'StreetCleaning') {
    if (day?.status === 'suspended') return true;
    // The city's calendar for the day wins over the holiday dates worked out here
    if (day?.status === 'inEffect') return false;
  }
  return suspendedForHoliday(start, window.endTime ?? '', options.signDays ?? window.days ?? [], window.onHolidays ?? false);
}

/**
 * Status of one restriction window at `at`. Special conditions ("COMMERCIAL VEHICLES ONLY",
 * "PERMIT REQUIRED") don't change it: each names who else may park, so for a private car the
 * rule simply applies.
 */
export function windowStatus(window: Window, at: number, options: StatusOptions = {}): RestrictionStatus {
  const { days, startTime, endTime, season, onHolidays = false } = window;
  if (!days?.length || startTime == null || endTime == null) return { kind: 'unknown' };

  if (!parseTime(startTime) || !parseTime(endTime)) return { kind: 'unknown' };

  // 24/7, or 24/7 for part of the year
  if (isAlwaysRestricted(days, startTime, endTime)) {
    if (!season || seasonContains(season, at)) return { kind: 'neverAvailable' };
    return { kind: 'safe', minutes: Math.ceil((seasonNextStart(season, at) - at) / 60_000) };
  }

  const suspended = (start: number) => isSuspended(window, start, options);
  const inForce = activeWindow(days, startTime, endTime, at, suspended, onHolidays);
  if (inForce) return { kind: 'restricted', minutes: Math.ceil((inForce.end - at) / 60_000) };

  // Next start, skipping the ones that don't apply
  let nextStart = nextRestrictionStart(days, startTime, at, season, onHolidays);
  while (nextStart !== undefined && suspended(nextStart)) {
    nextStart = nextRestrictionStart(days, startTime, nextStart, season, onHolidays);
  }
  return {
    kind: 'safe',
    minutes: nextStart === undefined ? undefined : Math.ceil((nextStart - at) / 60_000),
  };
}

/**
 * When the restriction in force at `at` lets up, if a sign has one: the last window to end when they
 * overlap, through any that follow straight on.
 */
function restrictedUntil(windows: Window[], at: number, options: StatusOptions): number | undefined {
  const endInForce = (instant: number) => {
    let last: number | undefined;
    for (const window of windows) {
      const { days, startTime, endTime, onHolidays } = window;
      if (!days || startTime == null || endTime == null) continue;
      const suspended = (start: number) => isSuspended(window, start, options);
      const end = activeWindow(days, startTime, endTime, instant, suspended, onHolidays)?.end;
      if (end !== undefined && (last === undefined || end > last)) last = end;
    }
    return last;
  };
  const end = endInForce(at);
  return end === undefined ? undefined : endOfRun(end, endInForce);
}

/**
 * Status across every window of a sign. Restricted by any window means restricted, until the last
 * of the windows that overlap or follow straight on ends; otherwise the soonest upcoming
 * restriction wins.
 */
export function signStatus(windows: Window[], at: number, options: StatusOptions = {}): RestrictionStatus {
  const signOptions = windows.length > 1 ? { ...options, signDays: windows.flatMap((window) => window.days ?? []) } : options;
  const statuses = windows.map((window) => windowStatus(window, at, signOptions));
  if (!statuses.length) return { kind: 'unknown' };
  if (statuses.some((s) => s.kind === 'neverAvailable')) return { kind: 'neverAvailable' };

  if (statuses.some((s) => s.kind === 'restricted')) {
    const until = restrictedUntil(windows, at, signOptions);
    if (until !== undefined) return { kind: 'restricted', minutes: Math.ceil((until - at) / 60_000) };
  }

  const upcoming = statuses.flatMap((s) => (s.kind === 'safe' ? [s.minutes] : []));
  if (!upcoming.length) return { kind: 'unknown' };
  const known = upcoming.filter((m): m is number => m !== undefined);
  return { kind: 'safe', minutes: known.length ? Math.min(...known) : undefined };
}

/** Pin color and compact label for a status, as on the app's map pins */
export function durationInfo(status: RestrictionStatus): { color: PinColor; text: string | undefined } {
  switch (status.kind) {
    case 'neverAvailable':
      return { color: 'red', text: '24/7' };
    case 'restricted':
      return { color: 'red', text: formatDuration(status.minutes) };
    case 'safe':
      if (status.minutes === undefined) return { color: 'green', text: undefined };
      return {
        color: Math.trunc(status.minutes / 60) >= 24 ? 'green' : 'orange',
        text: formatDuration(status.minutes),
      };
    case 'unknown':
      return { color: 'gray', text: undefined };
  }
}

/** "30m", "2h", "2h 15m", "3d", "3d 4h" */
export function formatDuration(minutes: number): string {
  const hours = Math.trunc(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (hours < 1) return `${minutes}m`;
  if (hours < 24) return remainingMinutes === 0 ? `${hours}h` : `${hours}h ${remainingMinutes}m`;
  const days = Math.trunc(hours / 24);
  const remainingHours = hours % 24;
  return remainingHours === 0 ? `${days}d` : `${days}d ${remainingHours}h`;
}
