import { editableBySubmitter, lockedForSubmitter } from './submitter-lock';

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

describe('editableBySubmitter', () => {
  it('closes the form of a cancelled night, still theirs to delete', () => {
    expect(editableBySubmitter('CANCELLED', false)).toBe(false);
    expect(lockedForSubmitter('CANCELLED', false)).toBe(false);
  });

  it('follows the lock otherwise', () => {
    expect(editableBySubmitter('PENDING', true)).toBe(true);
    expect(editableBySubmitter('PUBLISHED', false)).toBe(true);
    expect(editableBySubmitter('PUBLISHED', true)).toBe(false);
  });
});
