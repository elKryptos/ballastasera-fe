import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronLeft } from '@ng-icons/lucide';
import { VenueAdminDto } from '../../../core/models/venue.model';
import { AdminService } from '../../../core/services/admin.service';
import { SidebarPushDirective } from '../../../shared/directives/sidebar-push.directive';
import { PendingVenueCard } from './pending-venue-card/pending-venue-card';

/** «Locali da rivedere»: the venues users proposed on their own («Segnala un locale»), oldest first,
 * each approved, fixed or deleted. One proposed with a night goes out with it, from «Da rivedere». */
@Component({
  selector: 'app-pending-venues',
  imports: [RouterLink, NgIcon, SidebarPushDirective, PendingVenueCard],
  providers: [provideIcons({ lucideChevronLeft })],
  host: { class: 'block min-h-dvh bg-ground text-(--ev-text)' },
  templateUrl: './pending-venues.html',
})
export class PendingVenues {
  protected readonly venues = signal<VenueAdminDto[] | null>(null);
  protected readonly loadFailed = signal(false);

  constructor() {
    inject(AdminService)
      .getVenuesByStatus('PENDING')
      .subscribe({
        next: (venues) => this.venues.set(venues),
        error: () => this.loadFailed.set(true),
      });
  }

  /** Corrected by its author since the list came in: its card shows it as it is now. */
  protected onChanged(changed: VenueAdminDto): void {
    this.venues.update((venues) => venues?.map((venue) => (venue.id === changed.id ? changed : venue)) ?? null);
  }

  /** Approved or deleted: no longer waiting. */
  protected onReviewed(id: string): void {
    this.venues.update((venues) => venues?.filter((venue) => venue.id !== id) ?? null);
  }
}
