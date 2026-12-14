// Checks that every URL the App Store listing, the iOS app and AdMob depend on still works,
// plus the web app's pages.
// Usage: npm run check:urls -- https://parksafeapp.com   (defaults to a local `npm run preview`)
import { readFileSync } from 'node:fs';

const base = (process.argv[2] ?? 'http://localhost:4321').replace(/\/$/, '');
const appAds = readFileSync(new URL('../public/app-ads.txt', import.meta.url), 'utf8');

const pages = ['/', '/privacy', '/privacy/', '/terms', '/terms/', '/support', '/support/', '/map/', '/asp/', '/car/'];
let failures = 0;

function report(ok, label, detail) {
  if (!ok) failures += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? `  (${detail})` : ''}`);
}

for (const path of pages) {
  const res = await fetch(base + path);
  const body = await res.text();
  const title = body.match(/<title>([^<]*)<\/title>/)?.[1];
  report(res.status === 200 && Boolean(title), path, `${res.status}, title: ${title ?? 'none'}`);
}

const ads = await fetch(`${base}/app-ads.txt`);
const adsBody = await ads.text();
report(ads.status === 200 && adsBody === appAds, '/app-ads.txt', `${ads.status}, ${adsBody === appAds ? 'matches' : 'differs from'} public/app-ads.txt`);

// Apple reads this to let the app open invite links (parksafeapp.com/r?c=CODE)
const aasa = await fetch(`${base}/.well-known/apple-app-site-association`);
const appIDs = aasa.status === 200 ? (await aasa.json().catch(() => ({})))?.applinks?.details?.[0]?.appIDs : undefined;
report(Array.isArray(appIDs) && appIDs.length > 0, '/.well-known/apple-app-site-association', `${aasa.status}, appIDs: ${appIDs ?? 'none'}`);

// The copy share.parksafeapp.com serves, for shared-car links (share.parksafeapp.com/car#...).
// Read by its own path here: only the share host's requests are rewritten to it.
const shareAasa = await fetch(`${base}/.well-known/apple-app-site-association-share`);
const shareDetails = shareAasa.status === 200 ? (await shareAasa.json().catch(() => ({})))?.applinks?.details?.[0] : undefined;
const carPaths = shareDetails?.components?.map((component) => component['/']);
report(
  Array.isArray(shareDetails?.appIDs) && Boolean(carPaths?.includes('/car')),
  '/.well-known/apple-app-site-association-share',
  `${shareAasa.status}, paths: ${carPaths ?? 'none'}`,
);

const robots = await fetch(`${base}/robots.txt`);
const robotsBody = await robots.text();
report(robots.status === 200 && robotsBody.includes('Sitemap:'), '/robots.txt', `${robots.status}`);

const sitemap = await fetch(`${base}/sitemap-index.xml`);
report(sitemap.status === 200 && (await sitemap.text()).includes('<sitemapindex'), '/sitemap-index.xml', `${sitemap.status}`);

const missing = await fetch(`${base}/no-such-page`);
report(missing.status === 404, '/no-such-page', `${missing.status}`);

if (failures) {
  console.log(`\n${failures} check(s) failed against ${base}`);
  process.exit(1);
}
console.log(`\nAll checks passed against ${base}`);
