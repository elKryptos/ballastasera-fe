import { Component, booleanAttribute, computed, inject, input } from '@angular/core';
import { CityEventsService } from '../../core/services/city-events.service';

/** The gap a flyer would fill, dashed, in front of two of the city's flyers already loaded, spread like a
 * hand of cards (none loaded, just the gap): in «Cosa manca?» (ContributeSheet), fanning out as it opens,
 * and `small`, still, in «Manca una serata?» (MissingNightCard). */
@Component({
  selector: 'app-flyer-fan',
  template: `
    @for (url of flyers(); track url; let second = $index) {
    <img [src]="url" alt="" draggable="false" loading="lazy" decoding="async" class="flyer"
      [class.right]="second" />
    }
    <span class="gap">
      @if (day(); as day) {
      <span class="text-[0.875em] leading-[1.15] font-bold">{{ day.short }}</span>
      <span class="font-display text-[2.375em] leading-[1.05] font-extrabold text-(--ev-text)">{{ day.num }}</span>
      } @else {
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
        <path d="M12 5v14M5 12h14" />
      </svg>
      }
    </span>
  `,
  styleUrl: './flyer-fan.css',
  host: { 'aria-hidden': 'true', '[class.small]': 'small()', '[class.alone]': '!flyers().length' },
})
export class FlyerFan {
  /** Whose flyers; null, the first city loaded. */
  readonly cityId = input<number | null>(null);
  /** The empty day the gap is for: "Lun" and 21 in it, else a «+». */
  readonly day = input<{ short: string; num: number } | null>(null);
  readonly small = input(false, { transform: booleanAttribute });

  private readonly cityEvents = inject(CityEventsService);

  /** Two different flyers of the city's nights, as they're already here: nothing is asked for them. */
  protected readonly flyers = computed(() => {
    const id = this.cityId();
    const entries = this.cityEvents.entries();
    const events = (id === null ? entries.values().next().value : entries.get(id))?.events ?? [];
    const urls = events.map((event) => event.flyerUrl).filter((url): url is string => !!url);
    return [...new Set(urls)].slice(0, 2);
  });
}
