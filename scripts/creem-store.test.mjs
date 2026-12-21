import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { buildStorefront, liveCheckout, windowsInstaller, ordersUrl, sandboxProduct, orderReleases } from './creem-store.mjs';
import { writeStorePages } from './store-pages.mjs';
import { serveIndex } from '../functions/download-checksums.txt.js';

test('only an explicit production checkout or product ID can switch the site to paid', () => {
  const product = 'prod_123456789AbCdEf';
  const url = `https://www.creem.io/product/${product}`;
  assert.equal(liveCheckout(), null);
  assert.equal(liveCheckout('   '), null);
  for (const value of [product, url, url.replace('www.', ''), url.replace('/product/', '/payment/')]) assert.equal(liveCheckout(value), url);
  for (const value of [
    sandboxProduct, `https://www.creem.io/payment/${sandboxProduct}`, url.replace('/product/', '/test/product/'),
    url.replace('www.', 'test.'), url.replace('https:', 'http:'), url.replace('creem.io', 'creem.io.example.com'),
    url + '?test=1', 'true', 'prod_', 'prod_abc" onfocus="',
  ]) assert.throws(() => liveCheckout(value), /must be a live Creem product/);
});
test('installer labels follow independent releases and reject missing or mixed files', () => {
  const files = ['Agent-Island-0.3.110-mac-arm64.dmg', 'Agent-Island-0.3.111-win-x64.exe',
    'AISLAND-Mobile-0.2.19-android.apk'].map(name => 'a'.repeat(64) + '  ' + name);
  const list = files.join('\n');
  assert.deepEqual(orderReleases(list), {mac:'0.3.110', windows:'0.3.111', android:'0.2.19', desktop:'Mac 0.3.110, Windows 0.3.111'});
  assert.equal(orderReleases(list.replace('111', '110')).desktop, 'Mac and Windows 0.3.110');
  for (const bad of [files.slice(0,2).join('\n'), list + '\n' + files[0], list.slice(1),
    list.replace(files[1], files[0]), list.replace('0.2.19', '0.2.19-beta')]) {
    assert.throws(() => orderReleases(bad));
  }
});

for (const storefront of ['preview', 'paid']) {
  test(`${storefront} pages deliver through the matching channel`, async t => {
    const dir = await mkdtemp(join(tmpdir(), 'aisland-store-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    await mkdir(join(dir, 'docs'));
    for (const file of ['index.html', 'docs/index.html', 'download-checksums.txt']) await cp(join('public', file), join(dir, file));
    const checkout = storefront === 'paid' ? liveCheckout('prod_123456789AbCdEf') : null;
    await buildStorefront(dir, checkout);
    await writeStorePages(dir, checkout);
    const html = await Promise.all(['index.html', 'docs/index.html', 'pricing/index.html', 'terms/index.html',
      'privacy/index.html', 'refunds/index.html'].map(file => readFile(join(dir, file), 'utf8')));
    const [home, docs, pricing, terms] = html;
    const all = html.join('\n');
    assert.doesNotMatch(all, /<!--\/?store|workers\.dev\/(buy|library|support)|lifetime code/i);
    if (checkout) {
      for (const page of [home, docs, pricing]) {
        assert.ok(page.includes(checkout));
        assert.ok(page.includes(ordersUrl));
      }
      assert.ok(terms.includes(ordersUrl));
      const current = (await readFile('scripts/paid-download-checksums.txt', 'utf8')).trim();
      const index = await readFile(join(dir, 'download-checksums.txt'), 'utf8');
      const versions = orderReleases(current);
      assert.ok(home.includes(versions.desktop + ' or Android ' + versions.android));
      assert.ok(docs.includes('Mac installer (' + versions.mac + ')'));
      assert.ok(docs.includes('Windows x64 installer (' + versions.windows + ')'));
      assert.ok(docs.includes('Android ' + versions.android + ' APK'));
      assert.ok(home.includes('href="https://aisland.caliyang.cn/download-checksums.txt"'));
      assert.equal(index.split('\n').slice(1, 4).join('\n'), current);
      assert.equal(index.match(/-iphone\.ipa/g)?.length, 1);
      assert.ok(index.indexOf('-iphone.ipa') < index.indexOf('Earlier previews'));
      assert.ok(index.includes('Agent-Island-0.3.75-mac-arm64.dmg'));
      assert.doesNotMatch(all, /\/test\/payment\/|preview is free|when sales open|download preview|preview release|href="[^"]*\.(dmg|apk|exe)"/i);
    } else {
      for (const extension of ['.dmg"', '.exe"', '.apk"']) assert.ok(home.includes(extension));
      assert.match(docs, /For preview release/);
      assert.match(pricing, /test\/payment/);
      assert.match(terms, /currently published preview is free/);
      assert.doesNotMatch(all, /creem\.io\/(?:payment|product)\/|creem\.io\/my-orders\/login/);
    }
  });
}

test('published Store ID routes Windows installations to Microsoft without changing paid checkout', async t => {
  assert.equal(windowsInstaller(), null);
  assert.throws(() => windowsInstaller('https://untrusted.example/setup.exe'));
  const dir = await mkdtemp(join(tmpdir(), 'aisland-msix-site-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(join(dir, 'docs'));
  for (const file of ['index.html', 'docs/index.html', 'download-checksums.txt']) await cp(join('public', file), join(dir, file));
  const checkout = liveCheckout('prod_123456789AbCdEf');
  await buildStorefront(dir, checkout, '9ABCDEFGHIJK');
  for (const file of ['index.html', 'docs/index.html']) {
    const html = await readFile(join(dir, file), 'utf8');
    assert.ok(html.includes(windowsInstaller('9ABCDEFGHIJK')));
    assert.ok(html.includes(checkout));
    assert.doesNotMatch(html, /href="[^"]*\.exe"/i);
  }
});
const iosPrevious = 'a'.repeat(64) + '  AISLAND-Mobile-0.2.21-iphone.ipa';
const order = 'b'.repeat(64) + '  Agent-Island-0.3.115-win-x64.exe';
const published = {name:'AISLAND: Agent Island', version:'0.2.23', date:'2026-01-01'};
function apple({name,version,date}) {
  return new Response(`<title>‎${name} App - App Store</title>
    <h1 data-testid="content-modal-title">Version History</h1>
    <div><ul><li><div><p>Update</p><div class="metadata">
      <span class="label">${version}</span> <time datetime="${date}" class="date">1d ago</time>
    </div></div></li>
    <li><span>0.2.23</span><time datetime="2026-01-01">2d ago</time></li></ul></div>`,
    {headers:{'Content-Type':'text/html; charset=utf-8'}});
}

function fixture() {
  const entries = new Map();
  const cache = {async match(key){return entries.get(key)?.clone();}, async put(key, value){entries.set(key, value);}};
  return async (lookup, index = order + '\n' + iosPrevious, method = 'GET') => {
    const context = {
      request: new Request('https://aisland.caliyang.cn/download-checksums.txt?cache=1', {method,headers:{'X-Example':'never-forward'}}),
      env: { ASSETS:{async fetch(url) {
        assert.equal(url.href, 'https://aisland.caliyang.cn/download-checksums.txt');
        return new Response(index);
      }}},
      waitUntil(promise){return promise;},
    };
    const response = await serveIndex(context, cache, lookup);
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    return response.text();
  };
}

test('pending, failed and unrelated Apple lookups keep the existing releases', async () => {
  for (const lookup of [
    () => { throw new Error('offline'); }, () => new Response('invalid'), () => new Response(null, {status:429}),
    () => Response.json({resultCount:0, results:[]}),
    ...[{version:'0.2.21'}, {version:'9.9.9'}, {name:'Other App'}, {version:'0.2.23 beta'},
        {date:'invalid'}, {date:'2099-01-01'}]
      .map(change => () => apple({...published, ...change})),
  ]) {
    assert.equal(await fixture()(lookup), order + '\n' + iosPrevious);
  }
});

test('only a verified App Store listing changes iOS and the other files stay current', async () => {
  const request = fixture();
  let calls = 0;
  const result = await request((url, options) => {
    calls++;
    assert.equal(url,'https://apps.apple.com/us/app/aisland-agent-island/id6837668505');
    assert.deepEqual(Object.keys(options.headers).sort(), ['Accept','User-Agent']);
    assert.equal(options.redirect, 'manual');
    return apple(published);
  });
  assert.equal(calls, 1);
  assert.ok(result.startsWith(order + '\n# App Store release 2026-01-01T00:00:00.000Z\n'));
  assert.match(result, /[a-f0-9]{64}  AISLAND-Mobile-0\.2\.23-iphone\.ipa$/);
  assert.ok(!result.includes(iosPrevious));
  const nextOrder = order.replace('115', '116');
  const cached = await request(() => {calls++;return apple(published);},nextOrder+'\n'+iosPrevious);
  assert.equal(cached,result.replace(order,nextOrder));
  assert.equal(calls,1);
  const newer = iosPrevious.replace('0.2.21','0.2.24');
  assert.equal(await request(() => {calls++;return apple(published);}, newer),newer);
  assert.equal(calls,1);
  assert.equal(await request(() => apple(published), iosPrevious, 'HEAD'),'');
});
