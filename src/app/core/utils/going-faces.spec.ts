import { EventCardDto } from '../models/event.model';
import { UserDto } from '../models/user.model';
import { facesSeenBy, publicAvatar, withCountChange } from './going-faces';

const ME = { avatarUrl: 'me.jpg', showProfilePublic: true, attendanceVisibility: 'EVERYONE' } as UserDto;
const NIGHT = { goingCount: 1, likesCount: 0, goingAvatars: ['sara.jpg'] } as unknown as EventCardDto;

describe('publicAvatar', () => {
  it('is the photo of a public profile whose nights everyone sees', () => {
    expect(publicAvatar(ME)).toBe('me.jpg');
  });

  it.each([
    ['a private profile', { showProfilePublic: false }],
    ['nights shown to mutual friends only', { attendanceVisibility: 'MUTUALS' }],
    ['nights shown to nobody', { attendanceVisibility: 'NOBODY' }],
    ['no photo', { avatarUrl: null }],
  ] as const)('is nothing with %s: the backend lists them for no one', (_, change) => {
    expect(publicAvatar({ ...ME, ...change } as UserDto)).toBeNull();
  });

  it('is nothing signed out', () => {
    expect(publicAvatar(null)).toBeNull();
  });
});

describe('withCountChange', () => {
  it('moves the count, never below 0, and only Ci vado moves a face', () => {
    const liked = withCountChange(NIGHT, 'likesCount', -1, 'me.jpg');
    expect(liked.likesCount).toBe(0);
    expect(liked.goingAvatars).toEqual(['sara.jpg']);
  });

  it('puts the visitor last among the faces, and takes them out again', () => {
    const going = withCountChange(NIGHT, 'goingCount', 1, 'me.jpg');
    expect(going.goingCount).toBe(2);
    expect(going.goingAvatars).toEqual(['sara.jpg', 'me.jpg']);

    const left = withCountChange(going, 'goingCount', -1, 'me.jpg');
    expect(left.goingCount).toBe(1);
    // Signed out right after, nobody's face is left out: it must be gone from the card itself.
    expect(facesSeenBy(left.goingAvatars, null, false)).toEqual(['sara.jpg']);
  });

  it('moves the count alone for someone whose face nobody sees', () => {
    const going = withCountChange(NIGHT, 'goingCount', 1, null);
    expect(going.goingCount).toBe(2);
    expect(going.goingAvatars).toEqual(['sara.jpg']);
  });
});

describe('facesSeenBy', () => {
  const FULL = ['sara.jpg', 'luca.jpg', 'anna.jpg', 'gio.jpg'];

  it('puts the visitor first once they go, even with every face there already', () => {
    expect(facesSeenBy(FULL, 'me.jpg', true)).toEqual(['me.jpg', 'sara.jpg', 'luca.jpg', 'anna.jpg']);
    expect(facesSeenBy([], 'me.jpg', true)).toEqual(['me.jpg']);
  });

  it('shows their face once, wherever the backend had it', () => {
    expect(facesSeenBy(['sara.jpg', 'me.jpg'], 'me.jpg', true)).toEqual(['me.jpg', 'sara.jpg']);
  });

  it('takes it out when they no longer go', () => {
    expect(facesSeenBy(['sara.jpg', 'me.jpg'], 'me.jpg', false)).toEqual(['sara.jpg']);
  });

  it('is the backend list without a face of their own to show', () => {
    expect(facesSeenBy(FULL, null, true)).toEqual(FULL);
    expect(facesSeenBy(undefined, null, false)).toEqual([]);
  });
});
