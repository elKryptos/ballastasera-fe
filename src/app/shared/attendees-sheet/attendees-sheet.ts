import {
  Component,
  ElementRef,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideEyeOff } from '@ng-icons/lucide';
import { EventAttendeeDto } from '../../core/models/event.model';
import { SocialRelation } from '../../core/models/social.model';
import { AuthService } from '../../core/services/auth.service';
import { EventsService } from '../../core/services/events.service';
import { instagramHandle } from '../../core/utils/event-format';
import { initialOf } from '../../core/utils/initials';
import { personTone } from '../../core/utils/person-tone';
import { PullToClose } from '../directives/pull-to-close.directive';
import { AttendeeProfile } from './attendee-profile/attendee-profile';

/** People per page of the list, as the backend's default. */
const PAGE_SIZE = 20;
/** At most this many placeholder rows while the first page loads (see skeletons). */
const SKELETON_ROWS = 6;
/** Faces stacked in the header, next to "Chi ci va". */
const HEADER_FACES = 3;
/** Where the history entry keeps which night's «Chi ci va» was open on it (history.state). */
const HISTORY_KEY = 'attendeesOf';

/**
 * On a page with «Chi ci va»: opens it again, once, when `find` has the night it was open for on this
 * history entry. From the sheet one goes on to someone's whole page (/persona/…); coming back, the page
 * is made anew, and without this the list was gone and had to be found again.
 */
export function reopenAttendees<T>(find: (eventId: string) => T | null | undefined, open: (night: T) => void): void {
  if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
  const eventId: unknown = history.state?.[HISTORY_KEY];
  if (typeof eventId !== 'string') return;
  let done = false;
  effect(() => {
    if (done) return;
    const night = find(eventId);
    if (night === null || night === undefined) return;
    done = true;
    untracked(() => open(night));
  });
}

/** "Chi ci va", opened from the event's page (the faces or "Vedi tutti"): everyone going with a
 * public profile, a page at a time, and tapping one opens their profile in the same sheet, with
 * "‹ Chi ci va" to come back. Profiles are for signed-in users only: signed out, a tap asks the
 * page to open the login (signInRequested). From the canvas' "Chi ci va" flow (3b–3e), without
 * the tabs, search and "Segui", which wait for follows. A native modal <dialog> with the app's
 * .ev-dialog look (styles.css): a sheet on phones, a card from md up. */
@Component({
  selector: 'app-attendees-sheet',
  imports: [AttendeeProfile, NgIcon, PullToClose],
  providers: [provideIcons({ lucideEyeOff })],
  templateUrl: './attendees-sheet.html',
  styleUrl: './attendees-sheet.css',
})
export class AttendeesSheet {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly events = inject(EventsService);
  private readonly auth = inject(AuthService);

  readonly open = model(false);
  readonly eventId = input.required<string>();
  /** Everyone going (EventDetailDto.goingCount), whether their profile is public or not. */
  readonly goingCount = input.required<number>();
  /** Which night, under the title: given away from the night's own page (the Serate tab). */
  readonly night = input<{ title: string; place: string | null } | null>(null);
  /** A signed-out visitor tapped someone: the sheet closes and the page opens the login. */
  readonly signInRequested = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly pull = viewChild.required(PullToClose);

  private readonly attendees = signal<EventAttendeeDto[]>([]);
  /** People with a public profile, all pages together (the page's totalElements). */
  private readonly publicCount = signal(0);
  private readonly nextPage = signal(0);
  protected readonly hasMore = signal(false);
  protected readonly loading = signal(false);
  protected readonly failed = signal(false);
  /** The first page has answered: until then nothing is said about who's missing. */
  protected readonly loaded = signal(false);

  /** Bumped on every reload: an answer for an older list is dropped. */
  private generation = 0;

  /** The person whose profile is open; null: the list. */
  protected readonly selected = signal<EventAttendeeDto | null>(null);

  /** The list's rows, the viewer first when they're going: that's the row they look for. */
  protected readonly rows = computed(() => {
    const myId = this.auth.currentUser()?.userId;
    const rows = this.attendees().map((attendee) => ({
      attendee,
      initial: initialOf(attendee.displayName),
      tone: personTone(attendee.userId),
      handle: attendee.instagram ? instagramHandle(attendee.instagram) : null,
      isMe: attendee.userId === myId,
    }));
    return [...rows.filter((row) => row.isMe), ...rows.filter((row) => !row.isMe)];
  });

  /** The header's faces: the first few in the list, overlapping. */
  protected readonly headerFaces = computed(() => this.rows().slice(0, HEADER_FACES));
  /** Someone listed has the green dot: the legend shows. */
  protected readonly anyLooking = computed(() => this.attendees().some((attendee) => attendee.lookingForPartner));

  /** Not loaded yet, for "Carica altri (8)". */
  protected readonly remaining = computed(() => Math.max(0, this.publicCount() - this.attendees().length));

  /** Placeholder rows while the first page loads, so the sheet has its shape at once: one a person going,
   * up to SKELETON_ROWS. The sheet is as tall as its list, so a fixed number made a small night's sheet
   * shrink as its people came in, still sliding up. */
  protected readonly skeletons = computed(() =>
    Array.from({ length: Math.min(SKELETON_ROWS, Math.max(1, this.goingCount())) }, (_, index) => index),
  );

  /** Going, but with a private profile: counted, never named. */
  protected readonly hiddenCount = computed(() => Math.max(0, this.goingCount() - this.publicCount()));

  /** "12 persone · 2 in incognito": the private ones only once the list has said how many are public. */
  protected readonly subtitle = computed(() => {
    const count = this.goingCount();
    const people = count === 1 ? '1 persona' : `${count} persone`;
    const hidden = this.loaded() ? this.hiddenCount() : 0;
    return hidden ? `${people} · ${hidden} in incognito` : people;
  });

  constructor() {
    // showModal() rather than the open attribute: that's what puts it in the top layer, makes
    // the page behind inert and lets Esc close it. Each opening starts from the list, fresh:
    // people may have joined or left since.
    effect(() => {
      const open = this.open();
      if (!this.isBrowser) return;
      const dialog = this.dialog().nativeElement;
      if (open && !dialog.open) {
        dialog.showModal();
        untracked(() => {
          this.markHistory(this.eventId());
          this.reload();
        });
      } else if (!open && dialog.open) {
        dialog.close();
      }
    });
  }

  protected openProfile(attendee: EventAttendeeDto): void {
    if (!this.auth.isAuthenticated()) {
      this.open.set(false);
      this.signInRequested.emit();
      return;
    }
    this.selected.set(attendee);
    this.tall.set(true);
  }

  protected backToList(): void {
    this.selected.set(null);
  }

  /** Followed or unfollowed from their profile: their row says so ("Amici") back in the list. Not
   * `selected`, whose change would load the profile again. */
  protected relationChanged(userId: string, relation: SocialRelation): void {
    this.attendees.update((list) =>
      list.map((attendee) => (attendee.userId === userId ? { ...attendee, relation } : attendee)),
    );
  }

  protected loadMore(): void {
    if (this.loading()) return;
    this.loading.set(true);
    this.failed.set(false);
    const page = this.nextPage();
    const generation = this.generation;
    this.events.getAttendees(this.eventId(), PAGE_SIZE, page).subscribe({
      next: (answer) => {
        if (generation !== this.generation) return;
        this.attendees.update((list) => [...list, ...answer.content]);
        this.publicCount.set(answer.page.totalElements);
        this.nextPage.set(page + 1);
        this.hasMore.set(page + 1 < answer.page.totalPages);
        this.loaded.set(true);
        this.loading.set(false);
      },
      error: () => {
        if (generation !== this.generation) return;
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  /** The (close) event covers Esc as well as dialog.close(), so `open` follows however it was
   * dismissed; the next opening starts from the list. */
  protected onClose(): void {
    this.markHistory(null);
    this.open.set(false);
    this.selected.set(null);
    this.tall.set(false);
  }

  /** A profile was opened: the sheet's full height from then on, until it closes (see the CSS). */
  protected readonly tall = signal(false);

  /** The line at the top tapped: closes. Not after a pull that sprang
   * back, whose release also counts as a click on it. */
  protected closeFromGrabber(): void {
    if (this.wasPull()) return;
    this.open.set(false);
  }

  /** A tap on the backdrop is a tap on the dialog itself, outside its content. Not the click
   * that ends a pull: released below the header, it lands on the dialog too. */
  protected closeOnBackdrop(event: MouseEvent): void {
    if (this.wasPull()) return;
    if (event.target === this.dialog().nativeElement) this.open.set(false);
  }

  /** Whether the click being handled comes from a pull that just ended rather than from a tap. */
  private wasPull(): boolean {
    return this.pull().wasPull();
  }

  /** Marks the current history entry with the night whose list is open (reopenAttendees), or clears it.
   * The entry's own, the URL unchanged: only coming back to it reopens the sheet. */
  private markHistory(eventId: string | null): void {
    const { [HISTORY_KEY]: marked, ...rest } = history.state ?? {};
    if (marked === (eventId ?? undefined)) return;
    history.replaceState(eventId ? { ...rest, [HISTORY_KEY]: eventId } : rest, '');
  }

  private reload(): void {
    this.generation++;
    this.selected.set(null);
    this.attendees.set([]);
    this.publicCount.set(0);
    this.nextPage.set(0);
    this.hasMore.set(false);
    this.loaded.set(false);
    this.loading.set(false);
    this.loadMore();
  }
}
