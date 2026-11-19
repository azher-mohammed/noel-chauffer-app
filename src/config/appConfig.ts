/**
 * Noel Chauffer customer app — configuration.
 *
 * BACKEND: the app talks to the SAME live backend as the website
 * (https://noelchauffer.com) and uses ONLY endpoints the web customer
 * client already uses. No endpoint here is invented, and nothing in
 * this file changes the backend.
 *
 * MINIMUM SUPPORTED VERSION: the backend serves NO version endpoint
 * today, so the minimum-supported version lives in THIS file until a
 * backend version endpoint exists. Do not add backend endpoints from
 * the app side. When a new app release ships, raise this value in a
 * later release to force older installs to update.
 *
 * STORE URLs: PLACEHOLDERS. The app has not been submitted to either
 * store, so there are no real store links yet. The strings below are
 * deliberately not URLs — the update screen treats anything that is
 * not an https:// URL as "not ready yet" and never presents it as a
 * real link. Replace them with the real App Store / Google Play
 * URLs only after the app is published.
 */

export const API_BASE_URL = 'https://noelchauffer.com';

export const APP_DISPLAY_NAME = 'Noel Chauffer';

export const MIN_SUPPORTED_VERSION = '1.0.0';

/** PLACEHOLDER — replace with the real App Store URL after publication. */
export const STORE_URL_IOS = 'TODO_STORE_URL_IOS';

/** PLACEHOLDER — replace with the real Google Play URL after publication. */
export const STORE_URL_ANDROID = 'TODO_STORE_URL_ANDROID';

/** True when a store URL is still a placeholder (not a real https link). */
export function isPlaceholderStoreUrl(url: string): boolean {
  return !url.startsWith('https://');
}
