import { describe, expect, it } from 'vitest';
import { APP_STORE_ID, APP_STORE_URL, appStoreCampaign, appStoreLink, smartBannerContent } from './app';

describe('App Store campaigns', () => {
  it('names each page, with or without the trailing slash', () => {
    const names = ['/', '/map/', '/map', '/asp/', '/r', '/r/', '/car', '/car/'].map(appStoreCampaign);
    expect(names).toEqual([
      'web-home', 'web-map', 'web-map', 'web-asp', 'web-invite', 'web-invite', 'web-car', 'web-car',
    ]);
  });

  it('groups the pages few people install from', () => {
    for (const path of ['/privacy/', '/terms/', '/support/', '/404/', '/new-page/']) {
      expect(appStoreCampaign(path)).toBe('web-other');
    }
  });

  // App Store Connect counts nothing without both the provider and the campaign
  it('tags the link and the banner alike', () => {
    const query = /^pt=\d+&ct=web-asp&mt=8$/;
    const [url, linkQuery] = appStoreLink('/asp/').split('?');
    expect(url).toBe(APP_STORE_URL);
    expect(linkQuery).toMatch(query);

    const [id, bannerQuery] = smartBannerContent('/asp/').split(', affiliate-data=');
    expect(id).toBe(`app-id=${APP_STORE_ID}`);
    expect(bannerQuery).toMatch(query);
  });
});
