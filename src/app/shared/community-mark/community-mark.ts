import { Component, computed, input } from '@angular/core';
import { EventSubmitterDto } from '../../core/models/event.model';
import { submitterLabel } from '../../core/utils/event-format';

/** «Segnalata da @user» on a night's card (D17), in the community's violet: credit, not a link (the card
 * is one already). Its page carries the chip that opens the profile (event-details' submitter-chip). */
@Component({
  selector: 'app-community-mark',
  host: {
    class:
      'inline-flex min-w-0 max-w-full items-center rounded-lg bg-(--ev-community-bg) px-2 py-0.5 text-[0.6875rem] font-extrabold tracking-normal text-(--ev-community) normal-case',
  },
  template: `<span class="truncate">Segnalata da {{ label() }}</span>`,
})
export class CommunityMark {
  readonly submitter = input.required<EventSubmitterDto>();
  protected readonly label = computed(() => submitterLabel(this.submitter()));
}
