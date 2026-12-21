// Only an explicit version check can reach this route. Other assets stay static.
// Keep the known public release until Apple lists the submitted build. Do not
// accept a filename, a checksum or a download URL from the lookup response.
const from = /^[a-f0-9]{64}  AISLAND-Mobile-0\.2\.21-iphone\.ipa$/m;
const submitted = 'f33aada5508fe94cca44bbbd7255a3666cff35f8b253193526f79b350edfe700  AISLAND-Mobile-0.2.23-iphone.ipa';
const appId = 6837668505;
const version = '0.2.23';

// Read the visible first release on the public product page. Older entries,
// draft notes and embedded JavaScript are not evidence of availability.
function listing(html) {
  if (!/<title[^>]*>[^<]*AISLAND: Agent Island App - App Store<\/title>/i.test(html)) return null;
  const history = /<h[12]\b[^>]*>\s*Version History\s*<\/h[12]>/i.exec(html);
  if (!history) return null;
  const start = history.index + history[0].length;
  const first = html.slice(start, start + 24000).match(/<ul\b[^>]*>\s*<li\b[^>]*>([\s\S]*?)<\/li>/i);
  const row = first?.[1].match(/<span\b[^>]*>\s*(\d+\.\d+\.\d+)\s*<\/span>\s*<time\b[^>]*\bdatetime="(\d{4}-\d{2}-\d{2})(?:T[^"]*)?"/i);
  if (!row) return null;
  const published = Date.parse(row[2] + 'T00:00:00Z');
  if (!Number.isFinite(published) || published > Date.now()) return null;
  return row[1] === version ? new Date(published).toISOString() : '';
}

async function releaseDate(request, cache, lookup, waitUntil) {
  const key = new URL('/.app-store/' + appId + '/' + version, request.url).href;
  const hit = await cache.match(key).catch(() => undefined);
  if (hit) return hit.text();

  const url = 'https://apps.apple.com/us/app/aisland-agent-island/id' + appId;
  const ctl = new AbortController();
  const timeout = setTimeout(() => ctl.abort(), 3000);
  try {
    // Fixed official URL and headers only. Never forward the visitor's request.
    const response = await lookup(url, {
      headers:{'User-Agent':'AISLAND/1.0 (+https://aisland.caliyang.cn/)','Accept':'text/html'},
      signal:ctl.signal, redirect:'manual',
    });
    if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) return null;
    const date = listing(await response.text());
    if (date === null) return null;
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
