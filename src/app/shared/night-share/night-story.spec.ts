import { SharedNight, nightStoryData } from './night-story';

const NIGHT: SharedNight = {
  id: 'e1',
  slug: 'capodanno-latino',
  title: 'Capodanno Latino',
  startAt: '2026-12-31T21:30:00Z',
  endAt: '2027-01-01T04:00:00Z',
  eventType: 'CLUB',
  venueName: 'Ahynama Club',
  address: 'Via Giambattista Tiepolo 20, 20054, Segrate, Lombardy, Italy',
  flyerUrl: null,
};

describe('nightStoryData', () => {
  it('says when, what and where, and the date in pieces for when there is no flyer', () => {
    const data = nightStoryData(NIGHT, true);
    expect(data.when).toMatch(/^Giovedì 31 dicembre · \d\d:30$/);
    expect(data.title).toBe('Capodanno Latino');
    expect(data.where).toBe('Ahynama Club · Segrate');
    expect(data.date).toEqual({ weekday: 'Giovedì', day: '31', month: 'dicembre' });
    expect(data.going).toBe(true);
  });

  it("doesn't say the venue again for a night named after it", () => {
    expect(nightStoryData({ ...NIGHT, title: 'Le Le Bahia', venueName: 'le le bahia ' }, false).where).toBe('Segrate');
  });

  it('says just the town for a night without a venue', () => {
    expect(nightStoryData({ ...NIGHT, venueName: null }, false).where).toBe('Segrate');
  });

  it('puts a night after midnight under the evening it belongs to', () => {
    expect(nightStoryData({ ...NIGHT, startAt: '2027-01-01T00:30:00Z' }, false).when).toContain('Giovedì 31 dicembre');
  });

  it("says a congress's days, not an hour", () => {
    const data = nightStoryData({ ...NIGHT, eventType: 'CONGRESS', startAt: '2026-11-29T19:00:00Z', endAt: '2026-12-03T02:00:00Z' }, false);
    expect(data.when).toBe('29 nov – 2 dic');
  });
});
