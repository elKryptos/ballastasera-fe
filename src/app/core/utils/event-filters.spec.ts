import {
  groupByNight,
  inDateRange,
  listedNight,
  nightHeading,
  nightOf,
  nightSpanLabel,
  nightTile,
  nightTitle,
} from './event-filters';

/** A local time, as an ISO string. */
const at = (month: number, day: number, hour: number) => new Date(2026, month, day, hour, 0).toISOString();

describe('nightTile', () => {
  // Tuesday 24 November 2026, 21:00 local time.
  const now = new Date(2026, 10, 24, 21, 0).getTime();

  it('says OGGI for tonight, also for a night that began earlier and is still on', () => {
    expect(nightTile({ startAt: new Date(2026, 10, 24, 22, 0).toISOString() }, now)).toEqual({
      weekday: 'OGGI',
      day: 24,
      tonight: true,
    });
    expect(nightTile({ startAt: new Date(2026, 10, 23, 20, 0).toISOString() }, now).tonight).toBe(true);
  });

  it('gives a later night its weekday and day', () => {
    expect(nightTile({ startAt: new Date(2026, 10, 29, 19, 0).toISOString() }, now)).toEqual({
      weekday: 'DOM',
      day: 29,
      tonight: false,
    });
  });
});

describe('nightTitle', () => {
  // Friday 18 December 2026, 21:00 local time.
  const now = new Date(2026, 11, 18, 21, 0).getTime();
  const tonight = nightOf(now);

  it('names Stasera and Domani, with their whole date and weekday', () => {
    expect(nightTitle(tonight, now)).toEqual({ name: 'Stasera', date: 'venerdì 18 dicembre', weekday: 5 });
    expect(nightTitle(tonight + 1, now)).toEqual({ name: 'Domani', date: 'sabato 19 dicembre', weekday: 6 });
  });

  it('names a later night by its weekday, the date without it', () => {
    expect(nightTitle(tonight + 2, now)).toEqual({ name: 'Domenica', date: '20 dicembre', weekday: 0 });
  });

  it('keeps nightHeading as it was', () => {
    expect(nightHeading(tonight, now)).toBe('Stasera · venerdì 18 dicembre');
    expect(nightHeading(tonight + 1, now)).toBe('Domani · sabato 19 dicembre');
    expect(nightHeading(tonight + 5, now)).toBe('Mercoledì 23 dicembre');
  });
});

describe('listedNight', () => {
  /** A congress from Sunday 29 November, 18:00, to Thursday 3 December, 23:00. */
  const congress = { eventType: 'CONGRESS' as const, startAt: at(10, 29, 18), endAt: at(11, 3, 23) };
  const night = (month: number, day: number) => Math.round(Date.UTC(2026, month, day) / (24 * 3_600_000));

  it('lists a congress under its first night, then under tonight while it is on', () => {
    expect(listedNight(congress, 'all', new Date(2026, 10, 27, 12, 0).getTime())).toBe(night(10, 29));
    expect(listedNight(congress, 'all', new Date(2026, 11, 1, 21, 0).getTime())).toBe(night(11, 1));
  });

  it('keeps a congress for every night it runs over, under the first one the days picked take in', () => {
    // Monday 30 November: tomorrow, 1 December, it's still on.
    const monday = new Date(2026, 10, 30, 21, 0).getTime();
    expect(listedNight(congress, 'tomorrow', monday)).toBe(night(11, 1));
    expect(inDateRange(congress, 'tonight', monday)).toBe(true);
    // Friday 4 December: it's over.
    expect(inDateRange(congress, 'all', new Date(2026, 11, 4, 12, 0).getTime())).toBe(false);
  });

  it('leaves any other night to its one night, even one ending past dawn', () => {
    const afterParty = { eventType: 'EVENT' as const, startAt: at(10, 30, 23), endAt: at(11, 1, 8) };
    const monday = new Date(2026, 10, 30, 21, 0).getTime();
    expect(inDateRange(afterParty, 'tonight', monday)).toBe(true);
    expect(inDateRange(afterParty, 'tomorrow', monday)).toBe(false);
  });

  it('leaves a concert, special as it is, to its one night too', () => {
    const concert = { eventType: 'CONCERT' as const, startAt: at(10, 30, 21), endAt: at(11, 1, 1) };
    const monday = new Date(2026, 10, 30, 18, 0).getTime();
    expect(listedNight(concert, 'all', monday)).toBe(night(10, 30));
    expect(inDateRange(concert, 'tonight', monday)).toBe(true);
    expect(inDateRange(concert, 'tomorrow', monday)).toBe(false);
  });

  it('keeps a night that doesn\'t say when it ends for four hours, then drops it', () => {
    const proposed = { eventType: 'CLUB' as const, startAt: at(10, 30, 22), endAt: null };
    expect(inDateRange(proposed, 'tonight', new Date(2026, 11, 1, 1, 30).getTime())).toBe(true);
    expect(inDateRange(proposed, 'all', new Date(2026, 11, 1, 2, 30).getTime())).toBe(false);
  });
});

describe('groupByNight', () => {
  it('puts each under its night, earliest first, in the order they came', () => {
    const items = [
      { id: 'b', on: 8 },
      { id: 'c', on: 3 },
      { id: 'a', on: 8 },
    ];
    expect(groupByNight(items, (item) => item.on)).toEqual([
      { night: 3, items: [items[1]] },
      { night: 8, items: [items[0], items[2]] },
    ]);
    expect(groupByNight([], () => 0)).toEqual([]);
  });
});

describe('nightSpanLabel', () => {
  it('names one night, or the first and the last', () => {
    expect(nightSpanLabel({ startAt: at(11, 12, 21), endAt: at(11, 13, 3) })).toBe('12 dic');
    expect(nightSpanLabel({ startAt: at(11, 12, 18), endAt: at(11, 15, 4) })).toBe('12–14 dic');
    expect(nightSpanLabel({ startAt: at(10, 30, 18), endAt: at(11, 2, 23) })).toBe('30 nov – 2 dic');
  });
});
