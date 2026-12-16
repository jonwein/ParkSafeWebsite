// The six major legal holidays: they suspend posted rules that aren't in effect all seven days,
// and they're the "HOLIDAYS" on a sign. The fixtures check both against the app; these cover the
// dates and the wording.
import { describe, expect, it } from 'vitest';
import { formatWindow } from '../../components/map/format';
import type { AspCalendar, AspStatus } from './asp';
import { signStatus, type Window } from './calculator';
import { dateKey, nycDateAfter, nycInstant } from './nycTime';
import { toSign } from './sign';
import { isMajorHoliday } from './timeCalculator';

const monFri = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

function holidays(year: number): string[] {
  const start = nycInstant(year, 1, 1, 12);
  return Array.from({ length: 365 }, (_, offset) => nycDateAfter(start, offset))
    .filter(isMajorHoliday)
    .map((d) => dateKey(d.year, d.month, d.day).slice(5));
}

describe('major legal holidays', () => {
  it('finds the dates, observed days too', () => {
    expect(holidays(2026)).toEqual(['01-01', '05-25', '07-03', '07-04', '09-07', '11-26', '12-25']);
    expect(holidays(2027)).toEqual(['01-01', '05-31', '07-04', '07-05', '09-06', '11-25', '12-24', '12-25', '12-31']);
  });

  it('lifts rules that are not in effect every day', () => {
    const christmas = nycInstant(2026, 12, 25, 12);
    const meter: Window = { days: [...monFri, 'Sat'], startTime: '09:00:00', endTime: '19:00:00' };
    expect(signStatus([meter], christmas, { category: 'MeteredParking' })).toEqual({ kind: 'safe', minutes: 21 * 60 });
    const daily: Window = { ...meter, days: [...monFri, 'Sat', 'Sun'] };
    expect(signStatus([daily], christmas)).toEqual({ kind: 'restricted', minutes: 7 * 60 });
    // In effect every day across two windows
    const split: Window[] = [{ ...meter, days: monFri }, { ...meter, days: ['Sat', 'Sun'] }];
    expect(signStatus(split, christmas)).toEqual({ kind: 'restricted', minutes: 7 * 60 });
  });

  it('lets the 311 calendar decide for street cleaning', () => {
    const cleaning: Window = { days: ['Fri'], startTime: '08:00:00', endTime: '09:30:00' };
    const at = nycInstant(2026, 12, 25, 8, 30);
    const kind = (status?: AspStatus) => {
      const calendar: AspCalendar = new Map(status ? [['2026-12-25', { date: '2026-12-25', status }]] : []);
      return signStatus([cleaning], at, { category: 'StreetCleaning', calendar }).kind;
    };
    expect(kind('suspended')).toBe('safe');
    expect(kind('inEffect')).toBe('restricted');
    expect(kind('noInformation')).toBe('safe');
    expect(kind()).toBe('safe');
  });

  it('keeps a night that runs past the holiday', () => {
    const night: Window = { days: monFri, startTime: '22:00:00', endTime: '06:00:00' };
    expect(signStatus([night], nycInstant(2026, 12, 25, 23))).toEqual({ kind: 'restricted', minutes: 7 * 60 });
  });

  it('reads "& HOLIDAYS" signs', () => {
    const sign = toSign({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [-73.85, 40.57] },
      properties: {
        category: 'NoParking',
        restriction_windows: [
          { days: ['Sat', 'Sun'], start_time: '07:00:00', end_time: '19:00:00', season_start: '05-15', season_end: '09-30', holidays: true },
        ],
      },
    });
    expect(sign.windows.map(formatWindow)).toEqual(['Sat, Sun & holidays, 7 AM–7 PM, May 15–Sep 30']);
    // Memorial Day, and an ordinary Monday
    expect(signStatus(sign.windows, nycInstant(2026, 5, 25, 12))).toEqual({ kind: 'restricted', minutes: 7 * 60 });
    expect(signStatus(sign.windows, nycInstant(2026, 6, 1, 12))).toEqual({ kind: 'safe', minutes: 115 * 60 });
  });
});
