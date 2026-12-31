import { Component, DestroyRef, PLATFORM_ID, computed, effect, inject, signal, untracked } from '@angular/core';
import { DOCUMENT, NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowLeft,
  lucideCheck,
  lucideCircleCheck,
  lucideClock,
  lucideCopy,
  lucideHeart,
  lucideMaximize2,
  lucideShare2,
  lucideTag,
  lucideUsers,
  lucideX,
} from '@ng-icons/lucide';
import { FEATURE_FLAGS } from '../../core/config/feature-flags';
import { DIRECTIONS_PATH } from '../../core/config/icons';
import { EVENT_TYPE_LABELS, VENUE_TYPE_LABELS } from '../../core/config/map-pins';
import { FeatureFlagService } from '../../core/services/feature-flag.service';
import { injectGoBack } from '../../core/routing/go-back';
import { MapViewStateService } from '../../core/services/map-view-state.service';
import { AuthModal } from '../../shared/auth-modal/auth-modal';
import { ClaimPagePrompt } from '../../shared/claim-page-prompt/claim-page-prompt';
import { SidebarPushDirective } from '../../shared/directives/sidebar-push.directive';
import { LinkedText } from '../../shared/linked-text/linked-text';
import { EventPrice } from '../../shared/event-price/event-price';
import { MapPreview } from '../../shared/map-preview/map-preview';
import { NightShare } from '../../shared/night-share/night-share';
import { SharedNight } from '../../shared/night-share/night-story';
import { EventPinIcon, VenuePinIcon } from '../../shared/event-filters/pin-icons';
import { SubmitterCredit } from '../../shared/submitter-credit/submitter-credit';
import { AttendeesSheet, reopenAttendees } from '../../shared/attendees-sheet/attendees-sheet';
import { NightSocial } from './night-social/night-social';
import { injectSwipeTip } from '../../core/utils/swipe-hints';
import { EventsService } from '../../core/services/events.service';
import { EventEngagementService } from '../../core/services/event-engagement.service';
import { AuthService } from '../../core/services/auth.service';
import { ORIGIN, PageSeo, SeoService, ShareImage, clip } from '../../core/services/seo.service';
import { EventAttendeeDto, EventDetailDto } from '../../core/models/event.model';
import { OrganizerDetailDto } from '../../core/models/organizer.model';
import { eventIcs } from '../../core/utils/calendar';
import { eventStructuredData } from '../../core/utils/event-structured-data';
import { injectPageShare } from '../../core/utils/page-share';
import { firstNameOf, initialOf } from '../../core/utils/initials';
import { personTone } from '../../core/utils/person-tone';
import { lockBodyScrollWhile } from '../../core/utils/scroll-lock';
import { capitalize, nightDateLabel, nightLongDate } from '../../core/utils/event-filters';
import {
  addressLine,
  addressPrimary,
  addressSecondary,
  addressTown,
  eventBadge,
  eventEndsAt,
  formatClock,
  formatPrice,
  googleMapsUrl,
  instagramUrl,
  priceColor,
  styleFamilies,
  withoutCountry,
} from '../../core/utils/event-format';
import {
  CONTACT_ICONS,
  ContactLink,
  contactLink,
  sameContact,
  venueContacts,
  withWhatsappText,
} from '../../core/utils/contact-links';

/** Zoom level of the mini-map in the "Dove" section (Leaflet levels, like
 * /mappa's): street level, enough to read the surrounding streets without
 * being a full interactive map. */
const MINI_MAP_ZOOM = 16;

/** Past this — or with more lines of its own than the three it folds to —
 * the venue's description in its card starts folded, with "Leggi tutto". */
const LONG_VENUE_ABOUT_CHARS = 140;

/** Faces shown in "Chi ci va" before the "+N". Without a photo, each in its person's colour
 * (personTone): the same as in the whole list and in their profile. */
const CROWD_FACES = 3;

/** An event's page, from the "Scheda evento" artboard of the Claude Design
 * canvas: the flyer, where it's held, when and how much, who's going, the
 * description, who organizes it and the way there, with Parteciperò and Mi
 * piace always in reach. */
@Component({
  selector: 'app-event-details',
  templateUrl: './event-details.html',
  imports: [
    AuthModal,
    SidebarPushDirective,
    NgIcon,
    NgTemplateOutlet,
    MapPreview,
    NightShare,
    EventPinIcon,
    VenuePinIcon,
    LinkedText,
    EventPrice,
    AttendeesSheet,
    NightSocial,
    ClaimPagePrompt,
    SubmitterCredit,
  ],
  host: {
    class: 'block min-h-dvh bg-ground text-(--ev-text)',
    // On the document, not the lightbox <div>: that div never holds focus, so a
    // keydown listener on it would never fire.
    '(document:keydown.escape)': 'closeFlyer()',
  },
  providers: [
    provideIcons({
      ...CONTACT_ICONS,
      lucideArrowLeft,
      lucideCheck,
      lucideCircleCheck,
      lucideClock,
      lucideCopy,
      lucideHeart,
      lucideMaximize2,
      lucideShare2,
      lucideTag,
      lucideUsers,
      lucideX,
    }),
  ],
})
export class EventDetails {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly document = inject(DOCUMENT);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly mapViewState = inject(MapViewStateService);
  private readonly eventsService = inject(EventsService);
  private readonly authService = inject(AuthService);
  private readonly seo = inject(SeoService);

  protected readonly event = signal<EventDetailDto | null>(null);
  /** Cancelled: the lists and the map leave it out, but a saved or shared link still opens it,
   * so the page says so and has nothing to sign up for. */
  protected readonly cancelled = computed(() => this.event()?.status === 'CANCELLED');
  protected readonly loading = signal(true);
  /** Who's going, by name — see loadAttendees(). Empty until it answers,
   * or if it can't: "Chi ci va" then goes by goingCount alone. */
  private readonly attendees = signal<EventAttendeeDto[]>([]);

  /** Opens the shared login dialog when a signed-out visitor taps
   * Parteciperò/Mi piace: both require a session server-side (same pattern
   * as map.ts). */
  protected readonly authOpen = signal(false);
  /** The login's text when it isn't about a like or Parteciperò; null: its usual one. */
  protected readonly authText = signal<string | null>(null);

  /** "Chi ci va" as a whole list, and from it each person's profile (AttendeesSheet). */
  protected readonly dancerProfileEnabled = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.dancerProfile);
  /** Friends going, "Cerco partner" and "Invita a ballare" (NightSocial). */
  protected readonly socialEnabled = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.social);
  protected readonly attendeesOpen = signal(false);
  private readonly engagement = inject(EventEngagementService);
  protected readonly going = computed(() => {
    const id = this.eventId();
    return id !== null && !this.cancelled() && this.engagement.isGoing(id);
  });
  protected readonly liked = computed(() => {
    const id = this.eventId();
    return id !== null && !this.cancelled() && this.engagement.isLiked(id);
  });
  /** After a Ci vado here: once, that the Serate tab's rows do it with a slide. */
  private readonly swipeTip = injectSwipeTip();

  /** lucideHeart's <svg> hardcodes fill="none" and ng-icon has no input for
   * it, so a liked heart is filled through an arbitrary variant on the inner
   * svg. Its colour follows the button's. */
  protected readonly heartIconClass = computed(() => (this.liked() ? '[&_svg]:fill-current' : ''));
  protected readonly directions = DIRECTIONS_PATH;
  /** «Condividi»: the night's card for the stories and its link (NightShare); null until it's first wanted. */
  protected readonly sharedNight = signal<SharedNight | null>(null);
  protected readonly shareOpen = signal(false);
  /** A cancelled night's link (the native sheet, or copying it) and "Copia indirizzo";
   * copied() names the button that should say "Copiato" for a moment. */
  private readonly pageShare = injectPageShare<'address'>();
  protected readonly copied = this.pageShare.copied;

  /** Fullscreen flyer lightbox: tap the hero to open, tap the image again to
   * toggle between fit-to-screen and full-size (pannable via scroll). */
  protected readonly flyerOpen = signal(false);
  protected readonly flyerZoomed = signal(false);

  /** Where the "Dove" mini-map is centred (MapPreview, with this event's pin
   * drawn over it); null when the event has no coordinates (the section then
   * shows text only). Compared by value, so a count change on the event
   * doesn't hand the map a "new" centre. */
  protected readonly mapCenter = computed(
    () => {
      const event = this.event();
      return event?.latitude != null && event.longitude != null ? ([event.latitude, event.longitude] as [number, number]) : null;
    },
    { equal: (a, b) => a?.[0] === b?.[0] && a?.[1] === b?.[1] },
  );
  protected readonly miniMapZoom = MINI_MAP_ZOOM;

  /** "Dove" in words — the event's own address: the street and, on a line of
   * its own, "CAP town" (see addressSecondary) — and the way there. */
  protected readonly place = computed(() => {
    const event = this.event();
    if (!event) return null;
    return {
      street: addressPrimary(event.address),
      locality: addressSecondary(event.address),
      directionsUrl: googleMapsUrl(event.address),
    };
  });

  /** Where the night is, over its title: the town in its address ("Pioltello"), not cityName — the
   * city the app files it under, Milano for every town around it. */
  protected readonly town = computed(() => {
    const event = this.event();
    return event ? (addressTown(event.address) ?? event.cityName) : '';
  });

  /** The venue's own address, in one line for its card. Everything on that
   * card is the venue's: the event's address, which may differ, is "Dove"'s. */
  protected readonly venueAddress = computed(() => {
    const venue = this.event()?.venue;
    return venue ? addressLine(venue.address) : '';
  });

  protected readonly venueTypeLabels = VENUE_TYPE_LABELS;
  protected readonly venueAboutExpanded = signal(false);
  protected readonly longVenueAbout = computed(() => {
    const about = this.event()?.venue?.description ?? '';
    return about.length > LONG_VENUE_ABOUT_CHARS || about.split('\n').length > 3;
  });

  // Ticks once a minute (browser only) so the badge and the date move on by
  // themselves ("Inizia tra 5 min" → "Live · dalle 22:30") while the page
  // stays open. Purely local: startAt/endAt are already loaded.
  protected readonly now = signal(Date.now());

  /** On the flyer (or, without one, next to the eyebrow): "Live · dalle
   * 22:30" or "Inizia tra 12 min", "Annullata" whenever it's cancelled;
   * nothing otherwise. tone is its colors. */
  protected readonly status = computed(() => {
    const event = this.event();
    if (!event) return null;
    if (this.cancelled()) return { live: false, text: 'Annullata', tone: 'bg-(--ev-error) text-ground' };
    const badge = eventBadge(event, this.now());
    return badge && { ...badge, tone: badge.live ? 'bg-live text-white' : 'bg-(--ev-price) text-(--ev-on-price)' };
  });

  /** When the night is over, an end made up for one that says none (eventEndsAt): for the invites only. */
  protected readonly endsAt = computed(() => {
    const event = this.event();
    return event ? eventEndsAt(event) : '';
  });

  /** "Stasera, gio 1 ott", "Domani, …" or "Sabato 3 ottobre". */
  protected readonly dateLabel = computed(() => {
    const event = this.event();
    return event ? nightDateLabel(event, this.now()) : '';
  });

  /** The event's own links (set when it was created, from its venue or its
   * organizer), and the organizer's Instagram and website — less whatever
   * the venue's card already links to: an event's links are often its
   * venue's, copied over when it was created, and each is shown once. */
  protected readonly contacts = computed(() => {
    const event = this.event();
    if (!event) return [];
    const contacts: ContactLink[] = [];
    if (event.instagramUrl) contacts.push(contactLink('instagram', instagramUrl(event.instagramUrl)));
    if (event.organizer?.instagram) contacts.push(contactLink('instagram', instagramUrl(event.organizer.instagram)));
    if (event.whatsappUrl) contacts.push(contactLink('whatsapp', event.whatsappUrl));
    if (event.organizer?.website) contacts.push(contactLink('website', event.organizer.website));
    const atVenue = this.venueOwnLinks();
    const own = contacts.filter(
      (contact, i) => ![...atVenue, ...contacts.slice(0, i)].some((link) => sameContact(link, contact)),
    );
    return withWhatsappText(own, this.whatsappText());
  });

  /** The venue's own contacts, every one it has, as they are. */
  private readonly venueOwnLinks = computed(() => {
    const venue = this.event()?.venue;
    return venue ? venueContacts(venue) : [];
  });

  /** The same, for the venue's card. */
  protected readonly venueLinks = computed(() => withWhatsappText(this.venueOwnLinks(), this.whatsappText()));

  /** What a tap on WhatsApp starts the chat with, on the venue's card and
   * the organizer's alike: where the visitor comes from, which night they
   * mean — by name, date and link, since whoever answers may run several —
   * and what they're after. In Italian, like the people it's sent to. */
  private readonly whatsappText = computed(() => {
    const event = this.event();
    if (!event) return '';
    const page = `${this.document.location.origin}/evento/${event.id}`;
    return (
      `Ciao! Ti scrivo da ballastasera.it: vorrei qualche informazione su "${event.title}" ` +
      `di ${nightLongDate(event)} e su come funziona la prenotazione.\n${page}`
    );
  });

  /** "Chi ci va": a few faces of the people going and a "+N" for the rest,
   * then who they are in words ("Sara e Luca e altri 10"). goingCount is the
   * total — it already counts a tap on Parteciperò — while the names, first
   * names only, come from the attendees, when there are any. Null while
   * nobody's going: the section isn't shown, rather than saying so on every
   * new night. Null on a cancelled night too: nobody's going to it any more. */
  protected readonly crowd = computed(() => {
    const event = this.event();
    if (!event || this.cancelled()) return null;
    const people = this.attendees();
    const total = Math.max(event.goingCount, people.length);
    if (total === 0) return null;
    const faces = people.slice(0, CROWD_FACES).map((person) => ({
      ...person,
      initial: initialOf(person.displayName),
      tone: personTone(person.userId),
    }));
    const names = people.slice(0, 2).map((person) => firstNameOf(person.displayName));
    return {
      total,
      faces,
      more: total - faces.length,
      names: names.join(' e '),
      others: total - names.length,
    };
  });

  protected readonly priceColor = priceColor;
  protected readonly formatClock = formatClock;

  /** Only the id, so the effect below doesn't refetch on every count change. */
  private readonly eventId = computed(() => this.event()?.id ?? null);

  constructor() {
    const destroyRef = inject(DestroyRef);

    lockBodyScrollWhile(this.flyerOpen);
    // Back from someone's page opened from «Chi ci va»: the list again, once the night is loaded.
    if (this.dancerProfileEnabled) {
      reopenAttendees((id) => (this.eventId() === id ? id : null), () => this.attendeesOpen.set(true));
    }
    const clock = this.isBrowser ? setInterval(() => this.now.set(Date.now()), 60_000) : undefined;
    destroyRef.onDestroy(() => clearInterval(clock));

    // Parteciperò/Mi piace state follows the session, not just the first
    // load: signing in from the auth modal fetches it, signing out clears it.
    // It's EventEngagementService's, the lists' own, so what's said here shows
    // there on going back. A cancelled night has no buttons to fill in.
    effect(() => {
      const id = this.eventId();
      this.authService.isAuthenticated();
      if (id && !this.cancelled()) untracked(() => this.engagement.sync(id));
    });

    // The page's own title, description, canonical URL and structured data, once the event is
    // in. Until then, and for an event that isn't there, the home's stay.
    effect(() => {
      const event = this.event();
      if (!event) return;
      this.seo.set(eventSeo(event), `/evento/${event.id}`);
      // And as data, for Google's list of events (see eventStructuredData).
      this.seo.setStructuredData(eventStructuredData(event));
    });

    const id = this.route.snapshot.paramMap.get('id');
    // No id or a failed fetch both end with event() still null, which the
    // template already renders as "not found": no separate error flag needed.
    if (!id) {
      this.loading.set(false);
      return;
    }

    this.eventsService.getEventDetail(id).subscribe({
      next: (event) => {
        this.event.set(event);
        this.loading.set(false);
        if (!this.cancelled()) this.loadAttendees(event.id);
      },
      error: () => this.loading.set(false),
    });
  }

  /** Opened from a shared link, to the map instead — see injectGoBack. */
  protected readonly goBack = injectGoBack('/mappa');

  // Opens /mappa centred on this event with its card already open: the
  // map reads both from MapViewStateService when it mounts (see
  // restoreSelectedEvent in map.ts).
  protected openOnMap(event: EventDetailDto): void {
    const { latitude, longitude } = event;
    if (latitude == null || longitude == null) return;
    this.mapViewState.showEvent({ id: event.id, latitude, longitude });
    this.router.navigate(['/mappa']);
  }

  protected toggleGoing(): void {
    const event = this.event();
    if (!event) return;

    const asked = this.engagement.toggleGoing(
      event.id,
      (delta) => this.adjustCount('goingCount', delta),
      () => {
        // The visitor joins (or leaves) "Chi ci va" by name too.
        this.loadAttendees(event.id);
        if (this.going()) this.swipeTip();
      },
    );
    if (!asked) this.askSignIn();
  }

  protected openAttendees(): void {
    this.attendeesOpen.set(true);
  }

  /** Someone's profile was tapped signed out: the list is closed by now, the login opens. */
  protected askSignInForProfile(): void {
    this.authText.set('Accedi con il tuo account Google per vedere il profilo di chi partecipa: cosa balla, a che livello e come contattarlo. Niente password da ricordare.');
    this.authOpen.set(true);
  }

  protected toggleLike(): void {
    const event = this.event();
    if (!event) return;

    if (!this.engagement.toggleLike(event.id, (delta) => this.adjustCount('likesCount', delta))) {
      this.askSignIn();
    }
  }

  protected toggleVenueAbout(): void {
    this.venueAboutExpanded.update((expanded) => !expanded);
  }

  /** Its card for the stories and its link; just the link of a cancelled one, which isn't to be advertised. */
  protected share(event: EventDetailDto): void {
    if (this.cancelled()) {
      void this.pageShare.share(event.title);
      return;
    }
    this.sharedNight.set({ ...event, venueName: event.venue?.name ?? null });
    this.shareOpen.set(true);
  }

  protected copyAddress(event: EventDetailDto): Promise<boolean> {
    return this.pageShare.copy(withoutCountry(event.address), 'address');
  }

  /** "+ Calendario": hands the browser an .ics file (see eventIcs). */
  protected addToCalendar(event: EventDetailDto): void {
    if (!this.isBrowser) return;
    const file = new Blob([eventIcs(event, window.location.href)], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = `${event.slug || 'serata'}.ics`;
    link.click();
    // Later rather than right away: some browsers start the download after
    // click() returns.
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  }

  protected openFlyer(): void {
    this.flyerZoomed.set(false);
    this.flyerOpen.set(true);
  }

  protected closeFlyer(): void {
    this.flyerOpen.set(false);
  }

  protected toggleFlyerZoom(): void {
    this.flyerZoomed.update((zoomed) => !zoomed);
  }

  /** The first few people going (EventsService.getAttendees), asked only
   * here: the map's and the list's cards have their faces (goingAvatars), not
   * their names. Browser only: it's not worth a request during server
   * rendering. */
  private loadAttendees(id: string): void {
    if (!this.isBrowser) return;
    this.eventsService.getAttendees(id, CROWD_FACES).subscribe({
      next: (page) => this.attendees.set(page.content),
      error: () => this.attendees.set([]),
    });
  }

  /** Parteciperò and Mi piace need a session server-side. */
  private askSignIn(): void {
    this.authText.set(null);
    this.authOpen.set(true);
  }

  /** This page's own count. The lists' is EventEngagementService's to move, and both are undone if the
   * backend says no. */
  private adjustCount(field: 'likesCount' | 'goingCount', delta: number): void {
    this.event.update((event) => (event ? { ...event, [field]: Math.max(0, event[field] + delta) } : event));
  }

  protected eventTypeLabel(event: EventDetailDto): string {
    return EVENT_TYPE_LABELS[event.eventType];
  }

  /** Two-letter fallback avatar for organizers without a logoUrl. */
  protected organizerInitials(organizer: OrganizerDetailDto): string {
    return organizer.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase())
      .join('');
  }
}

/** "Serata Caraibica — Piperita, martedì 13 ottobre" and, under it in a search
 * result or a shared link, the night, the place, what's danced and the price:
 * "Martedì 13 ottobre · Piperita, Via Roma 12, Cinisello Balsamo · Salsa ·
 * 10 EUR". The town is the one in the address — cityName is the city the app
 * files it under, Milano for all the towns around it. No start time: the
 * server would write it in its own timezone, not Italy's. */
function eventSeo(event: EventDetailDto): PageSeo {
  const date = nightLongDate(event);
  const town = addressTown(event.address) ?? event.cityName;
  const where = [event.venue?.name, addressPrimary(event.address), town].filter(Boolean).join(', ');
  // A cancelled night's link preview says so first, in the chat it's shared to too.
  const cancelled = event.status === 'CANCELLED';
  return {
    title: `${cancelled ? 'Annullata: ' : ''}${event.title} — ${event.venue?.name ?? town}, ${date}`,
    description: clip(
      [cancelled && 'Serata annullata', capitalize(date), where, styleFamilies(event.danceStyles).join(', '), formatPrice(event)]
        .filter(Boolean)
        .join(' · '),
      160,
    ),
    image: event.flyerUrl ? { url: event.flyerUrl, alt: `Flyer di ${event.title}` } : LOGO_IMAGE,
  };
}

/** A night without a flyer: the logo, square, which a chat shows as a small
 * picture beside the link's words rather than a banner over them. */
const LOGO_IMAGE: ShareImage = {
  url: `${ORIGIN}/icon-512.png`,
  alt: 'ballastasera',
  type: 'image/png',
  width: 512,
  height: 512,
};
