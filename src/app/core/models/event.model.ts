import { OrganizerDetailDto } from "./organizer.model";
import { SocialRelation } from "./social.model";
import { VenueDetailDto } from "./venue.model";

/** Mirrors EventType in the backend. CONGRESS and CONCERT are the special kinds (SPECIAL_EVENT_TYPES). */
export type EventType = 'EVENT' | 'SCHOOL' | 'CLUB' | 'BAR' | 'RESTAURANT' | 'CONGRESS' | 'CONCERT';
export type FlyerStatus = 'NONE' | 'PROCESSING' | 'READY' | 'FAILED';
/** Mirrors EventStatus in the backend. A night is born PUBLISHED; a CANCELLED one stays online, marked as such. */
export type EventStatus = 'DRAFT' | 'PENDING' | 'PUBLISHED' | 'CANCELLED';
/** Mirrors EventManagementTab in the backend, the tabs of the nights' management lists: UPCOMING and
 * CANCELLED hold the nights not over yet (endAt still ahead), PAST the ones over, whatever their status. */
export type EventManagementTab = 'UPCOMING' | 'CANCELLED' | 'PAST';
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
  endAt: string;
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
  goingAvatars?: string[];
  likesCount: number;
  status: EventStatus;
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
  endAt: string;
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
  danceStyles: string[];
  likesCount: number;
  goingCount: number;
  status: EventStatus;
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
