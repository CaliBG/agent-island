// Only an explicit version check can reach this route. Other assets stay static.
// Keep the known public release until Apple lists the submitted build. Do not
// accept a filename, a checksum or a download URL from the lookup response.
const from = /^[a-f0-9]{64}  AISLAND-Mobile-0\.2\.21-iphone\.ipa$/m;
const submitted = 'f33aada5508fe94cca44bbbd7255a3666cff35f8b253193526f79b350edfe700  AISLAND-Mobile-0.2.23-iphone.ipa';
const appId = 6837668505;
const version = '0.2.23';

async function releaseDate(request, cache, lookup, waitUntil) {
  const key = new URL('/.app-store/' + appId + '/' + version, request.url).href;
  const hit = await cache.match(key).catch(() => undefined);
  if (hit) return hit.text();

  // Only send a public app ID and storefront to Apple, never the caller's
  // request, address, account information or app credentials.
  const bucket = Math.floor(Date.now() / 600000);
  const url = 'https://itunes.apple.com/lookup?id=' + appId + '&country=us&_=' + bucket;
  const ctl = new AbortController();
  const timeout = setTimeout(() => ctl.abort(), 2400);
  try {
    const response = await lookup(url, {signal:ctl.signal, redirect:'manual'});
    if (!response.ok) return null;
    const data = await response.json();
    if (data.resultCount !== 1 || data.results?.length !== 1) return null;
    const app = data.results[0];
    if (app.trackId !== appId || app.bundleId !== 'app.agentisland.mobile') return null;
    const released = Date.parse(app.currentVersionReleaseDate);
    const date = app.version === version && released > 0 && released <= Date.now()
      ? new Date(released).toISOString() : '';
    // Cache Apple's public answer only. The order files always come from
    // the active deployment, even when an earlier response was cached.
    const ttl = date ? 86400 : 600;
    waitUntil(cache.put(key, new Response(date, {
      headers:{'Cache-Control':'public, max-age=' + ttl},
    })).catch(() => {}));
    return date;
  } finally {
    clearTimeout(timeout);
  }
}

export async function serveIndex(context, cache, lookup) {
  const {request, env} = context;
  if (!['GET', 'HEAD'].includes(request.method)) return context.next();
  const asset = await env.ASSETS.fetch(new URL('/download-checksums.txt', request.url));
  if (!asset.ok) return asset;
  let body = await asset.text();
  let source = 'static';
  if (from.test(body)) {
    const date = await releaseDate(request, cache, lookup, task => context.waitUntil(task)).catch(() => null);
    source = date === null ? 'fallback' : 'pending';
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(date)) {
      source = 'published';
      body = body.replace(from, '# App Store release ' + date + '\n' + submitted);
    }
  }
  return new Response(request.method === 'HEAD' ? null : body, {headers:{
    'Content-Type':'text/plain; charset=utf-8',
    'Cache-Control':'no-store',
    'Access-Control-Allow-Origin':'*',
    'X-Content-Type-Options':'nosniff',
    'X-AISLAND-Store':source,
  }});
}

export function onRequest(context) {
  return serveIndex(context, caches.default, fetch);
}
