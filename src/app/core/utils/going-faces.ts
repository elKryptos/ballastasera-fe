import { Signal, computed, inject } from '@angular/core';
import { EventCardDto } from '../models/event.model';
import { UserDto } from '../models/user.model';
import { AuthService } from '../services/auth.service';

/** Faces shown per night, the rest a "+N": what the backend sends per card in goingAvatars
 * (AVATAR_PREVIEW_LIMIT in EventAttendanceServiceImpl) should be as many. While it sends fewer,
 * that's what shows, and the visitor's own face makes one more. */
export const GOING_FACES = 4;

/** The visitor's face among an event's goingAvatars, as the backend lists them
 * (findAvatarPreviewsByEventIdIn): their photo only with a public profile and
 * the nights they go to shown to everyone ("Chi ci va": EVERYONE). Anything
 * less and the backend leaves them out for all, so they aren't put in here
 * either: they never see their face where nobody else would. */
export function publicAvatar(user: UserDto | null): string | null {
  return user?.showProfilePublic && user.attendanceVisibility === 'EVERYONE' ? user.avatarUrl : null;
}

/** The visitor's publicAvatar, as it changes (signing in, a new photo, the privacy settings). */
export function injectOwnFace(): Signal<string | null> {
  const auth = inject(AuthService);
  return computed(() => publicAvatar(auth.currentUser()));
}

/** A night's faces as the visitor sees them. Going, theirs comes first: the backend lists the first
 * few to say Ci vado, so a later one wouldn't find themselves in it, on saying so or after a reload.
 * Not going, never theirs, as in a list fetched before they changed their mind. Everyone else sees
 * the backend's own. */
export function facesSeenBy(
  avatars: readonly string[] | undefined,
  ownFace: string | null,
  going: boolean,
): readonly string[] {
  const others = (avatars ?? []).filter((url) => url !== ownFace);
  return going && ownFace ? [ownFace, ...others].slice(0, GOING_FACES) : others;
}

/** A night's faces as the visitor sees them (facesSeenBy), as the night and whether they go change:
 * for a component showing one night (a Serate row, its quick actions, the map's card). */
export function injectFacesSeenBy(
  night: () => EventCardDto | null,
  going: () => boolean,
): Signal<readonly string[]> {
  const ownFace = injectOwnFace();
  return computed(() => facesSeenBy(night()?.goingAvatars, ownFace(), going()));
}

/** An event card after the visitor's own +1/-1 on likes or going. Going, their
 * face (publicAvatar) joins the others or leaves them, last as the backend
 * would list it: signed out, the card is shown as it is, with nobody's face
 * to leave out (facesSeenBy). */
export function withCountChange(
  event: EventCardDto,
  field: 'likesCount' | 'goingCount',
  delta: number,
  ownFace: string | null,
): EventCardDto {
  const changed = { ...event, [field]: Math.max(0, event[field] + delta) };
  if (field !== 'goingCount' || !ownFace) return changed;
  const others = facesSeenBy(event.goingAvatars, ownFace, false);
  return { ...changed, goingAvatars: delta > 0 ? [...others, ownFace].slice(0, GOING_FACES) : others };
}

/** What follows how many go: "1 ci va", "48 ci vanno". */
export function goingWords(count: number): string {
  return count === 1 ? 'ci va' : 'ci vanno';
}
