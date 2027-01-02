import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EMPTY, catchError, exhaustMap, finalize, of, switchMap, take, timer } from 'rxjs';
import { isVenueBound } from '../../../core/config/organizer-types';
import { CityDto } from '../../../core/models/city.model';
import { EventDetailDto } from '../../../core/models/event.model';
import { CitiesService } from '../../../core/services/cities.service';
import { EventManagementService } from '../../../core/services/event-management.service';
import { EventsService } from '../../../core/services/events.service';
import { formatClock, isOverAt } from '../../../core/utils/event-format';
import { eventDayLabel } from '../../../core/utils/event-schedule';
import { FilePreview } from '../../../core/utils/file-preview';
import { PendingAction } from '../../../core/utils/pending-action';
import { SidebarPushDirective } from '../../../shared/directives/sidebar-push.directive';
import { EVENT_MANAGEMENT_CONTEXT } from '../event-management.context';
import { eventErrorMessage } from '../event-management-errors';
import { EventStatusBadge } from '../event-status-badge/event-status-badge';
import { editableBySubmitter, lockedForSubmitter } from '../submitter-lock';
import { ConfirmSheet } from '../../../shared/confirm-sheet/confirm-sheet';
import { EventDangerZone } from './event-danger-zone/event-danger-zone';
import { EventReview } from './event-review/event-review';
import { EventDetailsSummary } from './event-details-summary/event-details-summary';
import { FlyerCover } from './flyer-cover/flyer-cover';

/** How often a flyer being converted is asked about, and for how long (20 × 3 s = one minute). */
const FLYER_POLL_MS = 3000;
const FLYER_POLL_TRIES = 20;
const FLYER_UPLOAD_FAILED = 'Il flyer non è stato caricato. Prova con un JPG o un PNG più leggero.';

/**
 * A night's page in its management, as on the canvas (SerataModifica): its flyer, which changes or
 * comes off at once, its status, how many are going and like it, its details with a "Modifica"
 * each, and cancelling or deleting it.
 */
@Component({
  selector: 'app-managed-event',
  imports: [
    RouterLink,
    SidebarPushDirective,
    FlyerCover,
    EventStatusBadge,
    EventDetailsSummary,
    EventDangerZone,
    EventReview,
    ConfirmSheet,
  ],
  host: { class: 'block min-h-dvh bg-ground text-(--ev-text)' },
  templateUrl: './managed-event.html',
})
export class ManagedEvent {
  protected readonly context = inject(EVENT_MANAGEMENT_CONTEXT);
  private readonly service = inject(EventManagementService);
  private readonly events = inject(EventsService);
  private readonly router = inject(Router);

  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id')!;
  protected readonly editUrl = `${this.context.basePath}/${this.id}/modifica`;
  protected readonly event = signal<EventDetailDto | null>(null);
  protected readonly loaded = signal(false);
  protected readonly loadFailed = signal(false);
  /** When the page was opened: tells a night that's over. */
  private readonly now = Date.now();
  protected readonly ended = computed(() => {
    const event = this.event();
    return event !== null && isOverAt(event, this.now);
  });
  protected readonly when = computed(() => {
    const event = this.event();
    return event ? `${eventDayLabel(event.startAt)} · ${formatClock(event.startAt)}` : '';
  });

  /** A night the user proposed and its organizer's owner has published (D6): theirs to manage now,
   * shown here without any action. */
  protected readonly readOnly = computed(() => {
    const event = this.event();
    return (
      this.context.scope === 'submitter' && event !== null && lockedForSubmitter(event.status, !!event.organizer?.claimed)
    );
  });
  /** «Modifica»: always for the admin and the organizer; for whoever proposed it, not once cancelled either. */
  protected readonly canEdit = computed(() => {
    const event = this.event();
    return (
      this.context.scope !== 'submitter' ||
      (event !== null && editableBySubmitter(event.status, !!event.organizer?.claimed))
    );
  });
  /** A proposed night the admin or its organizer is to publish (or delete): «Da rivedere». */
  protected readonly toReview = computed(
    () => this.context.scope !== 'submitter' && this.event()?.status === 'PENDING' && !this.ended(),
  );
  /** The cities in arrivo, for whoever proposed the night. Failing to load, the page just says «In revisione». */
  private readonly upcomingCities = toSignal(
    this.context.scope === 'submitter' ? inject(CitiesService).getUpcomingOrNone() : of<CityDto[]>([]),
    { initialValue: [] },
  );
  /** The city a proposed night waits for (D21), being in arrivo: approval alone won't put it out. By name,
   * the night doesn't carry its city's id. */
  protected readonly waitingCity = computed(() => {
    const event = this.event();
    if (event?.status !== 'PENDING' || this.ended()) return null;
    return this.upcomingCities().find((city) => city.name === event.cityName)?.name ?? null;
  });
  /** Its public page answers only once it's out, cancelled ones included (D8): a waiting night isn't there. */
  protected readonly isPublic = computed(() => {
    const status = this.event()?.status;
    return status === 'PUBLISHED' || status === 'CANCELLED';
  });

  /** D12, for a CLUB or a VENUE managing its own night: the form only offers its venues. */
  protected readonly placeNote = computed(() => {
    const organizer = this.event()?.organizer;
    return this.context.scope === 'organizer' && organizer && isVenueBound(organizer.type)
      ? 'Sei un club o un locale: puoi scegliere solo i tuoi locali'
      : null;
  });

  protected readonly flyerUpload = new PendingAction();
  /** The new flyer, shown while the backend converts it. */
  private readonly flyerPreview = new FilePreview();
  protected readonly flyerShown = computed(() => this.flyerPreview.url() ?? this.event()?.flyerUrl ?? null);
  protected readonly flyerProcessing = computed(() => this.event()?.flyerStatus === 'PROCESSING');
  protected readonly flyerConversionFailed = computed(() => this.event()?.flyerStatus === 'FAILED');
  /** What the form says about the flyer when it leads here after saving (EventEditor.save). */
  private readonly savedState = this.router.currentNavigation()?.extras.state;
  /** The form saved the night but its flyer didn't go up: said here, where it can be picked again. */
  protected readonly flyerSkipped = signal(!!this.savedState?.['flyerFailed']);

  /** Taking the flyer off: asked first in a bottom sheet, then done at once. */
  protected readonly flyerRemoval = new PendingAction();
  protected readonly askingFlyerRemoval = signal(false);
  /** Said under the flyer once it came off, until another goes up. */
  protected readonly flyerRemoved = signal(false);
  /** The form saved the night but couldn't take its flyer off: said here, where the bin is. */
  protected readonly flyerRemoveFailed = signal(!!this.savedState?.['flyerRemoveFailed']);
  /** Only a flyer that's there and done: while it's PROCESSING, the conversion would put it back.
   * During an upload the bin stays, disabled like the camera. */
  protected readonly canRemoveFlyer = computed(() => {
    const event = this.event();
    return !!event?.flyerUrl && event.flyerStatus !== 'PROCESSING';
  });

  constructor() {
    // Another page's night, for the organizer, is null like a missing one: "Questa serata non esiste più".
    this.service
      .getManaged(this.context.scope, this.id)
      .pipe(finalize(() => this.loaded.set(true)))
      .subscribe({
        next: (event) => this.event.set(event),
        error: () => this.loadFailed.set(true),
      });

    // While the backend converts the flyer, ask again now and then: the page shows it once it's
    // ready, or says it failed. The whole night is taken, so what's on screen is always one version,
    // the one «Pubblica» sends back; an older read is dropped, or it would undo a cancel made
    // meanwhile. flyerProcessing is a computed: it only emits when it changes.
    toObservable(this.flyerProcessing)
      .pipe(
        switchMap((processing) =>
          processing
            ? timer(FLYER_POLL_MS, FLYER_POLL_MS).pipe(
                take(FLYER_POLL_TRIES),
                // With the token, as getManaged: a PENDING night is a 404 without it (D8).
                exhaustMap(() =>
                  this.events.getEventDetail(this.id, { withSession: true }).pipe(catchError(() => EMPTY)),
                ),
              )
            : EMPTY,
        ),
        takeUntilDestroyed(),
      )
      .subscribe((fresh) => {
        const shown = this.event();
        if (!shown || Date.parse(fresh.updatedAt) < Date.parse(shown.updatedAt)) return;
        if (fresh.flyerStatus === 'FAILED') this.flyerPreview.clear();
        this.event.set(fresh);
      });
  }

  protected changeFlyer(file: File): void {
    this.flyerSkipped.set(false);
    this.flyerRemoved.set(false);
    this.flyerRemoveFailed.set(false);
    this.flyerUpload.run(this.service.uploadFlyer(this.context.scope, this.id, file), {
      next: (event) => {
        this.flyerPreview.show(file);
        this.event.set(event);
      },
      errorMessage: () => FLYER_UPLOAD_FAILED,
    });
  }

  protected askToRemoveFlyer(): void {
    this.flyerRemoval.error.set(null);
    this.askingFlyerRemoval.set(true);
  }

  /** Confirmed in the sheet: the flyer comes off (admin or organizer endpoint, by scope) and the
   * cover falls back to the title on the gradient, as the public page falls back to the logo. */
  protected removeFlyer(): void {
    this.flyerRemoval.run(this.service.deleteFlyer(this.context.scope, this.id), {
      next: (event) => {
        this.flyerPreview.clear();
        this.flyerSkipped.set(false);
        this.flyerRemoveFailed.set(false);
        this.event.set(event);
        this.askingFlyerRemoval.set(false);
        this.flyerRemoved.set(true);
      },
      errorMessage: eventErrorMessage,
    });
  }

  /** Cancelled, published, or changed by its author meanwhile: the night as it is now. */
  protected onNightChanged(event: EventDetailDto): void {
    this.event.set(event);
  }

  protected onDeleted(): void {
    this.router.navigateByUrl(this.context.basePath);
  }
}
