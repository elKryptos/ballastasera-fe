import { Component, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { VENUE_TYPE_LABELS } from '../../../../core/config/map-pins';
import { VenueAdminDto } from '../../../../core/models/venue.model';
import { AdminService } from '../../../../core/services/admin.service';
import { apiErrorMessage } from '../../../../core/utils/api-errors';
import { PendingAction } from '../../../../core/utils/pending-action';
import { ConfirmSheet } from '../../../../shared/confirm-sheet/confirm-sheet';

const REVIEW_ERRORS = {
  404: 'Questo locale non c\'è più.',
  409: 'Ha delle serate in programma: le trovi in «Da rivedere». Pubblicale o eliminale prima.',
};

/** One proposed venue: what it is, where, who sent it, and «Approva», «Modifica» (the admin's venue
 * form) or «Elimina», asked first. */
@Component({
  selector: 'app-pending-venue-card',
  imports: [RouterLink, ConfirmSheet],
  host: { class: 'block' },
  templateUrl: './pending-venue-card.html',
})
export class PendingVenueCard {
  private readonly admin = inject(AdminService);

  readonly venue = input.required<VenueAdminDto>();
  /** Approved or deleted. */
  readonly reviewed = output<void>();

  protected readonly typeLabels = VENUE_TYPE_LABELS;
  protected readonly approving = new PendingAction();
  protected readonly deleting = new PendingAction();
  protected readonly askingDelete = signal(false);

  protected approve(): void {
    this.approving.run(this.admin.approveVenue(this.venue().id), {
      complete: () => this.reviewed.emit(),
      errorMessage: (error) => apiErrorMessage(error, REVIEW_ERRORS),
    });
  }

  protected delete(): void {
    this.deleting.run(this.admin.deleteVenue(this.venue().id), {
      complete: () => {
        this.askingDelete.set(false);
        this.reviewed.emit();
      },
      errorMessage: (error) => apiErrorMessage(error, REVIEW_ERRORS),
    });
  }
}
