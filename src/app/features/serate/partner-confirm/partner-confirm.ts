import { Component, computed, inject, input, model, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EventCardDto } from '../../../core/models/event.model';
import { AuthService } from '../../../core/services/auth.service';
import { nightPlace } from '../../../core/utils/event-format';
import { PersonAvatar } from '../../../shared/person-avatar/person-avatar';
import { Sheet } from '../../../shared/sheet/sheet';

/**
 * "Cerco qualcuno" turned on from a Serate row (canvas, «Serate · Cerco qualcuno, spiegato»): never at
 * once, always through this, which says what it does — the green dot by the viewer's name in «Chi ci
 * va» and on their profile, shown as they'll be seen, for this night only. With a private profile
 * nobody would see it: it says so and leads to Il tuo account, or turns it on anyway, saved for when
 * the profile is public. Turning it off needs nothing (GoingChips).
 */
@Component({
  selector: 'app-partner-confirm',
  imports: [PersonAvatar, RouterLink, Sheet],
  template: `
    <app-sheet [(open)]="open" title="Cerchi qualcuno con cui ballare?" [subtitle]="subtitle()">
      <div class="flex flex-col gap-3.5 px-1 pb-1">
        @if (isPrivate()) {
        <div class="flex gap-2.5 rounded-2xl border border-(--ev-price)/35 bg-(--ev-price)/8 p-3">
          <svg viewBox="0 0 24 24" class="mt-px size-5 shrink-0 text-(--ev-price)" fill="none" stroke="currentColor"
            stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="5" y="11" width="14" height="10" rx="2.5" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
          <p class="text-sm leading-relaxed">
            <strong>Il tuo profilo è privato:</strong> in «Chi ci va» non si vede il tuo nome, e nemmeno il
            pallino verde. Rendilo pubblico e chi va da solo a questa serata ti trova.
          </p>
        </div>
        } @else if (me(); as me) {
        <!-- What the others will see: the viewer's own row in «Chi ci va», with the dot. -->
        <div class="flex flex-col gap-1.5" aria-hidden="true">
          <span class="text-[0.6875rem] font-extrabold tracking-[0.08em] text-(--ev-soft) uppercase">
            Così ti vedono in «Chi ci va»
          </span>
          <div class="flex items-center gap-3 rounded-2xl border border-(--ev-edge) bg-(--ev-raised) px-3 py-2.5">
            <span class="relative shrink-0">
              <app-person-avatar class="size-10.5 rounded-full" [userId]="me.userId" [name]="me.displayName" [url]="me.avatarUrl" />
              <span class="absolute -right-0.5 -bottom-0.5 size-3.5 rounded-full border-3 border-(--ev-raised) bg-(--color-mint)"></span>
            </span>
            <span class="flex min-w-0 flex-col">
              <span class="truncate text-[0.9375rem] font-extrabold">{{ me.displayName }}</span>
              <span class="text-[0.8125rem] font-bold text-(--ev-partner)">cerca qualcuno con cui ballare</span>
            </span>
          </div>
        </div>
        <p class="text-sm leading-relaxed">
          Accanto al tuo nome, in «Chi ci va» e sul tuo profilo, compare il
          <strong class="text-(--ev-partner)">pallino verde</strong>: chi va da solo a questa serata ti trova.
          Vale solo per questa serata, e lo togli quando vuoi.
        </p>
        }
      </div>

      <div sheetFooter class="flex flex-col gap-2 border-t border-(--ev-edge) px-4 pt-3 pb-6">
        <div class="flex gap-2">
          <button type="button" class="action border border-(--ev-edge) px-4.5 text-(--ev-text)" (click)="open.set(false)">
            Annulla
          </button>
          @if (isPrivate()) {
          <a routerLink="/il-tuo-account" class="action flex-1 bg-(--ev-primary) text-(--ev-on-primary) no-underline"
            (click)="open.set(false)">
            Vai a Il tuo account
          </a>
          } @else {
          <button type="button" class="action flex-1 bg-(--ev-partner) text-(--ev-on-partner)" (click)="confirm()">
            Sì, cerco qualcuno
          </button>
          }
        </div>
        @if (isPrivate()) {
        <button type="button"
          class="h-10 cursor-pointer self-center px-3 text-[0.8125rem] font-bold text-(--ev-soft) underline underline-offset-3"
          (click)="confirm()">
          Accendilo lo stesso
        </button>
        }
      </div>
    </app-sheet>
  `,
  styles: `
    .action {
      display: flex;
      height: 3rem;
      align-items: center;
      justify-content: center;
      border-radius: 0.875rem;
      font-size: 0.9375rem;
      font-weight: 800;
      cursor: pointer;
    }
  `,
})
export class PartnerConfirm {
  private readonly auth = inject(AuthService);

  readonly open = model(false);
  readonly event = input.required<EventCardDto>();
  /** "Sì, cerco qualcuno", or "Accendilo lo stesso" with a private profile. */
  readonly confirmed = output<void>();

  protected readonly me = this.auth.currentUser;
  protected readonly isPrivate = computed(() => this.me()?.showProfilePublic === false);
  protected readonly subtitle = computed(() => {
    const place = nightPlace(this.event());
    return place ? `${this.event().title} · ${place}` : this.event().title;
  });

  protected confirm(): void {
    this.open.set(false);
    this.confirmed.emit();
  }
}
