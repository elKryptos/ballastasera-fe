import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FEATURE_FLAGS } from '../../../core/config/feature-flags';
import { EventCardDto } from '../../../core/models/event.model';
import { UserSummaryDto } from '../../../core/models/social.model';
import { EventsService } from '../../../core/services/events.service';
import { FeatureFlagService } from '../../../core/services/feature-flag.service';
import { formatClock } from '../../../core/utils/event-format';
import { nightDateLabel } from '../../../core/utils/event-filters';
import { friendsWho } from '../../../core/utils/profile-view';
import { PersonAvatar } from '../../../shared/person-avatar/person-avatar';

/** Friends' faces before the names say the rest. */
const FACES = 3;

/**
 * The Serate tab's «Ci vai» card, over the days: the soonest night the visitor goes to, its time in
 * rose, and who of their friends goes too ("Ci vanno anche Giulia e Sara", social only: one night,
 * one request — the list's cards say only how many go). Without friends there, when and where.
 */
@Component({
  selector: 'app-next-night',
  imports: [RouterLink, PersonAvatar],
  template: `
    @let night = event();
    <a [routerLink]="['/evento', night.id]"
      class="flex items-center gap-3 rounded-2xl border border-rose/45 bg-linear-135 from-rose/16 to-(--ev-surface) to-70% px-3 py-2.5 text-(--ev-text) no-underline transition-transform active:scale-[0.99]">
      <span class="flex w-12.5 shrink-0 flex-col items-center rounded-xl bg-rose py-1.5 leading-[1.05] text-(--ev-on-rose)">
        <span class="text-[0.5625rem] font-extrabold tracking-[0.08em] uppercase">Ci vai</span>
        <span class="font-display text-base font-extrabold tabular-nums">{{ start() }}</span>
      </span>
      <span class="flex min-w-0 grow flex-col gap-1">
        <span class="truncate text-[0.9375rem] font-extrabold">{{ night.title }}</span>
        @if (friends().length) {
        <span class="flex min-w-0 items-center gap-2 text-[0.8125rem] text-(--ev-soft)">
          <span class="flex shrink-0" aria-hidden="true">
            @for (friend of faces(); track friend.userId; let first = $first) {
            <app-person-avatar class="size-6 rounded-full border-2 border-(--ev-surface) text-[0.625rem]" [class.-ml-2]="!first"
              [userId]="friend.userId" [name]="friend.displayName" [url]="friend.avatarUrl" />
            }
          </span>
          <span class="truncate">{{ friendsText() }}</span>
        </span>
        } @else {
        <span class="truncate text-[0.8125rem] text-(--ev-soft)">{{ whenWhere() }}</span>
        }
      </span>
      <svg viewBox="0 0 24 24" class="size-4.5 shrink-0 text-(--ev-soft)" fill="none" stroke="currentColor"
        stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M9 6l6 6-6 6" />
      </svg>
    </a>
  `,
  host: { class: 'block' },
})
export class NextNight {
  private readonly events = inject(EventsService);
  private readonly socialEnabled = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.social);

  readonly event = input.required<EventCardDto>();
  /** The page's clock. */
  readonly now = input.required<number>();

  protected readonly friends = signal<UserSummaryDto[]>([]);
  protected readonly faces = computed(() => this.friends().slice(0, FACES));
  protected readonly start = computed(() => formatClock(this.event().startAt));
  protected readonly whenWhere = computed(() => {
    const event = this.event();
    return [nightDateLabel(event, this.now()), event.venueName].filter(Boolean).join(' · ');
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
