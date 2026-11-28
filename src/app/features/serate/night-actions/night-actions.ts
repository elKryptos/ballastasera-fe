import { Component, computed, inject, input, model, output } from '@angular/core';
import { Router } from '@angular/router';
import { FEATURE_FLAGS } from '../../../core/config/feature-flags';
import { EventCardDto } from '../../../core/models/event.model';
import { FeatureFlagService } from '../../../core/services/feature-flag.service';
import { MapViewStateService } from '../../../core/services/map-view-state.service';
import { facesSeenBy, injectOwnFace } from '../../../core/utils/going-faces';
import { injectPageShare } from '../../../core/utils/page-share';
import { GoingFaces } from '../../../shared/going-faces/going-faces';
import { NavIcon } from '../../../shared/nav-icon/nav-icon';
import { Sheet } from '../../../shared/sheet/sheet';

/**
 * A night's quick actions, held down on its row of the Serate tab (any night, gone to or not):
 * Chi ci va (once anyone goes), Condividi, Invita a ballare (social, and only to a night one goes to:
 * the backend asks for that), Vedi sulla mappa, Apri la serata.
 */
@Component({
  selector: 'app-night-actions',
  imports: [GoingFaces, NavIcon, Sheet],
  template: `
    @if (event(); as night) {
    <app-sheet [(open)]="open" [title]="night.title" [subtitle]="night.venueName">
      <div class="flex flex-col gap-1">
        <!-- First, once anyone goes (canvas, «Serate · chi ci va, dalla lista»): the same sheet as a
            night's page, the row's faces lead there too. -->
        @if (showsPeople && night.goingCount > 0) {
        <button type="button" class="action" (click)="people()">
          <span class="action-icon text-(--ev-place)" aria-hidden="true">
            <app-nav-icon name="amici" class="size-5" />
          </span>
          <span class="action-text flex-1">
            <span class="action-title">Chi ci va</span>
            <span class="action-sub">{{ night.goingCount }} {{ night.goingCount === 1 ? 'persona' : 'persone' }}</span>
          </span>
          @if (faces().length) {
          <app-going-faces beside ring="var(--ev-raised)" [avatars]="faces()" [count]="night.goingCount" />
          }
        </button>
        }
        <button type="button" class="action" (click)="share(night)">
          <span class="action-icon text-(--ev-text)" aria-hidden="true">
            <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2.2"
              stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
            </svg>
          </span>
          <span class="action-text">
            <span class="action-title">{{ pageShare.copied() ? 'Link copiato' : 'Condividi' }}</span>
            <span class="action-sub">WhatsApp, Instagram, o copia il link</span>
          </span>
        </button>
        @if (socialEnabled) {
        <button type="button" class="action" [disabled]="!going()" (click)="invite()">
          <span class="action-icon text-rose" aria-hidden="true">
            <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2.2"
              stroke-linecap="round" stroke-linejoin="round">
              <path d="M4 12h12M12 6l6 6-6 6" />
            </svg>
          </span>
          <span class="action-text">
            <span class="action-title">Invita a ballare</span>
            <span class="action-sub">{{ going() ? 'Manda un invito ai tuoi amici' : 'Prima di\\' «Ci vado» (scorri a destra)' }}</span>
          </span>
        </button>
        }
        <button type="button" class="action" (click)="showOnMap(night)">
          <span class="action-icon text-(--ev-place)" aria-hidden="true">
            <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2.2"
              stroke-linejoin="round">
              <path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z" />
              <path d="M9 4v14M15 6v14" />
            </svg>
          </span>
          <span class="action-text">
            <span class="action-title">Vedi sulla mappa</span>
            <span class="action-sub">Dov’è e cosa c’è intorno</span>
          </span>
        </button>
        <button type="button" class="action" (click)="openNight(night)">
          <span class="action-icon text-(--ev-soft)" aria-hidden="true">
            <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2.2"
              stroke-linecap="round" stroke-linejoin="round">
              <path d="M9 6l6 6-6 6" />
            </svg>
          </span>
          <span class="action-text">
            <span class="action-title">Apri la serata</span>
            <span class="action-sub">Flyer, orari, chi ci va</span>
          </span>
        </button>
      </div>
    </app-sheet>
    }
  `,
  styles: `
    .action {
      display: flex;
      align-items: center;
      gap: 0.875rem;
      min-height: 3.5rem;
      padding: 0.375rem 0.5rem;
      border-radius: 1rem;
      text-align: left;
      cursor: pointer;
    }
    .action:disabled {
      cursor: default;
      opacity: 0.6;
    }
    .action-icon {
      display: flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      width: 2.5rem;
      height: 2.5rem;
      border-radius: 0.875rem;
      background: var(--ev-raised);
    }
    .action-text {
      display: flex;
      min-width: 0;
      flex-direction: column;
    }
    .action-title {
      font-size: 0.9375rem;
      font-weight: 800;
    }
    .action-sub {
      font-size: 0.8125rem;
      color: var(--ev-soft);
    }
  `,
})
export class NightActions {
  private readonly router = inject(Router);
  private readonly mapViewState = inject(MapViewStateService);

  readonly open = model(false);
  readonly event = input<EventCardDto | null>(null);
  readonly going = input(false);
  /** "Invita a ballare": the page closes this and opens the night's invite sheet. */
  readonly inviteRequested = output<void>();
  /** «Chi ci va»: the page closes this and opens the night's people. */
  readonly peopleRequested = output<void>();

  protected readonly socialEnabled = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.social);
  /** «Chi ci va» is the dancer profiles' (dancerProfile), as on a night's page. */
  protected readonly showsPeople = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.dancerProfile);
  protected readonly pageShare = injectPageShare();
  private readonly ownFace = injectOwnFace();
  /** Who's going, the visitor first once they are (facesSeenBy), as on the row. */
  protected readonly faces = computed(() => facesSeenBy(this.event()?.goingAvatars, this.ownFace(), this.going()));

  protected share(night: EventCardDto): void {
    void this.pageShare.share(night.title, `/evento/${night.id}`);
  }

  protected people(): void {
    this.open.set(false);
    this.peopleRequested.emit();
  }

  protected invite(): void {
    this.open.set(false);
    this.inviteRequested.emit();
  }

  protected showOnMap(night: EventCardDto): void {
    this.mapViewState.showEvent(night);
    this.open.set(false);
    void this.router.navigate(['/mappa']);
  }

  protected openNight(night: EventCardDto): void {
    this.open.set(false);
    void this.router.navigate(['/evento', night.id]);
  }
}
