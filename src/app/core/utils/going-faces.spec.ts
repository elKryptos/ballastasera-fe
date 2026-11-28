import { EventCardDto } from '../models/event.model';
import { UserDto } from '../models/user.model';
import { publicAvatar, withCountChange } from './going-faces';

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
  it('puts the face last on going, and takes it out on leaving', () => {
    const going = withCountChange(NIGHT, 'goingCount', 1, 'me.jpg');
    expect(going.goingCount).toBe(2);
    expect(going.goingAvatars).toEqual(['sara.jpg', 'me.jpg']);
    expect(withCountChange(going, 'goingCount', -1, 'me.jpg').goingAvatars).toEqual(['sara.jpg']);
  });

  it('only counts, without a face to show', () => {
    expect(withCountChange(NIGHT, 'goingCount', 1, null).goingAvatars).toEqual(['sara.jpg']);
  });
});
