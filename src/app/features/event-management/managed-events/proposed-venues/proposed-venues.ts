import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { VENUE_TYPE_LABELS } from '../../../../core/config/map-pins';
import { CityDto } from '../../../../core/models/city.model';
import { VenueDetailDto } from '../../../../core/models/venue.model';
import { CitiesService } from '../../../../core/services/cities.service';
import { VenuesService } from '../../../../core/services/venues.service';
import { apiErrorMessage } from '../../../../core/utils/api-errors';
import { addressPrimary } from '../../../../core/utils/event-format';
import { PendingAction } from '../../../../core/utils/pending-action';
import { upcomingCityOf } from '../../../../core/utils/upcoming-city';
import { ConfirmSheet } from '../../../../shared/confirm-sheet/confirm-sheet';
import { UpcomingCityNote } from '../../../../shared/upcoming-city-note/upcoming-city-note';
import { EVENT_MANAGEMENT_CONTEXT } from '../../event-management.context';
import { EventStatusBadge } from '../../event-status-badge/event-status-badge';

/** The 409's night may be someone else's: the same venue proposed twice is one (D14). */
const WITHDRAW_ERRORS = {
  403: 'Questo locale non si può più ritirare: è già stato controllato.',
  409: 'C\'è una serata in programma in questo locale: finché c\'è, non puoi ritirarlo.',
};

/** «Le tue segnalazioni», Locali: the venues the user proposed, waiting («In attesa», which they can
 * correct or take back) or out («Pubblicato», with its page). No status of its own when the admin deletes one:
 * it's just gone (D16). */
@Component({
  selector: 'app-proposed-venues',
  imports: [RouterLink, ConfirmSheet, EventStatusBadge, UpcomingCityNote],
  host: { class: 'flex flex-col gap-2.5' },
  templateUrl: './proposed-venues.html',
})
export class ProposedVenues {
  private readonly venues = inject(VenuesService);
  protected readonly basePath = inject(EVENT_MANAGEMENT_CONTEXT).basePath;

  protected readonly proposals = signal<VenueDetailDto[] | null>(null);
  protected readonly loadFailed = signal(false);
  protected readonly typeLabels = VENUE_TYPE_LABELS;
  protected readonly addressPrimary = addressPrimary;
  /** The cities in arrivo. Failing to load, a venue there just says «In attesa». */
  private readonly upcomingCities = toSignal(inject(CitiesService).getUpcomingOrNone(), { initialValue: [] });

  /** «Ritira»: asked first in a bottom sheet. */
  protected readonly withdrawing = signal<VenueDetailDto | null>(null);
  protected readonly withdrawal = new PendingAction();

  constructor() {
    this.venues.getMyProposals().subscribe({
      next: (venues) => this.proposals.set(venues),
      error: () => this.loadFailed.set(true),
    });
  }

  /** The city a waiting venue waits for, when it's one in arrivo (D21). */
  protected upcomingCity(venue: VenueDetailDto): CityDto | null {
    return upcomingCityOf(this.upcomingCities(), venue.cityId);
  }

  protected askToWithdraw(venue: VenueDetailDto): void {
    this.withdrawal.error.set(null);
    this.withdrawing.set(venue);
  }

  protected withdraw(): void {
    const venue = this.withdrawing();
    if (!venue) return;
    this.withdrawal.run(this.venues.cancelProposal(venue.id), {
      complete: () => {
        this.proposals.update((venues) => venues?.filter((v) => v.id !== venue.id) ?? null);
        this.withdrawing.set(null);
      },
      errorMessage: (error) => apiErrorMessage(error, WITHDRAW_ERRORS),
    });
  }
}
