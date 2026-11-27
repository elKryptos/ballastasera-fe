import { Component, booleanAttribute, computed, input } from '@angular/core';
import { EventCardDto } from '../../core/models/event.model';
import { addressTown, formatClock, isLiveAt } from '../../core/utils/event-format';
import { nightShortLabel } from '../../core/utils/event-filters';
import { EventPinIcon } from '../event-filters/pin-icons';
import { EventPrice } from '../event-price/event-price';

/**
 * A night in three short lines beside its flyer (or its type's pin): the title; LIVE or the time,
 * then the venue (else the town); the price, "Ci vai" for the visitor's own, and how many go — only
 * the number, never who. The Serate tab's cards and the map's row of cards, each wrapping it in its
 * own link or button. The flyer is 3×4rem unless the host sets --flyer-w and --flyer-h.
 */
@Component({
  selector: 'app-night-summary',
  imports: [EventPinIcon, EventPrice],
  template: `
    @let night = event();
    <span class="relative flex h-[var(--flyer-h,4rem)] w-[var(--flyer-w,3rem)] shrink-0 items-center justify-center overflow-hidden rounded-[0.625rem] bg-(--ev-raised)"
      aria-hidden="true">
      @if (night.flyerUrl; as flyer) {
      <img class="absolute inset-0 size-full object-cover" [src]="flyer" alt="" loading="lazy" decoding="async" />
      } @else {
      <app-event-pin-icon [type]="night.eventType" [size]="28" />
      }
    </span>
    <span class="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
      <span class="truncate text-[0.9375rem] font-extrabold">{{ night.title }}</span>
      <span class="flex min-w-0 items-center gap-1.25 text-[0.8125rem] whitespace-nowrap text-(--ev-soft)">
        @if (live()) {
        <span class="live-dot size-1.5 shrink-0 rounded-full bg-live" aria-hidden="true"></span>
        <strong class="font-bold text-(--ev-link)">Live</strong>
        } @else {
        <strong class="font-bold text-(--ev-text) tabular-nums">{{ when() }}</strong>
        }
        @if (place(); as place) {
        <span aria-hidden="true">·</span>
        <span class="truncate font-bold text-(--ev-place)">{{ place }}</span>
        }
      </span>
      <span class="flex min-w-0 items-center gap-1.25 text-[0.8125rem] whitespace-nowrap text-(--ev-soft) tabular-nums">
        <app-event-price class="font-extrabold" [event]="night" />
        @if (goingMe()) {
        <span aria-hidden="true">·</span>
        <strong class="font-bold text-rose">Ci vai</strong>
        }
        @if (showCount() && night.goingCount > 0) {
        <span aria-hidden="true">·</span>
        <span class="truncate">{{ night.goingCount }} ci {{ night.goingCount === 1 ? 'va' : 'vanno' }}</span>
        }
      </span>
    </span>
  `,
  host: { class: 'flex min-w-0 flex-1 items-center gap-3' },
})
export class NightSummary {
  readonly event = input.required<EventCardDto>();
  /** The page's clock: LIVE, and the day. */
  readonly now = input.required<number>();
  /** The visitor goes: "Ci vai". */
  readonly goingMe = input(false);
  /** "N ci vanno": off where the row says it already (the swipe rows' ✓ count). */
  readonly showCount = input(true);
  /** The day before the time ("Domani · 23:00"), where the nights of several days share a row: the map's.
   * The lists say the day in their headings. */
  readonly withDay = input(false, { transform: booleanAttribute });

  protected readonly live = computed(() => isLiveAt(this.event(), this.now()));
  protected readonly when = computed(() => {
    const event = this.event();
    const clock = formatClock(event.startAt);
    return this.withDay() ? `${nightShortLabel(event, this.now())} · ${clock}` : clock;
  });
  protected readonly place = computed(() => this.event().venueName ?? addressTown(this.event().address));
}
