import { CanMatchFn, Routes } from '@angular/router';
import { EVENT_MANAGEMENT_CONTEXT, EventManagementContext } from './event-management.context';
import { HOME_BACK } from '../../core/routing/home-url';
import { roleGuard } from '../../core/guards/role.guard';

/** The same four pages for the admin, the organizer and whoever proposes a night, told apart by the
 * context. signedIn guards every page but the form of a new night, which opens signed out too: the
 * session is asked for only when it's sent (D19). own: the pages only this list has, under the same
 * context. The admin's and the organizer's routes are guarded where app.routes mounts them. */
function eventManagementRoutes(context: EventManagementContext, signedIn: CanMatchFn[] = [], own: Routes = []): Routes {
  return [
    {
      path: '',
      providers: [{ provide: EVENT_MANAGEMENT_CONTEXT, useValue: context }],
      children: [
        ...own,
        {
          path: '',
          canMatch: signedIn,
          loadComponent: () => import('./managed-events/managed-events').then((m) => m.ManagedEvents),
        },
        {
          path: 'nuova',
          loadComponent: () => import('./event-editor/event-editor').then((m) => m.EventEditor),
        },
        {
          path: ':id',
          canMatch: signedIn,
          loadComponent: () => import('./managed-event/managed-event').then((m) => m.ManagedEvent),
        },
        {
          path: ':id/modifica',
          canMatch: signedIn,
          loadComponent: () => import('./event-editor/event-editor').then((m) => m.EventEditor),
        },
      ],
    },
  ];
}

/** /admin/serate: every night, with its organizer and a search. */
export const ADMIN_EVENT_ROUTES = eventManagementRoutes({
  scope: 'admin',
  basePath: '/admin/serate',
  title: 'Serate',
  listLabel: 'Serate',
  back: { url: '/admin', label: 'Admin' },
});

/** /serate-pubblicate: the organizer's own nights, from the menu's "Serate pubblicate". */
export const ORGANIZER_EVENT_ROUTES = eventManagementRoutes({
  scope: 'organizer',
  basePath: '/serate-pubblicate',
  title: 'Serate pubblicate',
  listLabel: 'Le tue serate pubblicate',
  back: HOME_BACK,
});

/** /le-tue-segnalazioni: the nights the user proposed (communitySubmissions), any role. */
export const SUBMITTER_EVENT_ROUTES = eventManagementRoutes(
  {
    scope: 'submitter',
    basePath: '/le-tue-segnalazioni',
    title: 'Le tue segnalazioni',
    listLabel: 'Le tue segnalazioni',
    back: HOME_BACK,
  },
  [roleGuard('USER', 'ORGANIZER', 'ADMIN')],
  [
    {
      // «Segnala un locale» (D13), signed out too: the session is asked for when it's sent (D19).
      path: 'locale/nuovo',
      loadComponent: () => import('../venue-proposal/venue-proposal').then((m) => m.VenueProposal),
    },
    {
      // The same form on a venue the user proposed, still waiting: to correct it.
      path: 'locale/:venueId/modifica',
      canMatch: [roleGuard('USER', 'ORGANIZER', 'ADMIN')],
      loadComponent: () => import('../venue-proposal/venue-proposal').then((m) => m.VenueProposal),
    },
  ],
);
