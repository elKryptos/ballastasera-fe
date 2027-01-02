import { Component, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable, catchError, switchMap, throwError } from 'rxjs';
import { VENUE_TYPE_LABELS } from '../../../../core/config/map-pins';
import { VenueAdminDto } from '../../../../core/models/venue.model';
import { AdminService } from '../../../../core/services/admin.service';
import { apiErrorMessage, isSubmissionChanged } from '../../../../core/utils/api-errors';
import { PendingAction } from '../../../../core/utils/pending-action';
import { ConfirmSheet } from '../../../../shared/confirm-sheet/confirm-sheet';

const REVIEW_ERRORS = {
  404: 'Questo locale non c\'è più.',
  VENUE_CHANGED: 'È stato corretto da chi l\'ha segnalato: ora vedi i dati nuovi. Ricontrollali e approvalo di nuovo.',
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
  /** Corrected by its author while it was on screen: as it is now. */
  readonly changed = output<VenueAdminDto>();

  protected readonly typeLabels = VENUE_TYPE_LABELS;
  protected readonly approving = new PendingAction();
  protected readonly deleting = new PendingAction();
  protected readonly askingDelete = signal(false);

  protected approve(): void {
    const { id, updatedAt } = this.venue();
    const approved = this.admin.approveVenue(id, updatedAt).pipe(catchError((error: unknown) => this.reloadChanged(error)));
    this.approving.run(approved, {
      complete: () => this.reviewed.emit(),
      errorMessage: (error) => apiErrorMessage(error, REVIEW_ERRORS),
    });
  }

  /** Nothing is approved unseen: the venue is shown as it is now, and the error still goes up to say so. */
  private reloadChanged(error: unknown): Observable<never> {
    if (!isSubmissionChanged(error)) return throwError(() => error);
    return this.admin.getVenue(this.venue().id).pipe(
      switchMap((venue) => {
        this.changed.emit(venue);
        return throwError(() => error);
      }),
    );
  }

  protected askToDelete(): void {
    this.deleting.error.set(null);
    this.askingDelete.set(true);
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
