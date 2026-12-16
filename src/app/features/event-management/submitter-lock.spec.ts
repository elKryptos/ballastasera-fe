import { lockedForSubmitter } from './submitter-lock';

describe('lockedForSubmitter (D6, option A)', () => {
  it('leaves a waiting night to whoever proposed it, even at a venue with an owner', () => {
    expect(lockedForSubmitter('PENDING', true)).toBe(false);
  });

  it('gives it to the owner once published, cancelled ones too', () => {
    expect(lockedForSubmitter('PUBLISHED', true)).toBe(true);
    expect(lockedForSubmitter('CANCELLED', true)).toBe(true);
  });

  it('keeps it the proposer\'s while nobody owns the organizer', () => {
    expect(lockedForSubmitter('PUBLISHED', false)).toBe(false);
  });
});
