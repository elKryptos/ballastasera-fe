import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, input, model } from '@angular/core';
import { isOverAt } from '../../core/utils/event-format';
import { loadFlyer, loadFonts } from '../../core/utils/story-canvas';
import { PaintStory, StorySheet } from '../story-sheet/story-sheet';
import { NIGHT_STORY_FONTS, SharedNight, drawNightStory, nightStoryData } from './night-story';

/** A flyer slower than this: the card goes out with the date in its place. */
const FLYER_MS = 10_000;

/**
 * «Condividi la serata» (canvas «Condividi una serata», card A): a night as a card for the stories
 * (night-story.ts), and its link. From a Serate night (NightSheets) and from a night's own page. Made the first
 * time it's wanted, then kept (its closing slide needs it there).
 */
@Component({
  selector: 'app-night-share',
  imports: [StorySheet],
  template: `
    <app-story-sheet [(open)]="open" title="Condividi la serata" [subtitle]="subtitle()" [label]="label()" [prepare]="prepare()"
      [link]="link()" [shareTitle]="night().title" [fileName]="'ballastasera-' + night().slug + '.jpg'" sendLink />
  `,
})
export class NightShare {
  private readonly origin = inject(DOCUMENT).location.origin;

  readonly open = model(false);
  readonly night = input.required<SharedNight>();
  /** The visitor goes: the card says so, unless the night is over (its page is still there to share). */
  readonly going = input(false);

  private readonly data = computed(() => nightStoryData(this.night(), this.going() && !isOverAt(this.night(), Date.now())));
  protected readonly link = computed(() => `${this.origin}/evento/${this.night().id}`);
  protected readonly subtitle = computed(() => [...new Set([this.night().title, this.night().venueName])].filter(Boolean).join(' · '));
  protected readonly label = computed(() => {
    const { title, when, where, going } = this.data();
    return [title, when, where, going ? 'Io ci vado!' : null].filter(Boolean).join(', ');
  });

  protected readonly prepare = computed(() => {
    const data = this.data();
    const flyerUrl = this.night().flyerUrl;
    return async (): Promise<PaintStory> => {
      const [flyer] = await Promise.all([
        flyerUrl ? this.loadOnce(flyerUrl) : null,
        loadFonts(NIGHT_STORY_FONTS),
      ]);
      return (ctx) => drawNightStory(ctx, data, flyer);
    };
  });

  /** The last flyer had: the card opened again, or drawn anew as Ci vado changes, doesn't download it twice. */
  private flyer: { url: string; image: ImageBitmap } | null = null;

  private async loadOnce(url: string): Promise<ImageBitmap | null> {
    if (this.flyer?.url === url) return this.flyer.image;
    const image = await loadFlyer(url, AbortSignal.timeout(FLYER_MS));
    if (image) this.flyer = { url, image };
    return image;
  }
}
