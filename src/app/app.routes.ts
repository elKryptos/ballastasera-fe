import { Routes } from '@angular/router';
import { featureFlagGuard } from './core/guards/feature-flag.guard';
import { FEATURE_FLAGS } from './core/config/feature-flags';
import { roleGuard } from './core/guards/role.guard';
import { PAGE_SEO } from './core/config/page-seo';
import { usernameMatcher } from './core/routing/username-matcher';

const loadLanding = () => import('./features/landing/landing').then((m) => m.Landing);
const loadPerson = () => import('./features/person/person').then((m) => m.PersonPage);

export const routes: Routes = [
  {
    // Every page with the site navigation sits under this one parent, which
    // holds a single <app-navbar> for all of them — see NavLayout. Its chunk
    // only loads once one of these pages matches; a URL none of them takes
    // falls through to the routes after it.
    path: '',
    loadComponent: () => import('./shared/nav-layout/nav-layout').then((m) => m.NavLayout),
    children: [
      {
        // The landing only takes the navbar with the redesign on; otherwise
        // it's the bare route right after this parent.
        path: '',
        pathMatch: 'full',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.navbarAuth)],
        loadComponent: loadLanding,
      },

      {
        // Landed on after each of a user's first three logins (loginCount <= 3,
        // see Oauth2Callback.postLoginUrl); from the fourth on, login goes
        // straight to the Serate tab (HOME_URL). Only while the flag below is on.
        path: 'benvenuto',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.welcomePage)],
        loadComponent: () => import('./features/welcome/welcome').then((m) => m.Welcome),
      },

      // The old hub, gone with the bottom bar: bookmarks and installed apps opened on it.
      { path: 'menu', redirectTo: 'serate' },

      {
        // The bottom bar's Serate tab, home once signed in (HOME_URL): the city's nights day by day,
        // compact, the most popular first, with a few filters of its own.
        path: 'serate',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.eventListPage)],
        data: { seo: PAGE_SEO.serate },
        loadComponent: () => import('./features/serate/serate').then((m) => m.Serate),
      },

      {
        // keepAlive: detached rather than destroyed on the way out, so coming
        // back doesn't rebuild the map — see KeepAliveReuseStrategy.
        path: 'mappa',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.mapPage)],
        data: { keepAlive: true, seo: PAGE_SEO.mappa },
        loadComponent: () => import('./features/map/map').then((m) => m.MapPage),
      },

      {
        // The map's search as a list, grouped by night — the "Lista" half of
        // the Mappa | Lista switch. Same filters (EventFiltersService).
        path: 'lista',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.eventListPage)],
        data: { seo: PAGE_SEO.lista },
        loadComponent: () => import('./features/event-list/event-list').then((m) => m.EventList),
      },

      {
        // The signed-in user's Parteciperò and Mi piace. roleGuard with every
        // role is "signed in": a role only exists with a session.
        path: 'le-tue-serate',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.myNightsPage), roleGuard('USER', 'ORGANIZER', 'ADMIN')],
        loadComponent: () => import('./features/my-nights/my-nights').then((m) => m.MyNights),
      },

      {
        // A user asks to become an organizer, step by step. The steps and
        // their draft are in organizer-request.routes.ts.
        path: 'diventa-organizzatore',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.organizerRequestPage), roleGuard('USER')],
        loadChildren: () =>
          import('./features/organizer-request/organizer-request.routes').then((m) => m.ORGANIZER_REQUEST_ROUTES),
      },

      {
        // Shown once on being approved. The guard is in the lazy chunk's file,
        // so it loads with the page.
        path: 'benvenuto-organizzatore',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.organizerRequestPage), roleGuard('ORGANIZER')],
        loadChildren: () =>
          import('./features/organizer-welcome/organizer-welcome').then((m) => [
            { path: '', canActivate: [m.organizerWelcomeGuard], component: m.OrganizerWelcome },
          ]),
      },

      {
        // Opened from the menu's profile card: every role, since a role only exists with a session.
        path: 'il-tuo-account',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.accountPage), roleGuard('USER', 'ORGANIZER', 'ADMIN')],
        loadComponent: () => import('./features/account/account').then((m) => m.Account),
      },

      {
        // The owner's page: an admin may own one too (the page says so when there's none).
        path: 'profilo-organizzatore',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.organizerRequestPage), roleGuard('ORGANIZER', 'ADMIN')],
        loadComponent: () =>
          import('./features/organizer-profile/organizer-profile').then((m) => m.OrganizerProfile),
      },

      {
        // The organizer's nights: the list, a new one, one's page and its form. An admin may own a
        // page too. The pages are in event-management.routes.ts, shared with admin/serate.
        path: 'serate-pubblicate',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.eventManagementPage), roleGuard('ORGANIZER', 'ADMIN')],
        loadChildren: () =>
          import('./features/event-management/event-management.routes').then((m) => m.ORGANIZER_EVENT_ROUTES),
      },

      {
        // The nights the user proposed, with the same pages: signed out too for a new one, the
        // session is asked for when it's sent (the guards are in SUBMITTER_EVENT_ROUTES).
        path: 'le-tue-segnalazioni',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.communitySubmissions)],
        loadChildren: () =>
          import('./features/event-management/event-management.routes').then((m) => m.SUBMITTER_EVENT_ROUTES),
      },

      {
        // Every night, for the admin: the same pages as serate-pubblicate.
        path: 'admin/serate',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.eventManagementPage), roleGuard('ADMIN')],
        loadChildren: () =>
          import('./features/event-management/event-management.routes').then((m) => m.ADMIN_EVENT_ROUTES),
      },

      {
        path: 'admin',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.adminHomePage), roleGuard('ADMIN')],
        loadComponent: () => import('./features/admin/admin-home/admin-home').then((m) => m.AdminHome),
      },

      {
        path: 'admin/organizer-requests',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.organizerRequestPage), roleGuard('ADMIN')],
        loadComponent: () =>
          import('./features/admin/organizer-requests/organizer-requests').then((m) => m.OrganizerRequestsPage),
      },

      {
        path: 'admin/create-unclaimed-organizer',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.createUnclaimedOrganizerPage), roleGuard('ADMIN')],
        loadComponent: () =>
          import('./features/admin/create-unclaimed-organizer/create-unclaimed-organizer').then(
            (m) => m.CreateUnclaimedOrganizer,
          ),
      },

      {
        path: 'admin/create-event',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.createEventPage), roleGuard('ADMIN')],
        loadComponent: () =>
          import('./features/admin/create-event/create-event').then((m) => m.CreateEvent),
      },

      {
        path: 'admin/verified-organizers-list',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.verifiedOrganizersPage), roleGuard('ADMIN')],
        loadComponent: () =>
          import('./features/admin/verified-organizer-list/verified-organizer-list').then(
            (m) => m.VerifiedOrganizerList,
          ),
      },

      {
        path: 'admin/update-organizer/:id',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.updateOrganizerPage), roleGuard('ADMIN')],
        loadComponent: () =>
          import('./features/admin/update-organizer/update-organizer').then(
            (m) => m.UpdateOrganizer,
          ),
      },

      {
        path: 'evento/:id',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.eventDetailsPage)],
        loadComponent: () =>
          import('./features/event-details/event-details').then(
            (m) => m.EventDetails),
      },

      {
        // A venue's page, opened from its card on /mappa.
        path: 'luogo/:id',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.venueDetailsPage)],
        loadComponent: () =>
          import('./features/venue-details/venue-details').then(
            (m) => m.VenueDetails),
      },

      {
        // The salsa and bachata lesson behind the menu's "Impara a ballare".
        // Everything it shows lives in the component: no backend call.
        path: 'impara-a-ballare',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.learnToDancePage)],
        data: { seo: PAGE_SEO.lesson },
        loadComponent: () =>
          import('./features/learn-to-dance/learn-to-dance').then((m) => m.LearnToDance),
      },

      {
        // The lesson's playlist, a page of its own: in the sidebar, and where
        // the lesson's last chapter leads. Same flag as the lesson.
        path: 'playlist',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.learnToDancePage)],
        data: { seo: PAGE_SEO.playlist },
        loadComponent: () =>
          import('./features/learn-to-dance/playlist/playlist').then((m) => m.Playlist),
      },

      {
        path: 'admin/create-event-series',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.createEventSeries), roleGuard('ADMIN')],
        loadComponent: () =>
          import('./features/admin/create-event-series/create-event-series').then(
            (m) => m.CreateEventSeries)
      },

      {
        path: 'admin/create-venue',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.createVenuePage), roleGuard('ADMIN')],
        loadComponent: () =>
          import('./features/admin/create-venue/create-venue').then(
            (m) => m.CreateVenue)
      },

      {
        // New Year's Eve and the holidays' nights, for Google ("capodanno latino milano"): the same
        // path every year. Its title and description carry the year, so the page sets them itself.
        path: 'capodanno-latino-milano',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.eventListPage)],
        loadComponent: () => import('./features/holidays/holidays').then((m) => m.Holidays),
      },

      {
        path: 'admin/venues-list',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.venueListPage), roleGuard('ADMIN')],
        loadComponent: () =>
          import('./features/admin/venue-list/venue-list').then((m) => m.VenueList),
      },

      {
        path: 'admin/update-venue/:id',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.updateVenuePage), roleGuard('ADMIN')],
        loadComponent: () =>
          import('./features/admin/update-venue/update-venue').then((m) => m.UpdateVenue),
      },

      {
        // The nights and the lesson as pictures for Instagram, to download.
        path: 'admin/social',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.socialPostsPage), roleGuard('ADMIN')],
        loadComponent: () =>
          import('./features/admin/social-posts/social-posts').then((m) => m.SocialPosts),
      },

      {
        // Someone's page (social). No guard: signed out, the page itself asks to sign in and
        // comes back here — someone opening a profile shared in a story.
        path: 'persona/:id',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.social)],
        loadComponent: loadPerson,
      },

      {
        // One's own profile (social), opened from the menu's profile card: "Il tuo account" is
        // where it's changed.
        path: 'il-tuo-profilo',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.social), roleGuard('USER', 'ORGANIZER', 'ADMIN')],
        loadComponent: () => import('./features/my-profile/my-profile').then((m) => m.MyProfile),
      },

      {
        // Attività, the friends' lists and Scopri (social). Signed in only, like Le tue serate.
        path: 'amici',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.social), roleGuard('USER', 'ORGANIZER', 'ADMIN')],
        loadComponent: () => import('./features/friends/friends').then((m) => m.Friends),
      },

      {
        // The bell (social): opening it marks the notices read.
        path: 'avvisi',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.social), roleGuard('USER', 'ORGANIZER', 'ADMIN')],
        loadComponent: () => import('./features/notifications/notifications').then((m) => m.Notifications),
      },

      {
        // The same page by its @username: ballastasera.it/@name, the link people share.
        matcher: usernameMatcher,
        canMatch: [featureFlagGuard(FEATURE_FLAGS.social)],
        loadComponent: loadPerson,
      },

      {
        // The venues users proposed on their own (communitySubmissions): «Approva», «Modifica», «Elimina».
        path: 'admin/locali-da-rivedere',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.communitySubmissions), roleGuard('ADMIN')],
        loadComponent: () => import('./features/admin/pending-venues/pending-venues').then((m) => m.PendingVenues),
      },
      {
        // The reported profiles' queue (social): "Ignora" or "Banna".
        path: 'admin/segnalazioni',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.social), roleGuard('ADMIN')],
        loadComponent: () => import('./features/admin/reports/reports').then((m) => m.Reports),
      },

      {
        // "Utenti bannati", with "Sbanna" (social).
        path: 'admin/utenti-bannati',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.social), roleGuard('ADMIN')],
        loadComponent: () => import('./features/admin/banned-users/banned-users').then((m) => m.BannedUsers),
      },

      {
        // The dance schools, where the lesson's "Trova una scuola" leads.
        // Public, like the venues API it reads.
        path: 'scuole',
        canMatch: [featureFlagGuard(FEATURE_FLAGS.schoolListPage)],
        data: { seo: PAGE_SEO.scuole },
        loadComponent: () =>
          import('./features/school-list/school-list').then((m) => m.SchoolList),
      },

      {
        // The bottom bar's Tu tab: the rest of the menu, on phones. Signed out too.
        path: 'tu',
        loadComponent: () => import('./features/you/you').then((m) => m.You),
      },
    ],
  },

  // Without the site navigation:
  { path: '', pathMatch: 'full', loadComponent: loadLanding },

  {
    path: 'oauth2/callback',
    canMatch: [featureFlagGuard(FEATURE_FLAGS.oauth2Callback)],
    loadComponent: () =>
      import('./features/oauth2-callback/oauth2-callback').then((m) => m.Oauth2Callback),
  },

  // Demo: only matches (and only its chunk downloads) when 'stagingDemo' is
  // on — see src/environments. Delete this block once you build a real one.
  {
    path: 'staging-demo',
    canMatch: [featureFlagGuard(FEATURE_FLAGS.stagingDemo)],
    loadComponent: () =>
      import('./features/staging-demo/staging-demo').then((m) => m.StagingDemo),
  },

  { path: '**', redirectTo: '' },
];
