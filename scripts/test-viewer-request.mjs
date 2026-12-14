// Runs the CloudFront viewer-request function from infra/site.yml against sample requests.
// Usage: npm run test:edge
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const template = readFileSync(new URL('../infra/site.yml', import.meta.url), 'utf8').split('\n');
const start = template.findIndex((line) => line.trim() === 'FunctionCode: |');
assert.notEqual(start, -1, 'FunctionCode block not found in infra/site.yml');

// The block scalar runs until the first non-blank line indented no deeper than its key
const keyIndent = template[start].search(/\S/);
const body = [];
for (const line of template.slice(start + 1)) {
  if (line.trim() !== '' && line.search(/\S/) <= keyIndent) break;
  body.push(line);
}
const handler = new Function(`${body.join('\n')}\nreturn handler;`)();

function request(host, uri, querystring = {}) {
  return { request: { uri, querystring, headers: host ? { host: { value: host } } : {} } };
}

const rewrites = [
  ['/', '/index.html'],
  ['/privacy', '/privacy/index.html'],
  ['/privacy/', '/privacy/index.html'],
  ['/terms', '/terms/index.html'],
  ['/support/', '/support/index.html'],
  ['/app-ads.txt', '/app-ads.txt'],
  ['/404.html', '/404.html'],
  ['/_astro/page.A1b2C3.css', '/_astro/page.A1b2C3.css'],
  ['/r', '/r/index.html'],
  ['/car', '/car/index.html'],
  // Apple reads this to verify invite links; it has no extension but is a file, not a page
  ['/.well-known/apple-app-site-association', '/.well-known/apple-app-site-association'],
];
for (const [uri, expected] of rewrites) {
  assert.equal(handler(request('parksafeapp.com', uri)).uri, expected, uri);
  // The *.cloudfront.net test domain is served the same way, without a redirect
  assert.equal(handler(request('d111111abcdef8.cloudfront.net', uri)).uri, expected, uri);
}

const redirect = handler(request('www.parksafeapp.com', '/privacy'));
assert.equal(redirect.statusCode, 301);
assert.equal(redirect.headers.location.value, 'https://parksafeapp.com/privacy');

const withQuery = handler(
  request('www.parksafeapp.com', '/', {
    utm_source: { value: 'ios' },
    tag: { value: 'a', multiValue: [{ value: 'a' }, { value: 'b' }] },
    flag: { value: '' },
  }),
);
assert.equal(withQuery.headers.location.value, 'https://parksafeapp.com/?utm_source=ios&tag=a&tag=b&flag');

assert.equal(handler(request(undefined, '/terms')).uri, '/terms/index.html', 'missing Host header');

// share.parksafeapp.com: shared cars, and the app-link file that lets only ParkSafe 2.5+ open them
const shareRewrites = [
  ['/car', '/car/index.html'],
  ['/car/', '/car/index.html'],
  ['/car/index.html', '/car/index.html'],
  ['/.well-known/apple-app-site-association', '/.well-known/apple-app-site-association-share'],
  // What the page loads
  ['/_astro/CarApp.A1b2C3.js', '/_astro/CarApp.A1b2C3.js'],
  ['/favicon.svg', '/favicon.svg'],
  ['/badges/app-store-black.svg', '/badges/app-store-black.svg'],
  ['/404.html', '/404.html'],
];
for (const [uri, expected] of shareRewrites) {
  const result = handler(request('share.parksafeapp.com', uri));
  assert.equal(result.statusCode, undefined, `share ${uri} redirected`);
  assert.equal(result.uri, expected, `share ${uri}`);
}

// The rest of the site lives on the main name
const shareRedirects = [
  ['/', 'https://parksafeapp.com/'],
  ['/map', 'https://parksafeapp.com/map'],
  ['/map/', 'https://parksafeapp.com/map/'],
  ['/r', 'https://parksafeapp.com/r'],
  ['/cars', 'https://parksafeapp.com/cars'],
];
for (const [uri, location] of shareRedirects) {
  const result = handler(request('share.parksafeapp.com', uri));
  assert.equal(result.statusCode, 301, `share ${uri}`);
  assert.equal(result.headers.location.value, location, `share ${uri}`);
}
const shareQuery = handler(request('share.parksafeapp.com', '/r', { c: { value: 'ABC123' } }));
assert.equal(shareQuery.headers.location.value, 'https://parksafeapp.com/r?c=ABC123');

const checks = rewrites.length * 2 + 3 + shareRewrites.length + shareRedirects.length + 1;
console.log(`viewer-request: ${checks} checks passed`);
