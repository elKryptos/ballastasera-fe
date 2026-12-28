import { OrganizerDetailDto } from "./organizer.model";
import { SocialRelation } from "./social.model";
import { VenueDetailDto, VenueProposalDto } from "./venue.model";

/** Mirrors EventType in the backend. CONGRESS and CONCERT are the special kinds (SPECIAL_EVENT_TYPES). */
export type EventType = 'EVENT' | 'SCHOOL' | 'CLUB' | 'BAR' | 'RESTAURANT' | 'CONGRESS' | 'CONCERT';
export type FlyerStatus = 'NONE' | 'PROCESSING' | 'READY' | 'FAILED';
/** Mirrors EventStatus in the backend. A night is born PUBLISHED; a CANCELLED one stays online, marked as such. */
export type EventStatus = 'DRAFT' | 'PENDING' | 'PUBLISHED' | 'CANCELLED';
/** Mirrors EventManagementTab in the backend, the tabs of the nights' management lists: TO_REVIEW (the
 * PENDING ones, proposed and waiting to be approved), UPCOMING and CANCELLED hold the nights not over yet
 * (their end, or start + 4h without one, still ahead), PAST the ones over, whatever their status. */
export type EventManagementTab = 'TO_REVIEW' | 'UPCOMING' | 'CANCELLED' | 'PAST';
/** Mirrors java.time.DayOfWeek, used by EventSeries recurrence. */
export type DayOfWeek = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';

export interface MapEventsDto {
  events: EventCardDto[];
  truncated: boolean;
}

/** Marker/card payload for the map — mirrors EventCardDto in the backend. */
export interface EventCardDto {
  id: string;
  /** Non-null when this occurrence was generated from an EventSeries. */
  seriesId: string | null;
  slug: string;
  title: string;
  flyerUrl: string | null;
  eventType: EventType;
  startAt: string;
  endAt: string | null;
  liveNow: boolean;
  free: boolean;
  price: number | null;
  currency: string | null;
  latitude: number;
  longitude: number;
  address: string;
  /** Null when the organizer has been deleted. */
  organizerName: string | null;
  organizerInstagram: string | null;
  venueName: string | null;
  danceStyles: string[];
  goingCount: number;
  /** Photos of the first few going (GOING_FACES), of those who show their
   * profile and have one: goingCount counts everyone. Filled by the map's
   * endpoint only — empty, or missing, from the others. */
  goingAvatars?: readonly string[];
  likesCount: number;
  status: EventStatus;
  /** Who proposed it (communitySubmissions): «Grazie a …» on the open card. Null when an organizer or the
   * admin created it, or when its author deleted their account. */
  submittedBy: EventSubmitterDto | null;
  /** Its venue is a proposed one, still PENDING: the admin approves it together with the night. */
  venuePending: boolean;
  /** Its organizer has an owner: whoever proposed it no longer manages it once it's published. */
  organizerClaimed: boolean;
}

/** Who proposed a night (EventSubmitterDto in the backend): the credit on its open card and page. The
 * same for every viewer, since the detail is cached: no relation, no follow button. */
export interface EventSubmitterDto {
  userId: string;
  /** Null until they pick one: then the display name shows, linked to /persona/:id. */
  username: string | null;
  displayName: string;
  avatarUrl: string | null;
  /** False: a private profile, shown without a link. */
  profilePublic: boolean;
}

/** Body of POST /rest/events/submissions and of PATCH /rest/events/submissions/{id}, a whole
 * replacement: what's left null is saved null. Exactly one place: venueId, newVenue, or an address
 * with cityId and a title. No organizer: the backend takes it from the venue. */
export interface EventSubmissionDto {
  venueId: string | null;
  newVenue: VenueProposalDto | null;
  cityId: number | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  /** Optional with a venue (its name then), required without. */
  title: string | null;
  /** Null takes it from the venue (EVENT without one); CONGRESS and CONCERT go to the admin's review. */
  eventType: EventType | null;
  startAt: string;
  /** Optional: many don't know when it ends. */
  endAt: string | null;
  danceStyleIds: number[];
  free: boolean;
  /** Null and not free: «Prezzo non indicato». */
  price: number | null;
  description: string | null;
}

export interface EventCreateDto {
  organizerId: string;
  venueId: string | null;
  seriesId: string | null;
  cityId: number;
  title: string;
  eventType: EventType;
  description: string | null;
  flyerUrl: string | null;
  instagramUrl: string | null;
  whatsappUrl: string | null;
  startAt: string; //ISO OffDateTime
  endAt: string; //ISO OffDateTime
  free: boolean;
  price: number | null;
  currency: string | null;
  address: string;
  latitude: number | null;
  longitude: number | null;
  danceStyleIds: number[];
}

export interface EventDetailDto {
  id: string;
  /** Non-null when this occurrence was generated from an EventSeries. */
  seriesId: string | null;
  slug: string;
  title: string;
  eventType: EventType;
  description: string | null;
  flyerUrl: string | null;
  flyerStatus: FlyerStatus | null;
  startAt: string;
  endAt: string | null;
  liveNow: boolean;
  free: boolean;
  price: number | null;
  currency: string | null;
  address: string;
  latitude: number | null;
  longitude: number | null;
  cityName: string;
  instagramUrl: string | null;
  whatsappUrl: string | null;
  // The detail endpoint nests the organizer's full profile (bio, website,
  // verified…), not just the map card's summary shape — see OrganizerDetailDto.
  // Null when the organizer has been deleted.
  organizer: OrganizerDetailDto | null;
  /** The place it's held at, in full; null for an event with just an address.
   * Nested here its cityId and cityName come back null — the event's own
   * cityName is the one to read. */
  venue: VenueDetailDto | null;
  /** Who proposed it: «Grazie a … per la segnalazione» on its page. Null when an organizer or the admin
   * created it, or when its author deleted their account. */
  submittedBy: EventSubmitterDto | null;
  danceStyles: string[];
  likesCount: number;
  goingCount: number;
  status: EventStatus;
  /** The version on screen: sent back when a proposed night is published (SeenVersion). */
  updatedAt: string;
}

/** Body for PATCH /events/{id} and /admin/events/{id}. Only the fields sent change: the backend
 * skips nulls, so a field is cleared with "", never with null. The organizer can't change, nor
 * the status (it has its own endpoint). startAt must lie ahead: send it, and endAt, only when the
 * time changes. */
export type EventUpdateDto = Partial<Omit<EventCreateDto, 'organizerId'>>;

/** "Ingresso" in the forms: free, paid (with its price), or not known yet. The backend keeps the
 * last one as free = false with no price, shown as «Prezzo non indicato». */
export type EntryMode = 'free' | 'paid' | 'unknown';

/** One of the people going, for "Chi ci va" on the event's page (GET
 * /events/{id}/attendees, a SpringPage of these; AttendeeDto in the backend).
 * Only public profiles are listed: tapping one opens it (UsersService.getProfile). */
export interface EventAttendeeDto {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  instagram: string | null;
  /** "Cerco qualcuno con cui ballare" at this night (social). */
  lookingForPartner?: boolean;
  /** The viewer's relation with them; null signed out (social). */
  relation?: SocialRelation | null;
}

export interface EventSeriesCreateDto {
  organizerId: string;
  venueId: string | null;
  cityId: number;
  title: string;
  recurrenceDays: DayOfWeek[];
  description: string | null;
  flyerUrl: string | null;
  instagramUrl: string | null;
  whatsappUrl: string | null;
  free: boolean;
  price: number | null;
  currency: string | null;
  address: string;
  latitude: number | null;
  longitude: number | null;
  startTime: string;        // "HH:mm[:ss]" (LocalTime)
  endTime: string | null;
  danceStyleIds: number[];
}

export interface EventSeriesDetailDto {
  id: string;
  title: string;
  recurrenceDays: DayOfWeek[];
  active: boolean;
  /** Last date through which occurrences have already been generated in `events`. */
  generatedUntil: string | null;
  description: string | null;
  flyerUrl: string | null;
  instagramUrl: string | null;
  whatsappUrl: string | null;
  startTime: string;
  endTime: string | null;
  free: boolean;
  price: number | null;
  currency: string | null;
  address: string;
  latitude: number | null;
  longitude: number | null;
  cityName: string;
  venueName: string | null;
  organizer: OrganizerDetailDto;
  danceStyles: string[];
}

/** Body for POST /event-series/{id}/occurrences — generates concrete Events
 * for every recurrenceDays match within [startDate, endDate]. */
export interface EventSeriesGenerateOccurrencesDto {
  startDate: string; // "yyyy-MM-dd" (LocalDate)
  endDate: string;   // "yyyy-MM-dd" (LocalDate)
}
