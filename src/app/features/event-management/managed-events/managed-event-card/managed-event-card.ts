import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EventCardDto } from '../../../../core/models/event.model';
import { addressPrimary, formatClock, isOverAt, submitterLabel } from '../../../../core/utils/event-format';
import { dateBadge } from '../../../../core/utils/event-schedule';
import { EventStatusBadge } from '../../event-status-badge/event-status-badge';
import { EventManagementScope } from '../../../../core/services/event-management.service';
import { lockedForSubmitter } from '../../submitter-lock';

/** One night of the management lists, as on the canvas: the date block, the title, the time and the
 * place. The admin's card (AdminSerate) says whose night it is and where it stands; the organizer's
 * (SeratePubblicate) marks the series and the cancelled ones, and counts the likes too; the proposer's
 * («Le tue segnalazioni») says where it stands, and who manages it once its organizer does. Opens the
 * night's page. Presentational: the list owns the nights. */
@Component({
  selector: 'app-managed-event-card',
  imports: [RouterLink, EventStatusBadge],
  templateUrl: './managed-event-card.html',
  host: { class: 'block' },
})
export class ManagedEventCard {
  readonly event = input.required<EventCardDto>();
  /** The night's page. */
  readonly link = input.required<string>();
  readonly variant = input<EventManagementScope>('organizer');
  /** Clock tick from the list, to tell a night that's over. */
  readonly now = input.required<number>();

  protected readonly date = computed(() => dateBadge(this.event().startAt));
  /** Its weekday's colour, as on Serate (--ev-day-0…6, 0 = Sunday). */
  protected readonly dayColor = computed(() => `var(--ev-day-${new Date(this.event().startAt).getDay()})`);
  protected readonly time = computed(() => formatClock(this.event().startAt));
  protected readonly place = computed(() => this.event().venueName ?? addressPrimary(this.event().address));
  protected readonly ended = computed(() => isOverAt(this.event(), this.now()));
  /** A night the user proposed, now its organizer's (D6): «La gestisce …», without actions. */
  protected readonly managedByOwner = computed(() => lockedForSubmitter(this.event().status, this.event().organizerClaimed));
  /** A proposed night waiting for the admin or its organizer («Da rivedere»): who sent it, if they're still
   * around. */
  protected readonly reviewing = computed(() => this.variant() !== 'submitter' && this.event().status === 'PENDING');
  protected readonly submitter = computed(() => {
    const submitter = this.event().submittedBy;
    return submitter ? submitterLabel(submitter) : null;
  });
  /** Whose night it is, for the admin. One without an organizer may never have had one (proposed at an
   * address, or at a venue nobody organizes at): who proposed it then, unless «Da rivedere» already says so. */
  protected readonly owner = computed(() => {
    const organizer = this.event().organizerName;
    if (organizer) return `di ${organizer}`;
    const submitter = this.submitter();
    return submitter && !this.reviewing() ? `Segnalata da ${submitter}` : 'Senza organizzatore';
  });
  /** "Ogni venerdì": a series repeats on its night's weekday. */
  protected readonly series = computed(() => {
    const event = this.event();
    if (!event.seriesId) return null;
    return `Ogni ${new Date(event.startAt).toLocaleDateString('it-IT', { weekday: 'long' })}`;
  });
}
