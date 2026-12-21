import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const ordersUrl = 'https://www.creem.io/my-orders/login';
export const sandboxProduct = 'prod_7SLLY1St8SpVLXLvvjizEj';

export function liveCheckout(value = '') {
  const input = value.trim();
  if (!input) return null;
  const match = /^(?:https:\/\/(?:www\.)?creem\.io\/(?:product|payment)\/)?(prod_[A-Za-z0-9]+)\/?$/.exec(input);
  if (!match || match[1] === sandboxProduct) {
    throw new Error('AISLAND_CREEM_LIVE_CHECKOUT must be a live Creem product ID or its official Creem product link. Sandbox links cannot enable sales.');
  }
  return `https://www.creem.io/product/${match[1]}`;
}

export function windowsInstaller(storeId = '') {
  const id = storeId.trim().toUpperCase();
  if (!id) return null;
  if (!/^[A-Z0-9]{12}$/.test(id)) throw Error('Expected the 12-character Partner Center Store ID.');
  return 'https://get.microsoft.com/installer/download/' + id + '?referrer=appbadge&amp;source=aisland.caliyang.cn';
}

// Only the three files attached to the current Creem product belong here.
// In particular, never take an installer version from the historical previews.
export function orderReleases(checksums) {
  const rows = checksums.trim().split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (rows.length !== 3) throw new Error('Expected one Mac, Windows and Android installer each.');
  function version(pattern, platform) {
    const match = rows.map(line => pattern.exec(line)).filter(Boolean);
    if (match.length !== 1) throw new Error('Expected one valid ' + platform + ' checksum.');
    return match[0][1];
  }
  const mac = version(/^[a-f0-9]{64}\s+Agent-Island-(\d+\.\d+\.\d+)-mac-arm64\.dmg$/, 'Mac');
  const windows = version(/^[a-f0-9]{64}\s+Agent-Island-(\d+\.\d+\.\d+)-win-x64\.exe$/, 'Windows');
  const android = version(/^[a-f0-9]{64}\s+AISLAND-Mobile-(\d+\.\d+\.\d+)-android\.apk$/, 'Android');
  const desktop = mac === windows ? `Mac and Windows ${mac}` : `Mac ${mac}, Windows ${windows}`;
  return {mac, windows, android, desktop};
}

export async function buildStorefront(directory, checkout, storeId = '') {
  const installer = windowsInstaller(storeId);
  const active = checkout ? await readFile(new URL('./paid-download-checksums.txt', import.meta.url), 'utf8') : '';
  const versions = checkout ? orderReleases(active) : {};
  if (checkout) {
    const path = join(directory, 'download-checksums.txt');
    const source = await readFile(path, 'utf8');
    const ios = source.match(/^([a-f0-9]{64}\s+AISLAND-Mobile-\d+\.\d+\.\d+-iphone\.ipa)$/gm);
    if (ios?.length !== 1) throw new Error('Expected one published App Store version.');
    const archive = source.split(/\r?\n/).filter(line => line && !line.startsWith('#') && line !== ios[0]);
    await writeFile(path, [
      '# Current installers from your original Creem order',
      active.trim(),
      '',
      '# iOS version check only. Local App Store export. Install from https://apps.apple.com/app/id6837668505',
      ios[0],
      '',
      '# Earlier previews and separate tools. Use the installers above for updates.',
      ...archive,
      '',
    ].join('\n'));
  }
  const sections = {
    hero: `<div class="hero-actions"><span data-hover-button data-variant="light"><a class="button-fallback" href="${checkout}">Get AISLAND · $10</a></span><span data-hover-button><a class="button-fallback secondary" href="${ordersUrl}">My downloads</a></span></div>`,
    downloads: `<article class="access-panel">
          <h3>Lifetime access</h3>
          <p>One early-bird purchase covers Mac, Windows and Android, including every future update.</p>
          <div class="access-actions">
            <span data-hover-button data-variant="light"><a class="button-fallback" href="${checkout}">Buy AISLAND · $10</a></span>
            ${installer ? `<span data-hover-button><a class="button-fallback secondary" href="${installer}">Install for Windows</a></span>` : ''}
          </div>
        </article>
        <article class="access-panel">
          <h3>Already purchased?</h3>
          <p>Sign in with your purchase email for ${versions.desktop} or Android ${versions.android}. Updates are included.</p>
          <div class="access-actions">
            <span data-hover-button><a class="button-fallback secondary" href="${ordersUrl}">Open my Creem order</a></span>
          </div>
        </article>
        <nav class="access-help" aria-label="Customer links">
          <a href="./docs/#install">Installation guide</a><a href="https://apps.apple.com/app/id6837668505">iPhone &amp; iPad</a><a href="./mobile/">Mobile web &amp; HarmonyOS</a><a href="https://aisland.caliyang.cn/download-checksums.txt">Verify downloads</a><a href="./pricing/">Pricing &amp; support</a>
        </nav>`,
    docsIntro: `After <a href="${checkout}">purchasing lifetime access</a>, open the order in your Creem receipt email and download the file for your platform.`,
    macInstall: `Sign in to <a href="${ordersUrl}">your Creem orders</a> with your checkout email. Download the Apple silicon Mac installer (${versions.mac}), open it and move AISLAND to Applications.`,
    windowsInstall: `From <a href="${ordersUrl}">your Creem order</a>, download the Windows x64 installer (${versions.windows}) and follow the prompts.`,
    verify: 'The Mac installer is Developer ID signed and notarized by Apple. The Windows x64 installer is unsigned and may trigger a SmartScreen warning. On first launch, connect to the internet and activate with your purchase email and the code sent to it. After activation, you can use AISLAND offline on this computer. A fresh installation can be activated again using the same purchase.',
    androidInstall: `Download the Android ${versions.android} APK from <a href="${ordersUrl}">your Creem order</a> using your purchase email.`,
    updateHelp: `<h3 id="updates">Update an existing installation</h3>
<p>In AISLAND 0.3.115 or later, open <strong>Settings → General → Check for updates</strong>. Earlier versions may prompt you on launch. On Mac, accept the in-app update. ${installer ? 'On Windows, check for updates in Microsoft Store.' : 'On Windows, choose <strong>Download update</strong> to open your order.'}</p>
<p><a href="${ordersUrl}">Sign in to your original Creem order</a> with your purchase email for the latest Mac, Windows or Android installer. Your lifetime purchase includes updates. On iPhone and iPad, use the <a href="https://apps.apple.com/app/id6837668505">App Store</a>. On HarmonyOS, reopen <a href="../mobile/">AISLAND mobile web</a>.</p>`,
    docsFooter: `AISLAND · <a href="../">Back to website</a> · <a href="../pricing/#contact">Contact support</a> · <a href="${ordersUrl}">My downloads</a>`,
  };
  if (installer && checkout) {
    const button = `<span data-hover-button><a class="button-fallback secondary" href="${installer}">Install for Windows</a></span>`;
    sections.hero = `<div class="hero-actions"><span data-hover-button data-variant="light"><a class="button-fallback" href="${checkout}">Get AISLAND · $10</a></span>${button}</div>`;
    sections.windowsInstall = `<a href="${installer}">Install AISLAND from Microsoft</a>. Open the app and enter your Creem checkout email and the code sent to it. Your lifetime purchase works offline after activation.`;
    sections.verify = 'Use the Microsoft Store installer linked here for Windows. For Mac, use the installer in your Creem order.';
  }
  for (const filename of ['index.html', 'docs/index.html']) {
    const path = join(directory, filename);
    const source = await readFile(path, 'utf8');
    const html = source.replace(/<!--store:(\w+)-->([\s\S]*?)<!--\/store-->/g, (_, name, preview) => {
      if (!Object.hasOwn(sections, name)) throw new Error(`Unknown store section: ${name}`);
      return checkout ? sections[name] : preview;
    });
    await writeFile(path, html);
  }
}
