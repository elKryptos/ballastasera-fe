import { isPlatformBrowser } from '@angular/common';
import { Component, ElementRef, PLATFORM_ID, booleanAttribute, computed, effect, inject, input, model, signal, untracked, viewChild } from '@angular/core';
import { ToastService } from '../../core/services/toast.service';
import { injectPageShare } from '../../core/utils/page-share';
import { STORY_HEIGHT, STORY_WIDTH } from '../../core/utils/story-canvas';
import { Sheet } from '../sheet/sheet';

/** Draws a card on a story's canvas (STORY_WIDTH × STORY_HEIGHT), its pictures and fonts already in. */
export type PaintStory = (ctx: CanvasRenderingContext2D) => void;

/** Instagram stores a JPEG anyway. */
const JPEG_QUALITY = 0.92;

/** A phone (or a tablet): a computer's own share panel has no stories to go to, so there the card downloads. */
function onPhone(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
}

/**
 * The sheet that shares something as a card for the stories: a dancer's profile (ShareSheet), a night
 * (NightShare). The card is drawn on opening and its file made at once, so the tap only has to hand it over
 * (a phone forgets the tap if the picture is still being made): "Condividi nelle storie" where a phone can
 * share files, "Scarica la card" elsewhere; and "Copia il link". What's projected goes under the card.
 */
@Component({
  selector: 'app-story-sheet',
  imports: [Sheet],
  templateUrl: './story-sheet.html',
  styleUrl: './story-sheet.css',
})
export class StorySheet {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly toasts = inject(ToastService);
  private readonly pageShare = injectPageShare();

  readonly open = model(false);
  readonly title = input.required<string>();
  readonly subtitle = input<string | null>(null);
  /** What the card says, for a screen reader: it's a picture. */
  readonly label = input.required<string>();
  /** Loads what the card needs, then gives back how it's drawn. */
  readonly prepare = input.required<() => Promise<PaintStory>>();
  /** The whole address. */
  readonly link = input.required<string>();
  /** The title given with the link to whatever it's shared to. */
  readonly shareTitle = input.required<string>();
  /** Its extension is the picture's kind: .png, or .jpg for a card over a photo (a PNG of one is a few MB). */
  readonly fileName = input.required<string>();
  /** The link matters as much as the card (a night's): a button to send it alone and, as nothing on a story's
   * picture can be tapped, it's copied along with the card, to paste with the «Link» sticker. */
  readonly sendLink = input(false, { transform: booleanAttribute });

  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('card');
  protected readonly width = STORY_WIDTH;
  protected readonly height = STORY_HEIGHT;

  /** Phones that can hand a picture to Instagram; elsewhere the button downloads it. */
  protected readonly canShareFiles =
    this.isBrowser &&
    onPhone() &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [new File([], 'x.png', { type: 'image/png' })] });
  protected readonly canSendLink = this.isBrowser && onPhone() && typeof navigator.share === 'function';
  protected readonly copied = computed(() => this.pageShare.copied() === 'link');

  protected readonly drawing = signal(false);
  /** The card on screen, ready to go; null while it's drawn, or if it couldn't be. */
  private readonly file = signal<File | null>(null);
  /** Which drawing is the last one asked for: another night's, late, isn't drawn over it. */
  private run = 0;

  constructor() {
    effect(() => {
      const canvas = this.canvas()?.nativeElement;
      if (!this.open() || !canvas || !this.isBrowser) return;
      const prepare = this.prepare();
      untracked(() => void this.draw(canvas, prepare));
    });
  }

  protected async shareCard(): Promise<void> {
    const file = this.file();
    if (!file) {
      // Drawn again meanwhile, for the next tap: this one would be too old by then for the phone to share.
      const canvas = this.canvas()?.nativeElement;
      if (canvas) void this.draw(canvas, this.prepare());
      this.toasts.show("Non siamo riusciti a preparare l'immagine. Riprova tra poco.");
      return;
    }
    if (!this.canShareFiles) {
      download(file);
      return;
    }
    // Copied before the phone's own sheet covers the page, which couldn't any more.
    if (this.sendLink()) await this.copyLink();
    try {
      // The picture alone where the link is copied apart: with an address too, some phones leave Instagram out.
      await navigator.share(this.sendLink() ? { files: [file] } : { files: [file], title: this.shareTitle(), url: this.link() });
    } catch (error) {
      // Dismissed: nothing to say. But a phone that wouldn't open its sheet at all (it took the tap for an old
      // one) is said, or the button would seem to do nothing.
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        this.toasts.show('Il telefono non ha aperto la condivisione. Riprova.');
      }
    }
  }

  protected shareLink(): void {
    void this.pageShare.share(this.shareTitle(), this.link());
  }

  protected async copyLink(): Promise<void> {
    const copied = await this.pageShare.copy(this.link(), 'link');
    if (!copied) this.toasts.show('Non siamo riusciti a copiare il link.');
  }

  private async draw(canvas: HTMLCanvasElement, prepare: () => Promise<PaintStory>): Promise<void> {
    const run = ++this.run;
    this.file.set(null);
    this.drawing.set(true);
    const context = canvas.getContext('2d');
    // Not the card of before while this one comes in.
    context?.clearRect(0, 0, STORY_WIDTH, STORY_HEIGHT);
    try {
      const paint = await prepare();
      if (run !== this.run || !context) return;
      paint(context);
      const file = await toFile(canvas, this.fileName());
      if (run === this.run) this.file.set(file);
    } catch {
      // No picture then: the button says so.
    } finally {
      if (run === this.run) this.drawing.set(false);
    }
  }
}

function toFile(canvas: HTMLCanvasElement, name: string): Promise<File | null> {
  const type = name.endsWith('.png') ? 'image/png' : 'image/jpeg';
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob && new File([blob], name, { type })), type, JPEG_QUALITY));
}

function download(file: File): void {
  const url = URL.createObjectURL(file);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = file.name;
  anchor.click();
  // Not right away: the download reads the URL after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
