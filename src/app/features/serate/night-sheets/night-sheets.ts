import { Component, computed, inject, input } from '@angular/core';
import { nightPlace } from '../../../core/utils/event-format';
import { AttendeesSheet } from '../../../shared/attendees-sheet/attendees-sheet';
import { AuthModal } from '../../../shared/auth-modal/auth-modal';
import { NightShare } from '../../../shared/night-share/night-share';
import { InviteSheet } from '../../event-details/invite-sheet/invite-sheet';
import { NightActions } from '../night-actions/night-actions';
import { NightRows } from '../night-rows';

/** The sheets a page of Serate rows opens (its NightRows), one of each for the whole page, made the first
 * time they're wanted: the sign-in, a row's quick actions, «Chi ci va», «Invita», «Condividi». */
@Component({
  selector: 'app-night-sheets',
  imports: [AttendeesSheet, AuthModal, InviteSheet, NightActions, NightShare],
  template: `
    <app-auth-modal [open]="rows.signIn.open()" (openChange)="rows.signIn.openChanged($event)" [text]="rows.signIn.text()"
      [returnUrl]="returnUrl()" />

    <app-night-actions [(open)]="rows.actions.open" [event]="rows.actions.night()" [going]="actionsGoing()"
      (inviteRequested)="rows.invite.show(rows.actions.night()!)" (peopleRequested)="rows.people.show(rows.actions.night()!)"
      (shareRequested)="rows.share.show(rows.actions.night()!)" />

    <!-- «Chi ci va», the same sheet as a night's page: its people load only once it opens. Signed out, a
        tap on someone opens the login. -->
    @if (rows.showsPeople) {
    @if (rows.people.night(); as night) {
    <app-attendees-sheet [(open)]="rows.people.open" [eventId]="night.id" [goingCount]="night.goingCount"
      [night]="{ title: night.title, place: placeOf(night) }" (signInRequested)="rows.signIn.ask()" />
    }
    }

    @if (rows.invite.night(); as night) {
    <app-invite-sheet [(open)]="rows.invite.open" [eventId]="night.id" [eventTitle]="night.title" />
    }

    @if (rows.share.night(); as night) {
    <app-night-share [(open)]="rows.share.open" [night]="night" [going]="rows.isGoing(night)" />
    }
  `,
})
export class NightSheets {
  protected readonly rows = inject(NightRows);

  /** The page to come back to after the sign-in. */
  readonly returnUrl = input.required<string>();

  protected readonly actionsGoing = computed(() => {
    const night = this.rows.actions.night();
    return !!night && this.rows.isGoing(night);
  });
  protected readonly placeOf = nightPlace;
}
