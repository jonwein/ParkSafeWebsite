// Windows that follow straight on are one restriction: the map says how long the car can't stay,
// not when the first of the sign's windows ends. The fixtures check this against the app too.
import { describe, expect, it } from 'vitest';
import type { AspCalendar } from './asp';
import { durationInfo, signStatus, type Window } from './calculator';
import { nycInstant } from './nycTime';
import { restrictionEndDate } from './timeCalculator';

const HOURS = 60;
const allDay = (days: string[], endTime = '00:00:00'): Window => ({ days, startTime: '00:00:00', endTime });

describe('consecutive windows', () => {
  it('"NO PARKING SATURDAY SUNDAY" lasts until Monday', () => {
    const saturday = nycInstant(2027, 1, 9, 21);
    const status = signStatus([allDay(['Sat', 'Sun'])], saturday, { category: 'NoParking' });
    expect(status).toEqual({ kind: 'restricted', minutes: 27 * HOURS });
    expect(durationInfo(status)).toEqual({ color: 'red', text: '1d 3h' });
    // The same sign written as ending at 23:59
    expect(signStatus([allDay(['Sat', 'Sun'], '23:59:00')], saturday)).toEqual({
      kind: 'restricted',
      minutes: 27 * HOURS - 1,
    });
  });

  it('runs on into another of the sign\'s windows', () => {
    const windows: Window[] = [
      { days: ['Mon'], startTime: '07:00:00', endTime: '10:00:00' },
      { days: ['Mon'], startTime: '10:00:00', endTime: '16:00:00' },
    ];
    expect(signStatus(windows, nycInstant(2027, 1, 11, 8))).toEqual({ kind: 'restricted', minutes: 8 * HOURS });
  });

  it('stops where there is a gap', () => {
    const windows: Window[] = [
      { days: ['Mon'], startTime: '07:00:00', endTime: '10:00:00' },
      { days: ['Mon'], startTime: '10:30:00', endTime: '16:00:00' },
    ];
    expect(signStatus(windows, nycInstant(2027, 1, 11, 8))).toEqual({ kind: 'restricted', minutes: 2 * HOURS });
  });

  it('stops at a day the rule is lifted', () => {
    const calendar: AspCalendar = new Map([['2027-01-12', { date: '2027-01-12', status: 'suspended' }]]);
    const cleaning = [allDay(['Mon', 'Tue', 'Wed'])];
    const monday = nycInstant(2027, 1, 11, 12);
    const kind = { kind: 'restricted' as const };
    expect(signStatus(cleaning, monday, { category: 'StreetCleaning', calendar })).toEqual({ ...kind, minutes: 12 * HOURS });
    expect(signStatus(cleaning, monday, { category: 'StreetCleaning' })).toEqual({ ...kind, minutes: 60 * HOURS });
  });
});

describe('the night after the clocks go forward', () => {
  it('ends at 2 AM, not 3 AM', () => {
    // 2 AM on Sunday, March 14, 2027 doesn't exist, but this window ends at Monday's
    const start = nycInstant(2027, 3, 14, 22);
    expect(restrictionEndDate(start, '02:00:00')).toBe(nycInstant(2027, 3, 15, 2));
  });
});
