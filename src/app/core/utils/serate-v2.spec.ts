import { nightIsoDate, nightOf, nightOn, rangeFirstNight } from './event-filters';
import { upcomingDateParam } from './event-schedule';
import { addressShort, googleMapsUrl, isPriceKnown } from './event-format';

describe('Serate v2 helpers', () => {
  // Sunday 20 December 2026, 21:00 local time.
  const now = new Date(2026, 11, 20, 21, 0).getTime();

  it('finds where a ?quando= link starts, without filtering anything', () => {
    expect(rangeFirstNight('tonight', now)).toBe(nightOf(now));
    expect(rangeFirstNight('tomorrow', now)).toBe(nightOf(now) + 1);
    expect(rangeFirstNight('all', now)).toBeNull();
  });

  it("gives a night's date as a form's date field takes it", () => {
    expect(nightIsoDate(nightOn(2026, 11, 21))).toBe('2026-12-21');
    expect(nightIsoDate(nightOn(2027, 0, 1))).toBe('2027-01-01');
  });

  it('takes a ?giorno= only when it is a real day not gone by', () => {
    const today = new Date(2026, 11, 20, 10, 0);
    expect(upcomingDateParam('2026-12-21', today)).toBe('2026-12-21');
    expect(upcomingDateParam('2026-12-20', today)).toBe('2026-12-20');
    expect(upcomingDateParam('2026-12-19', today)).toBeNull();
    expect(upcomingDateParam('2026-02-30', today)).toBeNull();
    expect(upcomingDateParam('21/12/2026', today)).toBeNull();
    expect(upcomingDateParam(null, today)).toBeNull();
  });

  it('reads an address without its CAP, and still sends Google the whole of it', () => {
    const address = 'Via Panfilo Castaldi 8, 20092, Cinisello Balsamo, Lombardy, Italy';
    expect(addressShort(address)).toBe('Via Panfilo Castaldi 8, Cinisello Balsamo');
    expect(addressShort('Viale Europa, 72/C, 20047 Cusago MI')).toBe('Viale Europa 72/C, Cusago');
    expect(addressShort('Via Roma 12, 20121 Milan')).toBe('Via Roma 12, Milano');
    expect(addressShort('Via Roma 12, 20092')).toBe('Via Roma 12');
    expect(addressShort('Idroscalo')).toBe('Idroscalo');
    expect(googleMapsUrl(address)).toContain('20092');
  });

  it('tells a price someone gave from one nobody did', () => {
    expect(isPriceKnown({ free: true, price: null })).toBe(true);
    expect(isPriceKnown({ free: false, price: 0 })).toBe(true);
    expect(isPriceKnown({ free: false, price: 12 })).toBe(true);
    expect(isPriceKnown({ free: false, price: null })).toBe(false);
  });
});
