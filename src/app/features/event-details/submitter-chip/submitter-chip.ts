import { Component, computed, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { EventSubmitterDto } from '../../../core/models/event.model';
import { submitterLabel } from '../../../core/utils/event-format';
import { personPath } from '../../../core/utils/person-links';
import { PersonAvatar } from '../../../shared/person-avatar/person-avatar';

/**
 * Who brought the night here (D17), in the community's violet: «Segnalata da @user» under its
 * organizer, «Creata da @user» in its place when there's none. Opens their profile (/@user, or
 * /persona/:id until they pick a username), where «Segui» is; a private one shows without a link.
 * No «Segui» here: the page is cached the same for everyone.
 */
@Component({
  selector: 'app-submitter-chip',
  imports: [NgTemplateOutlet, RouterLink, PersonAvatar],
  host: { class: 'block' },
  templateUrl: './submitter-chip.html',
})
export class SubmitterChip {
  readonly submitter = input.required<EventSubmitterDto>();
  /** The night has an organizer: it «segnalò» it; without one, it «creò» it. */
  readonly withOrganizer = input(true);

  protected readonly verb = computed(() => (this.withOrganizer() ? 'Segnalata da' : 'Creata da'));
  protected readonly label = computed(() => submitterLabel(this.submitter()));
  protected readonly link = computed(() => {
    const submitter = this.submitter();
    if (!submitter.profilePublic) return null;
    return submitter.username ? `/@${submitter.username}` : personPath(submitter.userId);
  });
}
