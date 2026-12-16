/**
 * Staging environment — deployed behind Cloudflare Access, never linked
 * publicly. Turn a flag on here first to see it live before it goes to prod.
 */
import { FeatureFlag } from '../app/core/config/feature-flags';

// A plain property annotation, not `as Record<FeatureFlag, boolean>` — a cast
// would silently allow a missing key. This form makes TS error if one is missing.
const featureFlags: Record<FeatureFlag, boolean> = {
  stagingDemo: true,
  navbarAuth: true,
  mapPage: true,
  eventListPage: true,
  myNightsPage: true,
  welcomePage: true,
  oauth2Callback: true,
  googleAuth: true,
  adminHomePage: true,
  createUnclaimedOrganizerPage: true,
  organizerRequestPage: true,
  accountPage: true,
  eventManagementPage: true,
  verifiedOrganizersPage: true,
  updateOrganizerPage: true,
  createEventPage: true,
  eventDetailsPage: true,
  createEventSeries: true,
  createVenuePage: true,
  venueListPage: true,
  updateVenuePage: true,
  venueDetailsPage: true,
  learnToDancePage: true,
  schoolListPage: true,
  socialPostsPage: true,
  seasonalThemes: true,
  dancerProfile: true,
  social: true,
  cityPicker: true,
  communitySubmissions: true,
};

export const environment = {
  production: false,
  apiUrl: 'https://api-staging.ballastasera.it',
  //apiUrl: 'http://localhost:8080',
  featureFlags,
  // Free key from https://carto.com/basemaps/apikey/ — 5M tile requests/month fair-use limit.
  cartoApiKey: 'cb1_3ie6_1_e078712b029a513ed802a563',
};
