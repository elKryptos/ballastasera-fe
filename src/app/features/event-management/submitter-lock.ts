import { EventStatus } from '../../core/models/event.model';

/** D6, option A: a proposed night is managed by whoever proposed it while it waits (PENDING), even at
 * a venue whose organizer has an owner; once that owner (or the admin) has published it, it's theirs,
 * and the proposer only sees it (the backend answers 403). Unclaimed, it stays the proposer's. */
export function lockedForSubmitter(status: EventStatus, organizerClaimed: boolean): boolean {
  return organizerClaimed && status !== 'PENDING';
}

/** Whoever proposed it may open its form: not once it's their organizer's, nor once cancelled (its page is
 * public and nobody reviews it again, so the backend answers 403). Deleting it stays possible. */
export function editableBySubmitter(status: EventStatus, organizerClaimed: boolean): boolean {
  return status !== 'CANCELLED' && !lockedForSubmitter(status, organizerClaimed);
}
