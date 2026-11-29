import { EventCardDto } from '../../core/models/event.model';
import { specialPinChip } from './special-pin-chip';

const CONGRESS = {
  eventType: 'CONGRESS',
  startAt: new Date(2026, 11, 12, 18, 0).toISOString(),
  endAt: new Date(2026, 11, 15, 4, 0).toISOString(),
  goingCount: 128,
  goingAvatars: ['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg'],
} as unknown as EventCardDto;

describe('specialPinChip', () => {
  // Sunday 29 November 2026, 20:00 local time.
  const now = new Date(2026, 10, 29, 20, 0).getTime();

  it('says what it is, when, how long to go and who goes', () => {
    expect(specialPinChip(CONGRESS, now)).toEqual({
      kind: 'Congresso',
      dates: '12–14 dic',
      countdown: 'Tra 13 giorni',
      going: { text: '128 ci vanno', faces: ['a.jpg', 'b.jpg', 'c.jpg'] },
    });
  });

  it('leaves the countdown to the LIVE tag once it has started, and who goes while nobody does', () => {
    const chip = specialPinChip({ ...CONGRESS, goingCount: 0, goingAvatars: [] }, new Date(2026, 11, 13, 22, 0).getTime());
    expect(chip.countdown).toBeNull();
    expect(chip.going).toBeNull();
  });
});
