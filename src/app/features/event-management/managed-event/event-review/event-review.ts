import { Component, computed, inject, input, output } from '@angular/core';
import { EventDetailDto } from '../../../../core/models/event.model';
import { EventManagementService } from '../../../../core/services/event-management.service';
import { submitterLabel } from '../../../../core/utils/event-format';
import { PendingAction } from '../../../../core/utils/pending-action';
import { EVENT_MANAGEMENT_CONTEXT } from '../../event-management.context';
import { eventErrorMessage } from '../../event-management-errors';

/**
 * «Da rivedere», on a proposed night's page for the admin or its organizer: who sent it, the new
 * venue that goes out with it (D15), and «Pubblica». Wrong or a duplicate: «Elimina», in the danger
 * zone below; to fix something first, «Modifica».
 */
@Component({
  selector: 'app-event-review',
  host: { class: 'flex flex-col gap-2.5 rounded-[1.125rem] border border-(--ev-pick)/45 bg-(--ev-pick)/8 p-3.5' },
  templateUrl: './event-review.html',
})
export class EventReview {
  private readonly context = inject(EVENT_MANAGEMENT_CONTEXT);
  private readonly service = inject(EventManagementService);

  readonly event = input.required<EventDetailDto>();
  readonly published = output<EventDetailDto>();

  protected readonly publishing = new PendingAction();
  protected readonly submitter = computed(() => {
    const submitter = this.event().submittedBy;
    return submitter ? submitterLabel(submitter) : null;
  });
  /** Its venue was proposed with it: publishing the night approves it too. */
  protected readonly newVenue = computed(() => {
    const venue = this.event().venue;
    return venue?.status === 'PENDING' ? venue : null;
  });

  protected publish(): void {
    this.publishing.run(this.service.updateStatus(this.context.scope, this.event().id, 'PUBLISHED'), {
      next: (event) => this.published.emit(event),
      errorMessage: eventErrorMessage,
    });
  }
}
