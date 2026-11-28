import { Component, computed, input } from '@angular/core';
import { EventCardDto } from '../../core/models/event.model';
import { formatClock, isLiveAt, nightPlace } from '../../core/utils/event-format';
import { goingWords } from '../../core/utils/going-faces';
import { nightShortLabel } from '../../core/utils/event-filters';
import { EventPinIcon } from '../event-filters/pin-icons';
import { EventPrice } from '../event-price/event-price';

/**
 * A night in three short lines beside its flyer (or its type's pin): the title; LIVE or the time,
 * then the venue (else the town); the price and how many go — only the number, never who. The map's row
 * of cards, a button each.
 */
@Component({
  selector: 'app-night-summary',
  imports: [EventPinIcon, EventPrice],
  template: `
    @let night = event();
    <span class="relative flex h-13 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[0.625rem] bg-(--ev-raised)"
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
        @if (night.goingCount > 0) {
        <span aria-hidden="true">·</span>
        <span class="truncate">{{ night.goingCount }} {{ goingWords(night.goingCount) }}</span>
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

  protected readonly live = computed(() => isLiveAt(this.event(), this.now()));
  /** The day before the time ("Domani · 23:00"): the map's row mixes days. */
  protected readonly when = computed(() => `${nightShortLabel(this.event(), this.now())} · ${formatClock(this.event().startAt)}`);
  protected readonly place = computed(() => nightPlace(this.event()));
  protected readonly goingWords = goingWords;
}
