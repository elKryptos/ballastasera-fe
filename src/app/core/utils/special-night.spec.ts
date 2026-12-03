import { specialNightBadge, specialPinLabel } from './special-night';

const at = (month: number, day: number, hour: number, minute = 0) => new Date(2026, month, day, hour, minute).toISOString();

describe('specialNightBadge', () => {
  it('gives a congress its kind, its days, and its look: its gradient, its festival ring, its pill', () => {
    expect(specialNightBadge({ eventType: 'CONGRESS', startAt: at(10, 29, 18), endAt: at(11, 3, 23) })).toEqual({
      type: 'CONGRESS',
      kind: 'Congresso',
      when: '29 nov – 3 dic',
      style:
        '--special-from: #ff3d9a; --special-to: #ff9f1c; ' +
        '--special-ring: #ff3d9a, #ff9f1c, #ffd166, #2dd4bf, #8b5cf6, #ff3d9a; --special-ink: #1b1819; ' +
        '--special-lit-from: #ff3d9a; --special-lit-to: #ff9f1c',
      pill: 'linear-gradient(90deg, #ff3d9a, #ff9f1c)',
    });
  });

  it('gives a concert its hour, one night, white ink on its gradient and a lighter pill for the dark text', () => {
    expect(specialNightBadge({ eventType: 'CONCERT', startAt: at(11, 12, 21, 30), endAt: at(11, 13, 0, 30) })).toEqual({
      type: 'CONCERT',
      kind: 'Concerto',
      when: '21:30',
      style:
        '--special-from: #0891b2; --special-to: #7c3aed; ' +
        '--special-ring: #0891b2, #7c3aed, #0891b2; --special-ink: #ffffff; ' +
        '--special-lit-from: #22d3ee; --special-lit-to: #a78bfa',
      pill: 'linear-gradient(90deg, #67e8f9, #c4b5fd)',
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
