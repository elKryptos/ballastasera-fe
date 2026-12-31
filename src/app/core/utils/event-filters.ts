import { spansDays } from '../config/event-types';
import { EventCardDto, EventType } from '../models/event.model';
import { eventEndsAt, isOverAt } from './event-format';

/** Filters shared by /mappa and /lista. All of them run client-side over what
 * the backend already sent: GET /rest/events only takes a bounding box (and a
 * city), and returns every live or upcoming event of the next 3 weeks in it —
 * so switching day or style never costs a request. */

/** A night out runs past midnight: until this hour of the next morning it
 * still belongs to the evening before — at 2am "stasera" is still last night. */
const NIGHT_ENDS_AT_HOUR = 6;

const HOUR_MS = 3_600_000;
export const DAY_MS = 24 * HOUR_MS;

/** 'halloween': the nights around 31 October, offered only in its season
 * (SeasonService, see DateRangeChips). */
export type DateRange = 'tonight' | 'tomorrow' | 'weekend' | 'week' | 'all' | 'halloween';

/** Tutte le date first: it's the default (EventFiltersService.range).
 * `seasonal` ones show only in their season (DateRangeChips). */
export const DATE_RANGES: { value: DateRange; label: string; seasonal?: true }[] = [
  { value: 'all', label: 'Tutte le date' },
  { value: 'halloween', label: 'Halloween', seasonal: true },
  { value: 'tonight', label: 'Stasera' },
  { value: 'tomorrow', label: 'Domani' },
  { value: 'weekend', label: 'Weekend' },
  { value: 'week', label: 'Settimana' },
];

/** In the URL, for links straight to a search: /lista?quando=domani. */
export const DATE_RANGE_SLUGS: Record<DateRange, string> = {
  tonight: 'stasera',
  tomorrow: 'domani',
  weekend: 'weekend',
  week: 'settimana',
  all: 'tutte',
  halloween: 'halloween',
};

export function dateRangeFromSlug(slug: string | null): DateRange | null {
  const match = Object.entries(DATE_RANGE_SLUGS).find(([, value]) => value === slug);
  return match ? (match[0] as DateRange) : null;
}

/** How a range reads after a count: "3 serate stasera", "5 serate nel weekend". */
export const DATE_RANGE_PHRASES: Record<DateRange, string> = {
  tonight: 'stasera',
  tomorrow: 'domani',
  weekend: 'nel weekend',
  week: 'questa settimana',
  all: 'in programma',
  halloween: 'per Halloween',
};

export interface EventFilterState {
  range: DateRange;
  /** Display names, as the backend sends them in EventCardDto.danceStyles. */
  styles: ReadonlySet<string>;
  types: ReadonlySet<EventType>;
  freeOnly: boolean;
}

/** The night an instant belongs to, as a day number (local calendar date,
 * counted from 1970-01-01): anything before NIGHT_ENDS_AT_HOUR counts as the
 * day before. Plain numbers so "tomorrow" is just +1. */
export function nightOf(time: number): number {
  const date = new Date(time - NIGHT_ENDS_AT_HOUR * HOUR_MS);
  return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
}

/** The night an event belongs to: the one it starts on, or tonight while it's
 * underway — an all-nighter or a weekend festival that began earlier is still
 * something to go to tonight. */
export function eventNight(event: { startAt: string }, now: number): number {
  const start = Date.parse(event.startAt);
  return nightOf(start <= now ? now : start);
}

/** Things (nights, list items…) by the night each belongs to, earliest night first, each night's in the order they came. */
export function groupByNight<T>(items: Iterable<T>, nightOfItem: (item: T) => number): { night: number; items: T[] }[] {
  const byNight = new Map<number, T[]>();
  for (const item of items) {
    const night = nightOfItem(item);
    const sameNight = byNight.get(night);
    if (sameNight) sameNight.push(item);
    else byNight.set(night, [item]);
  }
  return Array.from(byNight, ([night, sameNight]) => ({ night, items: sameNight })).sort((a, b) => a.night - b.night);
}

/** A calendar night as a day number, the way nightOf counts them (month 0 = January). */
export function nightOn(year: number, month: number, day: number): number {
  return Math.round(Date.UTC(year, month, day) / DAY_MS);
}

/** The year a night falls in. */
export function yearOf(night: number): number {
  return new Date(night * DAY_MS).getUTCFullYear();
}

/** The Halloween night (31 October) of the year a night falls in. */
export function halloweenNightOf(night: number): number {
  return nightOn(yearOf(night), 9, 31);
}

/** A night out with Halloween in its name: first, and marked, among the
 * Halloween nights (EventList). */
export function isHalloweenEvent(event: { title: string }): boolean {
  return /halloween/i.test(event.title);
}

/** 0 = Sunday … 6 = Saturday, like Date.getDay(). */
function weekdayOf(night: number): number {
  return new Date(night * DAY_MS).getUTCDay();
}

/** First and last night of a range (both included), or null for no limit. */
function rangeNights(range: DateRange, now: number): [number, number] | null {
  const tonight = nightOf(now);
  switch (range) {
    case 'tonight':
      return [tonight, tonight];
    case 'tomorrow':
      return [tonight + 1, tonight + 1];
    case 'week':
      return [tonight, tonight + 6];
    case 'weekend': {
      // Friday, Saturday and Sunday nights: what's left of this weekend while
      // it's on, the next one otherwise.
      const weekday = weekdayOf(tonight);
      if (weekday === 0) return [tonight, tonight];
      if (weekday >= 5) return [tonight, tonight + 7 - weekday];
      return [tonight + 5 - weekday, tonight + 7 - weekday];
    }
    case 'halloween': {
      // The night itself and the ones either side: parties spill over to
      // the 30th and to Ognissanti's eve, whatever day the 31st falls on.
      const halloween = halloweenNightOf(tonight);
      return [halloween - 1, halloween + 1];
    }
    case 'all':
      return null;
  }
}

/** First night a range covers, or null when it has no start ('all'): where Serate jumps to for a
 * ?quando= link, since it filters nothing. */
export function rangeFirstNight(range: DateRange, now: number): number | null {
  return rangeNights(range, now)?.[0] ?? null;
}

/** A night as the date a form's date field takes: "2026-12-21". */
export function nightIsoDate(night: number): string {
  return new Date(night * DAY_MS).toISOString().slice(0, 10);
}

/** Last night a range covers, or null when it has no end — see
 * MapPage.truncatedForRange, which uses it to tell whether the backend's cap
 * on results actually cut anything the range would show. */
export function rangeLastNight(range: DateRange, now: number): number | null {
  return rangeNights(range, now)?.[1] ?? null;
}

type DatedEvent = { eventType: EventType; startAt: string; endAt: string | null };

/** The last night an event is on. A congress (spansDays) runs over days, to the night it ends on; any
 * other is its one night, a concert too, even an after-party ending past dawn. */
function lastNightOf(event: DatedEvent, firstNight: number): number {
  return spansDays(event.eventType) ? Math.max(firstNight, nightOf(Date.parse(eventEndsAt(event)))) : firstNight;
}

/** The night a list shows an event under, or null when it's over or outside the range: its night
 * (eventNight), or, for a congress running over days, the first of its nights the range takes in —
 * on Domani, a congress on since yesterday is one of tomorrow's. */
export function listedNight(event: DatedEvent, range: DateRange, now: number): number | null {
  // Over since it was fetched: the page may sit open for hours between searches.
  if (isOverAt(event, now)) return null;
  const first = eventNight(event, now);
  const nights = rangeNights(range, now);
  if (!nights) return first;
  if (first > nights[1] || lastNightOf(event, first) < nights[0]) return null;
  return Math.max(first, nights[0]);
}

export function inDateRange(event: DatedEvent, range: DateRange, now: number): boolean {
  return listedNight(event, range, now) !== null;
}

export function matchesEventFilters(event: EventCardDto, filters: EventFilterState, now: number): boolean {
  if (!inDateRange(event, filters.range, now)) return false;
  if (filters.freeOnly && !event.free) return false;
  if (filters.types.size > 0 && !filters.types.has(event.eventType)) return false;
  if (filters.styles.size > 0 && !event.danceStyles.some((style) => filters.styles.has(style))) return false;
  return true;
}

/** Live first, then by start time — the order every list of events shows. */
export function compareByLiveThenStart(a: EventCardDto, b: EventCardDto, now: number): number {
  const liveA = Date.parse(a.startAt) <= now;
  const liveB = Date.parse(b.startAt) <= now;
  return Number(liveB) - Number(liveA) || Date.parse(a.startAt) - Date.parse(b.startAt);
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** A night's date: "giovedì 1 ottobre", or "gio 1 ott" short. The day number
 * is a UTC midnight (see nightOf), so it's formatted in UTC. */
export function nightDate(night: number, style: 'long' | 'short'): string {
  return new Date(night * DAY_MS).toLocaleDateString('it-IT', {
    weekday: style,
    day: 'numeric',
    month: style,
    timeZone: 'UTC',
  });
}

/** A night's name and its date apart, as Serate's days show them. */
export interface NightTitle {
  /** "Stasera", "Domani", then the weekday: "Domenica". */
  name: string;
  /** "venerdì 18 dicembre" for Stasera and Domani, whose names don't say the day; then "20 dicembre". */
  date: string;
  /** 0 = Sunday, as Date.getDay. */
  weekday: number;
}

/** "Stasera" or "Domani" for those two nights, else null. */
function nearNightName(night: number, now: number): string | null {
  const relative = night - nightOf(now);
  return relative === 0 ? 'Stasera' : relative === 1 ? 'Domani' : null;
}

export function nightTitle(night: number, now: number): NightTitle {
  const day = new Date(night * DAY_MS);
  const weekday = day.getUTCDay();
  const near = nearNightName(night, now);
  if (near) return { name: near, date: nightDate(night, 'long'), weekday };
  return {
    name: capitalize(day.toLocaleDateString('it-IT', { weekday: 'long', timeZone: 'UTC' })),
    date: day.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', timeZone: 'UTC' }),
    weekday,
  };
}

/** Day heading of a night: "Stasera · giovedì 1 ottobre", "Domani · …", then
 * "Sabato 3 ottobre". */
export function nightHeading(night: number, now: number): string {
  const near = nearNightName(night, now);
  const long = nightDate(night, 'long');
  return near ? `${near} · ${long}` : capitalize(long);
}

/** Short name of an event's night: "Stasera", "Domani", or "Sab 3 ott". */
export function nightShortLabel(event: { startAt: string }, now: number): string {
  const night = eventNight(event, now);
  return nearNightName(night, now) ?? capitalize(nightDate(night, 'short'));
}

/** The nights an event spans, short: "12 dic", "12–14 dic", "30 nov – 2 dic".
 * By night (nightOf), so a last night ending at 02:00 doesn't add a day. */
export function nightSpanLabel(event: { startAt: string; endAt: string | null }): string {
  const first = new Date(nightOf(Date.parse(event.startAt)) * DAY_MS);
  const last = new Date(Math.max(first.getTime(), nightOf(Date.parse(eventEndsAt(event))) * DAY_MS));
  const month = (date: Date) => date.toLocaleDateString('it-IT', { month: 'short', timeZone: 'UTC' }).replace('.', '');
  const day = (date: Date) => `${date.getUTCDate()} ${month(date)}`;
  if (first.getTime() === last.getTime()) return day(first);
  if (month(first) === month(last)) return `${first.getUTCDate()}–${day(last)}`;
  return `${day(first)} – ${day(last)}`;
}

/** The night an event starts on, in full and lower case, for a sentence:
 * "sabato 3 ottobre". */
export function nightLongDate(event: { startAt: string }): string {
  return nightDate(nightOf(Date.parse(event.startAt)), 'long');
}

/** The event page's date line: "Stasera, gio 1 ott", "Domani, ven 2 ott", or
 * "Sabato 3 ottobre" further out. By the night it starts on (not eventNight:
 * a page can be opened long after, from a shared link). */
export function nightDateLabel(event: { startAt: string }, now: number): string {
  const night = nightOf(Date.parse(event.startAt));
  const tonight = nightOf(now);
  if (night === tonight) return `Stasera, ${nightDate(night, 'short')}`;
  if (night === tonight + 1) return `Domani, ${nightDate(night, 'short')}`;
  return capitalize(nightDate(night, 'long'));
}

/** The little date card of a night in a profile's list: "OGGI" or the weekday ("DOM"), the day of
 * the month, and whether it's tonight (drawn in rose). */
export function nightTile(event: { startAt: string }, now: number): { weekday: string; day: number; tonight: boolean } {
  const night = eventNight(event, now);
  const tonight = night === nightOf(now);
  const date = new Date(night * DAY_MS);
  const weekday = date.toLocaleDateString('it-IT', { weekday: 'short', timeZone: 'UTC' }).replace('.', '');
  return { weekday: tonight ? 'OGGI' : weekday.toUpperCase(), day: date.getUTCDate(), tonight };
}
