import { specialNightBadge } from './special-night';

const at = (month: number, day: number, hour: number) => new Date(2026, month, day, hour, 0).toISOString();

describe('specialNightBadge', () => {
  it("gives a congress its pin's gradient, its kind and its days", () => {
    expect(specialNightBadge({ eventType: 'CONGRESS', startAt: at(10, 29, 18), endAt: at(11, 3, 23) })).toEqual({
      from: '#ff3d9a',
      to: '#ff9f1c',
      kind: 'Congresso',
      dates: '29 nov – 3 dic',
    });
  });

  it('leaves any other night as it is', () => {
    expect(specialNightBadge({ eventType: 'EVENT', startAt: at(11, 12, 21), endAt: at(11, 13, 2) })).toBeNull();
  });
});
