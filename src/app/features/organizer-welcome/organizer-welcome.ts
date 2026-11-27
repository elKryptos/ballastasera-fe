import { Component, DestroyRef, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CanActivateFn, Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCheck } from '@ng-icons/lucide';
import { catchError, forkJoin, map, of } from 'rxjs';
import { FEATURE_FLAGS } from '../../core/config/feature-flags';
import { OrganizerRequestDto } from '../../core/models/organizer-request.model';
import { FeatureFlagService } from '../../core/services/feature-flag.service';
import { OrganizerRequestsService } from '../../core/services/organizer-requests.service';
import { OrganizersService } from '../../core/services/organizers.service';
import { SidebarPushDirective } from '../../shared/directives/sidebar-push.directive';
import { OrganizerAvatar } from '../../shared/organizer-avatar/organizer-avatar';
import { HOME_URL } from '../../core/routing/home-url';

function owesWelcome(request: OrganizerRequestDto | null): boolean {
  return request?.status === 'APPROVED' && !request.acknowledgedAt;
}

/** The page is for the moment of being approved: it's seen once. */
export const organizerWelcomeGuard: CanActivateFn = () => {
  const router = inject(Router);
  return inject(OrganizerRequestsService).ensureLoaded().pipe(
    catchError(() => of(null)),
    map((request) => owesWelcome(request) || router.createUrlTree([HOME_URL])),
  );
};

/** One of the first steps. What's "soon" has no page yet. */
interface FirstStep {
  title: string;
  text?: string;
  done?: boolean;
  /** Where it's done, once that page exists. */
  link?: string;
}

/**
 * "Sei un organizzatore!", shown once on being approved: watchOrganizerRequest
 * brings the user here. Leaving by any way counts as having seen it.
 */
@Component({
  selector: 'app-organizer-welcome',
  imports: [RouterLink, NgIcon, SidebarPushDirective, OrganizerAvatar],
  providers: [provideIcons({ lucideCheck })],
  host: { class: 'block min-h-dvh bg-ground text-(--ev-text)' },
  templateUrl: './organizer-welcome.html',
})
export class OrganizerWelcome {
  private readonly requests = inject(OrganizerRequestsService);
  private readonly organizers = inject(OrganizersService);

  protected readonly request = this.requests.myRequest;

  /** "Nuova serata" (eventManagementPage): the second step's link and the main button. Off, the step
   * reads "Presto" and the button goes to the Serate tab. */
  protected readonly homeUrl = HOME_URL;
  protected readonly publishLink = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.eventManagementPage)
    ? '/serate-pubblicate/nuova'
    : undefined;

  /** Its logo and its venue. The page reads fine without them if they don't load. */
  private readonly page = toSignal(this.loadPage(), { initialValue: null });

  protected readonly name = computed(() => this.request()?.organizerName ?? '');
  protected readonly logoUrl = computed(() => this.page()?.detail?.logoUrl ?? this.request()?.logoUrl ?? null);
  private readonly venue = computed(() => this.page()?.venues[0] ?? null);

  protected readonly lead = computed(() => {
    const venue = this.venue();
    const yours = venue ? `${this.name()} è tua ed è collegata al locale di ${venue.address}.` : `${this.name()} è tua.`;
    const where = venue ? `sulla mappa e nella lista di ${venue.cityName}` : 'sulla mappa e nella lista';
    return `${yours} Le serate che pubblichi compaiono ${where}.`;
  });

  protected readonly steps = computed<FirstStep[]>(() => {
    const page = this.page();
    const venue = this.venue();
    return [
      { title: venue ? 'Profilo e locale collegati' : 'Profilo pronto', done: true },
      {
        title: 'Pubblica la prima serata',
        text: venue ? 'Data, stili e flyer: il luogo è già il tuo locale' : 'Data, luogo, stili e flyer',
        link: this.publishLink,
      },
      // "Presto": for now only the admin creates a series (the editor's schedule offers it to them only).
      { title: 'Crea una serata ricorrente', text: 'Per corsi e social di ogni settimana' },
      // Only once it's known there's no logo: it doesn't flash at someone who has one.
      ...(page && !this.logoUrl()
        ? [{ title: 'Completa il profilo', text: 'Manca ancora il logo', link: '/profilo-organizzatore' }]
        : []),
    ];
  });

  constructor() {
    const request = this.request();
    inject(DestroyRef).onDestroy(() => {
      // Not worth bothering anyone over: at worst it's shown once more.
      if (request) this.requests.acknowledge(request.id).pipe(catchError(() => of(null))).subscribe();
    });
  }

  /** The page is the one the menu already keeps (OrganizersService.myOrganizer): asked for only if it
   * isn't yet, and at most once with the menu's. Its venues are asked for here. */
  private loadPage() {
    const organizerId = this.requests.myRequest()?.organizerId;
    if (!organizerId) return of(null);
    return forkJoin({ detail: this.organizers.ensureMine(), venues: this.organizers.getVenues(organizerId) }).pipe(
      catchError(() => of(null)),
    );
  }
}
