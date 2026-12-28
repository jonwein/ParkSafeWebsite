// The iOS app's App Store listing

export const APP_STORE_ID = '6758868188';
/** Without a campaign, for structured data. Links people tap use appStoreLink. */
export const APP_STORE_URL = 'https://apps.apple.com/us/app/parksafe-nyc-street-parking/id6758868188';
export const APP_NAME = 'ParkSafe - NYC Street Parking';

/** Names our Apple developer account in campaign links; from App Store Connect, the same for every link */
const PROVIDER_TOKEN = '128359358';

/**
 * The campaign App Store Connect counts a page's downloads under (Analytics > Acquisition >
 * Campaigns). It shows a campaign only after 5 first-time downloads, so the pages few people
 * install from share one. Renaming a campaign starts its count again.
 */
export function appStoreCampaign(pathname: string): string {
  switch (pathname.replace(/\/+$/, '')) {
    case '':
      return 'web-home';
    case '/map':
      return 'web-map';
    case '/asp':
      return 'web-asp';
    case '/r':
      return 'web-invite';
    case '/car':
      return 'web-car';
    default:
      return 'web-other';
  }
}

/** The App Store link for the page at `pathname` */
export function appStoreLink(pathname: string): string {
  return `${APP_STORE_URL}?${campaignQuery(pathname)}`;
}

/** The apple-itunes-app meta tag's content for the page at `pathname` */
export function smartBannerContent(pathname: string): string {
  return `app-id=${APP_STORE_ID}, affiliate-data=${campaignQuery(pathname)}`;
}

function campaignQuery(pathname: string): string {
  return `pt=${PROVIDER_TOKEN}&ct=${appStoreCampaign(pathname)}&mt=8`;
}

export interface AppStoreRating {
  value: number;
  count: number;
}

/** The app's App Store rating, fetched when the site is built; undefined if unavailable */
export async function fetchAppStoreRating(): Promise<AppStoreRating | undefined> {
  try {
    const response = await fetch(`https://itunes.apple.com/lookup?id=${APP_STORE_ID}&country=us`, {
      signal: AbortSignal.timeout(5000),
    });
    const app = (await response.json()).results?.[0];
    if (!app?.userRatingCount || !app.averageUserRating) return undefined;
    return { value: Math.round(app.averageUserRating * 10) / 10, count: app.userRatingCount };
  } catch {
    return undefined;
  }
}
