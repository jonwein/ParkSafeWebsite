// A parked car shared from the iOS app (2.5 and later):
//
//   https://share.parksafeapp.com/car#v=1&ll=40.78981,-73.97110&by=2026-12-16T08:30-05:00
//     &what=Street%20cleaning%2C%20Tue%208%3A30%E2%80%9310%20AM&at=W%2086th%20St&sign=…
//
// Everything is in the fragment, which browsers never send to a server: the car's location
// stays out of our server and its logs. The app writes the link (SharedCarLink.swift) and reads
// it back when it opens one; this page reads it for everyone else. `sign` is for the app.

import { isInNyc } from './tiles';

export interface SharedCar {
  lat: number;
  lng: number;
  /** When the car has to move by (epoch ms); undefined when the app had no move-by time */
  moveBy?: number;
  /** The rule as the app writes it: "Street cleaning, Tue 8:30–10 AM" */
  what?: string;
  /** The address the app shows for the car */
  address?: string;
}

export const LINK_VERSION = '1';

/** Longest `what` or `at` kept; the app's are far shorter */
const MAX_TEXT = 120;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The car in a link's fragment, or undefined when it isn't a ParkSafe car this page can show */
export function parseSharedCar(fragment: string): SharedCar | undefined {
  const params = new Map<string, string>();
  for (const part of fragment.replace(/^#/, '').split('&')) {
    if (!part) continue;
    const eq = part.indexOf('=');
    const key = eq === -1 ? part : part.slice(0, eq);
    let value: string;
    try {
      // decodeURIComponent, not URLSearchParams: that reads "+" as a space
      value = decodeURIComponent(eq === -1 ? '' : part.slice(eq + 1));
    } catch {
      return undefined;
    }
    if (!params.has(key)) params.set(key, value);
  }

  if (params.get('v') !== LINK_VERSION) return undefined;
  const ll = /^(-?\d{1,3}(?:\.\d{1,8})?),(-?\d{1,3}(?:\.\d{1,8})?)$/.exec(params.get('ll') ?? '');
  if (!ll) return undefined;
  const lat = Number(ll[1]);
  const lng = Number(ll[2]);
  // Sign data covers New York City only, and the app never shares a car outside it
  if (!isInNyc(lng, lat)) return undefined;

  return {
    lat,
    lng,
    moveBy: parseMoveBy(params.get('by')),
    what: cleanText(params.get('what')),
    address: cleanText(params.get('at')),
  };
}

/** "2026-12-16T08:30-05:00" (seconds and "Z" allowed too); an offset is required */
export function parseMoveBy(value: string | undefined): number | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return undefined;
  const time = Date.parse(value);
  return Number.isNaN(time) ? undefined : time;
}

function cleanText(value: string | undefined): string | undefined {
  // Control characters out, runs of spaces to one
  const text = value
    ?.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return undefined;
  return text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT - 1)}…` : text;
}

// MARK: Wording

const nycDay = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const nycWeekday = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short' });
const nycMonthDay = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric' });
const nycClock = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });

/** Whole New York calendar days from `from` to `to` */
function nycDaysBetween(from: number, to: number): number {
  const day = (time: number) => {
    const [month, date, year] = nycDay.format(time).split('/').map(Number);
    return Date.UTC(year, month - 1, date) / DAY;
  };
  return day(to) - day(from);
}

/**
 * New York time, the way the app writes it: "Today 8:30 AM", "Tomorrow 8:30 AM", "Tue 8:30 AM"
 * within the week, and "Tue, Dec 23, 8:30 AM" past it or before today
 */
export function formatMoveBy(moveBy: number, now: number): string {
  const clock = nycClock.format(moveBy);
  const days = nycDaysBetween(now, moveBy);
  if (days === 0) return `Today ${clock}`;
  if (days === 1) return `Tomorrow ${clock}`;
  if (days > 1 && days < 7) return `${nycWeekday.format(moveBy)} ${clock}`;
  return `${nycWeekday.format(moveBy)}, ${nycMonthDay.format(moveBy)}, ${clock}`;
}

/**
 * "in 3 days", "in 1 day 21 hours", "in 3 hours", "in 45 minutes", "now"; undefined once it
 * has passed
 */
export function formatTimeLeft(moveBy: number, now: number): string | undefined {
  const left = moveBy - now;
  if (left < 0) return undefined;
  const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;
  const days = Math.floor(left / DAY);
  const hours = Math.floor((left % DAY) / HOUR);
  if (days >= 3 || (days >= 1 && hours === 0)) return `in ${count(days, 'day')}`;
  if (days >= 1) return `in ${count(days, 'day')} ${count(hours, 'hour')}`;
  if (left >= HOUR) return `in ${count(hours, 'hour')}`;
  if (left >= MINUTE) return `in ${count(Math.floor(left / MINUTE), 'minute')}`;
  return 'now';
}

// MARK: Calendar

/** Minutes before the move-by time that the calendar event's alert goes off */
export const CALENDAR_ALERT_MINUTES = 30;

function icsTime(time: number): string {
  return new Date(time).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

/** Commas, semicolons and backslashes escaped, line breaks as \n (RFC 5545 TEXT) */
function icsText(text: string): string {
  return text.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');
}

const EVENT_TITLE = 'Move the car';

function eventPlace(car: SharedCar): string {
  return car.address ?? `${car.lat},${car.lng}`;
}

function eventDetails(car: SharedCar, pageUrl: string): string {
  return [car.what, `Where it's parked: ${pageUrl}`].filter(Boolean).join('\n');
}

/**
 * A calendar file for the move-by time, made in the browser, with an alert ahead of it. Lines
 * aren't folded at 75 octets: Apple, Google and Outlook calendars read long lines.
 */
export function calendarFile(car: SharedCar & { moveBy: number }, pageUrl: string, now: number, uid: string): string {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ParkSafe//Shared car//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}@parksafeapp.com`,
    `DTSTAMP:${icsTime(now)}`,
    `DTSTART:${icsTime(car.moveBy)}`,
    `DTEND:${icsTime(car.moveBy + 15 * MINUTE)}`,
    `SUMMARY:${icsText(EVENT_TITLE)}`,
    `LOCATION:${icsText(eventPlace(car))}`,
    `GEO:${car.lat};${car.lng}`,
    `DESCRIPTION:${icsText(eventDetails(car, pageUrl))}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${icsText(EVENT_TITLE)}`,
    `TRIGGER:-PT${CALENDAR_ALERT_MINUTES}M`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

/** Google Calendar's "add event" page with the move-by time filled in */
export function googleCalendarUrl(car: SharedCar & { moveBy: number }, pageUrl: string): string {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: EVENT_TITLE,
    dates: `${icsTime(car.moveBy)}/${icsTime(car.moveBy + 15 * MINUTE)}`,
    details: eventDetails(car, pageUrl),
    location: eventPlace(car),
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

// MARK: Directions

/** Walking directions: Apple Maps on Apple devices, Google Maps everywhere else */
export function directionsUrl(car: SharedCar, apple: boolean): string {
  const place = `${car.lat},${car.lng}`;
  return apple
    ? `https://maps.apple.com/?daddr=${place}&dirflg=w`
    : `https://www.google.com/maps/dir/?api=1&destination=${place}&travelmode=walking`;
}
