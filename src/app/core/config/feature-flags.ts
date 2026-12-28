/**
 * Single source of truth for feature-flag names. Add a key here first, then
 * set it in every src/environments/environment*.ts — TypeScript will error
 * on any environment file that's missing one.
 */
export const FEATURE_FLAGS = {
  /** Redesigned navbar + Google sign-in dialog — see auth-modal. */
  navbarAuth: 'navbarAuth',
  mapPage: 'mapPage',
  /** /lista route: the map's events as a list, grouped by night. */
  eventListPage: 'eventListPage',
  /** /le-tue-serate route: the signed-in user's Parteciperò and Mi piace. */
  myNightsPage: 'myNightsPage',
  welcomePage: 'welcomePage',
  /** /oauth2/callback route, landed on after Google confirms login. */
  oauth2Callback: 'oauth2Callback',
  /** Google button in auth-modal does a real backend redirect instead of the waiting-list message. */
  googleAuth: 'googleAuth',
  /** /staging-demo route. Delete this flag once staging-demo is deleted. */
  stagingDemo: 'stagingDemo',
  /** /admin route, hub with links to the admin pages below (also gated on the ADMIN role). */
  adminHomePage: 'adminHomePage',
  /** /admin/create-unclaimed-organizer route (also gated on the ADMIN role). */
  createUnclaimedOrganizerPage: 'createUnclaimedOrganizerPage',
  /** /diventa-organizzatore routes: a user asks to become an organizer (also gated on the USER role). */
  organizerRequestPage: 'organizerRequestPage',
  /** /il-tuo-account route, opened from the menu's profile card: name and email from Google, Instagram
   * and "Profilo visibile", and the way to the organizer's page. */
  accountPage: 'accountPage',
  /** The nights' management: /admin/serate for the admin (also gated on the ADMIN role) and
   * /serate-pubblicate for the organizer, each with its list, its form and a night's page. Also turns
   * the menu's "Pubblica una serata" and "Serate pubblicate" into links. */
  eventManagementPage: 'eventManagementPage',
  /** /admin/verified-organizers route (also gated on the ADMIN role). */
  verifiedOrganizersPage: 'verifiedOrganizersPage',
  /** /admin/update-organizer route (also gated on the ADMIN role). */
  updateOrganizerPage: 'updateOrganizerPage',
  /** /admin/create-event route (also gated on the ADMIN role). */
  createEventPage: 'createEventPage',
  eventDetailsPage: 'eventDetailsPage',
  createEventSeries: 'createEventSeries',
  createVenuePage: 'createVenuePage',
  /** /admin/venues-list route: venues by city, newest first, with edit and delete (also gated on the ADMIN role). */
  venueListPage: 'venueListPage',
  /** /admin/update-venue/:id route (also gated on the ADMIN role). */
  updateVenuePage: 'updateVenuePage',
  /** /luogo/:id route: a venue's page, opened from its card on the map. */
  venueDetailsPage: 'venueDetailsPage',
  /** /impara-a-ballare route: the salsa and bachata lesson. Static, no backend. */
  learnToDancePage: 'learnToDancePage',
  /** /scuole route: the list of dance schools, linked from the lesson buttons. */
  schoolListPage: 'schoolListPage',
  /** /admin/social route: the nights and the lesson as pictures for Instagram, to download (also gated on the ADMIN role). */
  socialPostsPage: 'socialPostsPage',
  /** The seasonal looks (Halloween), dated by SeasonService. */
  seasonalThemes: 'seasonalThemes',
  /** The dancer's profile: in "Il tuo account" age, gender, role, styles with their level and
   * WhatsApp; on an event's page the whole "Chi ci va" list and each person's profile. Off, the
   * account still sends every field when saving (see toUserUpdate). */
  dancerProfile: 'dancerProfile',
  /** Following, friends, blocking, the bell and invites (docs/social-fe.md): /persona, /@username,
   * /il-tuo-profilo, /amici, /avvisi, the admin's reports, and "Il tuo account" as "Modifica
   * profilo". Off, the account still sends the new fields when saving (see toUserUpdate). */
  social: 'social',
  /** The visitor's city (citta-plan.md in the backend repo): asked once with "Dove balli?", remembered
   * (preferredCityId signed in, localStorage too) and shared by /lista, /serate, /scuole, /mappa and the
   * home. Off, every page picks its city as before. Needs the backend's /users/me/city and
   * /cities/upcoming. */
  cityPicker: 'cityPicker',
  /** "Segnala una serata / un locale" (segnala-serata-mvp-plan.md in the backend repo): anyone proposes a
   * night or a venue, which the admin (or the night's organizer) publishes. /le-tue-segnalazioni, the
   * entries on /serate, /lista and the menu, "Grazie a … per la segnalazione" on the open cards and the
   * night's page, and the admin's queues. Needs the backend's /rest/events/submissions and /rest/venues/proposals. */
  communitySubmissions: 'communitySubmissions',
} as const;

export type FeatureFlag = keyof typeof FEATURE_FLAGS;
