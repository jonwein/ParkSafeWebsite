import { describe, expect, it } from 'vitest';
import {
  calendarFile,
  directionsUrl,
  formatMoveBy,
  formatTimeLeft,
  googleCalendarUrl,
  parseMoveBy,
  parseSharedCar,
} from './sharedCar';

// The link the app writes for a car on the Upper West Side (SharedCarLinkTests in the app has
// the same one)
const FULL =
  '#v=1&ll=40.78981,-73.97110&by=2026-12-16T08:30-05:00' +
  '&what=Street%20cleaning%2C%20Tue%208:30%E2%80%9310%20AM&at=W%2086th%20St%20%26%20Columbus%20Ave' +
  '&sign=P-12345%7C40.789900,-73.971200';

describe('parseSharedCar', () => {
  it('reads every part of a full link', () => {
    expect(parseSharedCar(FULL)).toEqual({
      lat: 40.78981,
      lng: -73.9711,
      moveBy: Date.UTC(2026, 11, 16, 13, 30),
      what: 'Street cleaning, Tue 8:30–10 AM',
      address: 'W 86th St & Columbus Ave',
    });
  });

  it('needs only the version and the place', () => {
    expect(parseSharedCar('#v=1&ll=40.78981,-73.9711')).toEqual({
      lat: 40.78981,
      lng: -73.9711,
      moveBy: undefined,
      what: undefined,
      address: undefined,
    });
    expect(parseSharedCar('v=1&ll=40.78981,-73.9711')?.lat).toBe(40.78981);
  });

  it('turns down links it cannot show', () => {
    expect(parseSharedCar('')).toBeUndefined();
    expect(parseSharedCar('#ll=40.78981,-73.9711')).toBeUndefined(); // no version
    expect(parseSharedCar('#v=2&ll=40.78981,-73.9711')).toBeUndefined(); // a newer version
    expect(parseSharedCar('#v=1')).toBeUndefined();
    expect(parseSharedCar('#v=1&ll=40.78981')).toBeUndefined();
    expect(parseSharedCar('#v=1&ll=abc,def')).toBeUndefined();
    expect(parseSharedCar('#v=1&ll=40.78981,-73.9711,5')).toBeUndefined();
    expect(parseSharedCar('#v=1&ll=1e1,-73.9711')).toBeUndefined();
    expect(parseSharedCar('#v=1&ll=%E0%A4%A,-73.9711')).toBeUndefined(); // bad escape
    expect(parseSharedCar('#v=1&ll=34.0522,-118.2437')).toBeUndefined(); // Los Angeles
    expect(parseSharedCar('#v=1&ll=-73.9711,40.78981')).toBeUndefined(); // swapped
  });

  it('keeps the first of a repeated part', () => {
    expect(parseSharedCar('#v=1&ll=40.78981,-73.9711&ll=40.7,-74.0')?.lat).toBe(40.78981);
  });

  it('reads + as a plus, not a space', () => {
    expect(parseSharedCar('#v=1&ll=40.78981,-73.9711&what=A+B')?.what).toBe('A+B');
  });

  it('drops a move-by time it cannot read, but keeps the car', () => {
    const car = parseSharedCar('#v=1&ll=40.78981,-73.9711&by=next%20Tuesday&what=Street%20cleaning');
    expect(car?.moveBy).toBeUndefined();
    expect(car?.what).toBe('Street cleaning');
  });

  it('tidies and shortens text', () => {
    const long = 'x'.repeat(300);
    const car = parseSharedCar(`#v=1&ll=40.78981,-73.9711&what=%20a%0A%0Ab%09%20&at=${long}`);
    expect(car?.what).toBe('a b');
    expect(car?.address).toHaveLength(120);
    expect(car?.address?.endsWith('…')).toBe(true);
    expect(parseSharedCar('#v=1&ll=40.78981,-73.9711&at=%20%20')?.address).toBeUndefined();
  });
});

describe('parseMoveBy', () => {
  it('needs a time zone offset', () => {
    expect(parseMoveBy('2026-12-16T08:30-05:00')).toBe(Date.UTC(2026, 11, 16, 13, 30));
    expect(parseMoveBy('2026-07-16T08:30-04:00')).toBe(Date.UTC(2026, 6, 16, 12, 30));
    expect(parseMoveBy('2026-12-16T13:30:00Z')).toBe(Date.UTC(2026, 11, 16, 13, 30));
    expect(parseMoveBy('2026-12-16T08:30')).toBeUndefined();
    expect(parseMoveBy('2026-12-16')).toBeUndefined();
    expect(parseMoveBy('2026-13-45T08:30-05:00')).toBeUndefined();
    expect(parseMoveBy(undefined)).toBeUndefined();
  });

  it('reads the hours around the daylight saving changes', () => {
    // 1:30 AM happens twice on Nov 1, 2026: once at -04:00, then again at -05:00
    expect(parseMoveBy('2026-11-01T01:30-04:00')).toBe(Date.UTC(2026, 10, 1, 5, 30));
    expect(parseMoveBy('2026-11-01T01:30-05:00')).toBe(Date.UTC(2026, 10, 1, 6, 30));
    expect(parseMoveBy('2026-03-08T03:30-04:00')).toBe(Date.UTC(2026, 2, 8, 7, 30));
  });
});

describe('wording', () => {
  // Monday, Dec 14, 2026, 10:00 AM in New York
  const now = Date.UTC(2026, 11, 14, 15, 0);

  it('writes the move-by time like the app', () => {
    expect(formatMoveBy(Date.UTC(2026, 11, 14, 22, 0), now)).toBe('Today 5:00 PM');
    expect(formatMoveBy(Date.UTC(2026, 11, 15, 4, 59), now)).toBe('Today 11:59 PM');
    expect(formatMoveBy(Date.UTC(2026, 11, 15, 5, 0), now)).toBe('Tomorrow 12:00 AM');
    expect(formatMoveBy(Date.UTC(2026, 11, 16, 13, 30), now)).toBe('Wed 8:30 AM');
    expect(formatMoveBy(Date.UTC(2026, 11, 20, 13, 30), now)).toBe('Sun 8:30 AM');
    expect(formatMoveBy(Date.UTC(2026, 11, 21, 13, 30), now)).toBe('Mon, Dec 21, 8:30 AM');
    expect(formatMoveBy(Date.UTC(2026, 11, 11, 13, 30), now)).toBe('Fri, Dec 11, 8:30 AM');
  });

  it('counts New York days, not the visitor’s', () => {
    // 11 PM in New York is already tomorrow in UTC
    expect(formatMoveBy(Date.UTC(2026, 11, 15, 4, 0), now)).toBe('Today 11:00 PM');
  });

  it('says how long is left', () => {
    expect(formatTimeLeft(now + 3 * 86_400_000 + 5 * 3_600_000, now)).toBe('in 3 days');
    expect(formatTimeLeft(now + 2 * 86_400_000, now)).toBe('in 2 days');
    expect(formatTimeLeft(now + 45 * 3_600_000 + 59 * 60_000, now)).toBe('in 1 day 21 hours');
    expect(formatTimeLeft(now + 25 * 3_600_000, now)).toBe('in 1 day 1 hour');
    expect(formatTimeLeft(now + 24 * 3_600_000, now)).toBe('in 1 day');
    expect(formatTimeLeft(now + 23 * 3_600_000 + 59 * 60_000, now)).toBe('in 23 hours');
    expect(formatTimeLeft(now + 3_600_000, now)).toBe('in 1 hour');
    expect(formatTimeLeft(now + 45 * 60_000 + 30_000, now)).toBe('in 45 minutes');
    expect(formatTimeLeft(now + 60_000, now)).toBe('in 1 minute');
    expect(formatTimeLeft(now + 30_000, now)).toBe('now');
    expect(formatTimeLeft(now, now)).toBe('now');
    expect(formatTimeLeft(now - 1, now)).toBeUndefined();
  });
});

describe('calendar', () => {
  const car = {
    lat: 40.78981,
    lng: -73.9711,
    moveBy: Date.UTC(2026, 11, 16, 13, 30),
    what: 'Street cleaning, Tue 8:30–10 AM',
    address: 'W 86th St, Apt; 4',
  };
  const page = 'https://share.parksafeapp.com/car#v=1&ll=40.78981,-73.9711';

  it('writes an event with an alert half an hour ahead', () => {
    const ics = calendarFile(car, page, Date.UTC(2026, 11, 14, 15, 0), 'abc');
    const lines = ics.split('\r\n');
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines).toContain('UID:abc@parksafeapp.com');
    expect(lines).toContain('DTSTAMP:20261214T150000Z');
    expect(lines).toContain('DTSTART:20261216T133000Z');
    expect(lines).toContain('DTEND:20261216T134500Z');
    expect(lines).toContain('SUMMARY:Move the car');
    expect(lines).toContain('LOCATION:W 86th St\\, Apt\\; 4');
    expect(lines).toContain('GEO:40.78981;-73.9711');
    // Commas in the link are escaped like any other text
    expect(lines).toContain(
      `DESCRIPTION:Street cleaning\\, Tue 8:30–10 AM\\nWhere it's parked: ${page.replace(/,/g, '\\,')}`,
    );
    expect(lines).toContain('TRIGGER:-PT30M');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('fills in Google Calendar', () => {
    const url = new URL(googleCalendarUrl(car, page));
    expect(url.origin + url.pathname).toBe('https://calendar.google.com/calendar/render');
    expect(url.searchParams.get('action')).toBe('TEMPLATE');
    expect(url.searchParams.get('text')).toBe('Move the car');
    expect(url.searchParams.get('dates')).toBe('20261216T133000Z/20261216T134500Z');
    expect(url.searchParams.get('location')).toBe('W 86th St, Apt; 4');
    expect(url.searchParams.get('details')).toContain(page);
  });

  it('places a car with no address by its coordinates', () => {
    const ics = calendarFile({ ...car, address: undefined }, page, 0, 'x');
    expect(ics).toContain('LOCATION:40.78981\\,-73.9711');
  });
});

describe('directions', () => {
  it('walks there in Apple or Google Maps', () => {
    const car = { lat: 40.78981, lng: -73.9711 };
    expect(directionsUrl(car, true)).toBe('https://maps.apple.com/?daddr=40.78981,-73.9711&dirflg=w');
    expect(directionsUrl(car, false)).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=40.78981,-73.9711&travelmode=walking',
    );
  });
});
