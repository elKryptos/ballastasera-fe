import { Component, computed, input, model } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DANCE_LEVEL_LABELS, DANCE_ROLE_LABELS, levelRank } from '../../../core/config/dance-profile';
import { UserDto } from '../../../core/models/user.model';
import { initialOf } from '../../../core/utils/initials';
import { profileShareLabel, profileShareUrl } from '../../../core/utils/person-links';
import { personTone } from '../../../core/utils/person-tone';
import { loadFonts } from '../../../core/utils/story-canvas';
import { PaintStory, StorySheet } from '../../../shared/story-sheet/story-sheet';
import { LEVEL_COLORS, PROFILE_CARD_FONTS, ProfileCardData, drawProfileCard } from './profile-card';

/** Styles on the card: two rows of chips at most. */
const CARD_STYLES = 4;

/** The photo, loaded so the canvas may still be exported: with CORS, or not at all (the initial). */
function loadPhoto(url: string | null): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.referrerPolicy = 'no-referrer';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

/**
 * "Condividi il tuo profilo" (canvas 4, social phase 7): the card for the stories (profile-card.ts) in
 * the app's sheet for them (StorySheet), and the link (ballastasera.it/@name, or the /persona link
 * until a username is picked, which it suggests). The photo is loaded with CORS like the flyers;
 * without it, the initial: a picture from elsewhere would stop the canvas exporting.
 */
@Component({
  selector: 'app-share-sheet',
  imports: [RouterLink, StorySheet],
  templateUrl: './share-sheet.html',
  styleUrl: './share-sheet.css',
})
export class ShareSheet {
  readonly open = model(false);
  readonly user = input.required<UserDto>();

  protected readonly link = computed(() => profileShareUrl(this.user().userId, this.user().username));
  protected readonly linkLabel = computed(() => profileShareLabel(this.user().userId, this.user().username));

  protected readonly prepare = computed(() => {
    const user = this.user();
    return async (): Promise<PaintStory> => {
      const [photo] = await Promise.all([
        loadPhoto(user.avatarUrl),
        loadFonts(PROFILE_CARD_FONTS),
      ]);
      return (ctx) => drawProfileCard(ctx, this.cardData(user), photo);
    };
  });

  private cardData(user: UserDto): ProfileCardData {
    const where = user.showHomeCity ? user.homeCity?.name : null;
    const role = user.danceRole ? DANCE_ROLE_LABELS[user.danceRole] : null;
    return {
      name: user.displayName,
      initial: initialOf(user.displayName),
      tone: personTone(user.userId),
      line: [role, where].filter(Boolean).join(' · '),
      styles: (user.danceStyles ?? []).slice(0, CARD_STYLES).map((style) => ({
        label: `${style.name} · ${DANCE_LEVEL_LABELS[style.level]}`,
        color: LEVEL_COLORS[levelRank(style.level) - 1],
      })),
      link: profileShareLabel(user.userId, user.username),
    };
  }
}
