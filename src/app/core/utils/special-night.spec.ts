import { specialNightBadge, specialPinLabel } from './special-night';

const at = (month: number, day: number, hour: number, minute = 0) => new Date(2026, month, day, hour, minute).toISOString();

describe('specialNightBadge', () => {
  it("gives a congress its pin's gradient, its kind and its days", () => {
    expect(specialNightBadge({ eventType: 'CONGRESS', startAt: at(10, 29, 18), endAt: at(11, 3, 23) })).toEqual({
      from: '#ff3d9a',
      to: '#ff9f1c',
      kind: 'Congresso',
      when: '29 nov – 3 dic',
      type: 'CONGRESS',
      pill: ['#ff3d9a', '#ff9f1c'],
      ring: '#ff3d9a, #ff9f1c, #ffd166, #2dd4bf, #8b5cf6, #ff3d9a',
    });
  });

  it('gives a concert its hour, one night, and a lighter pill than its pin for the dark text', () => {
    expect(specialNightBadge({ eventType: 'CONCERT', startAt: at(11, 12, 21, 30), endAt: at(11, 13, 0, 30) })).toEqual({
      from: '#0891b2',
      to: '#7c3aed',
      kind: 'Concerto',
      when: '21:30',
      type: 'CONCERT',
      pill: ['#67e8f9', '#c4b5fd'],
      ring: '#0891b2, #7c3aed, #0891b2',
    });
  });

  it('leaves any other night as it is', () => {
    expect(specialNightBadge({ eventType: 'EVENT', startAt: at(11, 12, 21), endAt: at(11, 13, 2) })).toBeNull();
  });
});

describe('specialPinLabel', () => {
  it("says a congress's days, and a concert's night with its hour", () => {
    expect(specialPinLabel({ eventType: 'CONGRESS', startAt: at(10, 29, 18), endAt: at(11, 3, 23) })).toBe('29 nov – 3 dic');
    expect(specialPinLabel({ eventType: 'CONCERT', startAt: at(11, 12, 21, 30), endAt: at(11, 13, 0, 30) })).toBe(
      '12 dic · 21:30',
    );
  });
});
