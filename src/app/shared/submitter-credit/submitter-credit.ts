import { Component, computed, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { EventSubmitterDto } from '../../core/models/event.model';
import { submitterLabel } from '../../core/utils/event-format';
import { profilePath } from '../../core/utils/person-links';
import { PersonAvatar } from '../person-avatar/person-avatar';

/**
 * The community's thanks to who brought the night here (D17), their name in its violet: «Grazie a @user
 * per la segnalazione», under its page's title and on its card once open (Serate, the map). Never on a
 * closed card, where it cut the time and the town short, nor in «Chi organizza»: they don't run the night.
 * Opens their profile (/@user, or /persona/:id until they pick a username), where «Segui» is; a private one
 * shows without a link. No «Segui» here: the page is cached the same for everyone.
 */
@Component({
  selector: 'app-submitter-credit',
  imports: [NgTemplateOutlet, RouterLink, PersonAvatar],
  host: { class: 'flex min-w-0' },
  templateUrl: './submitter-credit.html',
})
export class SubmitterCredit {
  readonly submitter = input.required<EventSubmitterDto>();

  protected readonly label = computed(() => submitterLabel(this.submitter()));
  protected readonly link = computed(() => {
    const { userId, username, profilePublic } = this.submitter();
    return profilePublic ? profilePath(userId, username) : null;
  });
}
