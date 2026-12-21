import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FEATURE_FLAGS } from '../../../core/config/feature-flags';
import { EventCardDto } from '../../../core/models/event.model';
import { UserSummaryDto } from '../../../core/models/social.model';
import { EventsService } from '../../../core/services/events.service';
import { FeatureFlagService } from '../../../core/services/feature-flag.service';
import { formatClock } from '../../../core/utils/event-format';
import { DAY_MS, capitalize, eventNight, nightOf } from '../../../core/utils/event-filters';
import { friendsWho } from '../../../core/utils/profile-view';
import { PersonAvatar } from '../../../shared/person-avatar/person-avatar';

/** Friends' faces before the names say the rest. */
const FACES = 3;

/**
 * The Serate tab's «Ci vai» (Serate v2, phase 5): the soonest night the visitor goes to, floating over the
 * phones' bottom bar (and coming down with it when it steps aside), over the panel on a desktop. Its flyer,
 * "Ci vai · Stasera alle 22:00" (past this week, with the day's number: "Sabato 2 alle 22:30"), its title,
 * and the faces of the friends going too (social: one night, one request). A tap opens that night in the
 * list.
 */
@Component({
  selector: 'app-next-night',
  imports: [PersonAvatar],
  template: `
    @let night = event();
    <button type="button" (click)="opened.emit()"
      class="flex h-14 w-full cursor-pointer items-center gap-2.75 rounded-[1.125rem] border border-(--ev-go-edge) py-0 pr-3 pl-1.5 text-left text-(--ev-text) shadow-(--ev-shadow) active:scale-[0.99]"
      style="background: var(--go-wash) border-box">
      @if (night.flyerUrl; as url) {
      <img [src]="url" alt="" class="block h-11 w-9.5 shrink-0 rounded-[0.625rem] object-cover object-top" decoding="async" />
      }
      <span class="flex min-w-0 flex-1 flex-col">
        <span class="truncate text-[0.78125rem] leading-4 font-bold text-(--ev-link)">Ci vai · {{ when() }}</span>
        <span class="truncate text-[0.9375rem] leading-4.75 font-bold">{{ night.title }}</span>
      </span>
      @if (faces().length) {
      <span class="flex shrink-0 pr-1.75" aria-hidden="true">
        @for (friend of faces(); track friend.userId) {
        <app-person-avatar class="-mr-1.75 size-6.5 rounded-full border-2 border-(--ev-surface) text-[0.6875rem]"
          [userId]="friend.userId" [name]="friend.displayName" [url]="friend.avatarUrl" />
        }
      </span>
      <span class="sr-only">{{ friendsText() }}</span>
      }
      <svg viewBox="0 0 24 24" class="size-4.5 shrink-0 text-(--ev-soft)" fill="none" stroke="currentColor"
        stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M9 6l6 6-6 6" />
      </svg>
    </button>
  `,
  // Its warm wash is a row's gone to (styles.css, app-next-night with app-swipe-row's).
  host: { class: 'block' },
})
export class NextNight {
  private readonly events = inject(EventsService);
  private readonly socialEnabled = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.social);

  readonly event = input.required<EventCardDto>();
  /** The page's clock. */
  readonly now = input.required<number>();
  /** Tapped: the page opens that night in its list. */
  readonly opened = output<void>();

  protected readonly friends = signal<UserSummaryDto[]>([]);
  protected readonly faces = computed(() => this.friends().slice(0, FACES));
  /** "Stasera alle 22:00", "Domani…", "Sabato…", past this week "Sabato 2…". */
  protected readonly when = computed(() => {
    const event = this.event();
    const now = this.now();
    const night = eventNight(event, now);
    const ahead = night - nightOf(now);
    const date = new Date(night * DAY_MS);
    const weekday = capitalize(date.toLocaleDateString('it-IT', { weekday: 'long', timeZone: 'UTC' }));
    const day = ahead === 0 ? 'Stasera' : ahead === 1 ? 'Domani' : ahead < 7 ? weekday : `${weekday} ${date.getUTCDate()}`;
    return `${day} alle ${formatClock(event.startAt)}`;
  });
  protected readonly friendsText = computed(
    () => `Ci ${this.friends().length === 1 ? 'va' : 'vanno'} anche ${friendsWho(this.friends(), FACES)}`,
  );
  /** The friends are the night's, not its counts': asked again only for another night. */
  private readonly eventId = computed(() => this.event().id);

  constructor() {
    effect(() => {
      const eventId = this.eventId();
      this.friends.set([]);
      if (!this.socialEnabled) return;
      untracked(() =>
        this.events.getFriendsGoing(eventId).subscribe({
          next: (friends) => this.friends.set(friends),
          error: () => this.friends.set([]),
        }),
      );
    });
  }
}
