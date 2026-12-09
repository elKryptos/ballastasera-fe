import { nightOn } from '../utils/event-filters';
import { seasonOf } from './season.service';

describe('seasonOf', () => {
  it('finds Halloween between its dates', () => {
    expect(seasonOf(nightOn(2026, 9, 20))).toBe('halloween');
    expect(seasonOf(nightOn(2026, 10, 2))).toBe('halloween');
    expect(seasonOf(nightOn(2026, 10, 3))).toBeNull();
  });

  it('finds Natale across the year end, 1 December to the Epiphany', () => {
    expect(seasonOf(nightOn(2026, 10, 30))).toBeNull();
    expect(seasonOf(nightOn(2026, 11, 1))).toBe('natale');
    expect(seasonOf(nightOn(2026, 11, 31))).toBe('natale');
    expect(seasonOf(nightOn(2027, 0, 1))).toBe('natale');
    expect(seasonOf(nightOn(2027, 0, 6))).toBe('natale');
    expect(seasonOf(nightOn(2027, 0, 7))).toBeNull();
  });

  it('leaves the rest of the year without a season', () => {
    expect(seasonOf(nightOn(2027, 5, 15))).toBeNull();
  });
});
