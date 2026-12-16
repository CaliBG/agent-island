import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ordersUrl, sandboxProduct } from './creem-store.mjs';

const supportEmail = 'support@caliyang.cn';
const support = `<a href="mailto:${supportEmail}">${supportEmail}</a>`;

const storePages = checkout => [
  {
    path: 'pricing',
    title: 'Pricing & support',
    description: 'AISLAND early-bird pricing, delivery and customer support.',
    body: `<h2>Early bird · $10 USD</h2>
      <p>Buy AISLAND once for Mac, Windows and Android. All future AISLAND updates are included.</p>
      ${checkout ? `<p><a href="${checkout}">Buy lifetime access · $10 ↗</a></p>` : `<p>The current preview is free. Paid access opens after store approval.</p>
      <p><a href="../#download">Download the free preview ↗</a></p>`}
      <h2>How delivery works</h2>
      ${checkout ? `<p>Creem processes your purchase. Checkout shows your final total and available payment methods. Open the order in your receipt email to download AISLAND for Apple silicon Macs or Windows x64. On first launch, enter your purchase email and the activation code sent to it. To return later, <a href="${ordersUrl}">sign in to your Creem orders</a> using the email you used at checkout.</p>` : `<p>At launch, Creem will process your payment as the merchant of record. Open the order link in your receipt email to download the installers. The checkout shows the final total and the payment methods available to you.</p>
      <details><summary>Try the test checkout</summary><p>This sandbox order uses test payment details and delivers a sample ZIP. No money is collected. <a href="https://www.creem.io/test/payment/${sandboxProduct}" rel="nofollow">Open Creem test checkout ↗</a></p></details>`}
      <h2 id="contact">Contact support</h2>
      <p>For installation help, order questions or feedback, email ${support}. For help with a purchase, include your order number.</p>`,
  },
  {
    path: 'privacy',
    title: 'Privacy policy',
    description: 'How AISLAND handles local agent activity, optional mobile sync, orders and support emails.',
    body: `<h2>Agent activity</h2>
      <p>AISLAND reads activity from agents you connect. The desktop app stores session information on your computer. You can manage session records in the app. <a href="../docs/#privacy">See local storage and retention details</a>.</p>
      <h2>Mobile sync</h2>
      <p>If you enable phone sync, your paired devices encrypt task summaries and instructions before sending them through the relay. The relay uses connection identifiers to deliver them. Each connected agent also operates under its own privacy policy.</p>
      <h2>Website and orders</h2>
      <p>Our website hosts receive the network information needed to serve pages and downloads, including your IP address. Creem processes checkout information, including the buyer email, payment details and order information. We use purchase records to deliver downloads, help with receipts and resolve refund requests. <a href="https://www.creem.io/privacy">Creem’s privacy policy</a>.</p>
      ${checkout ? '<h2>Desktop activation</h2><p>When you request activation, our Cloudflare service checks your purchase with Creem and uses Resend to email you a one-time code. The service associates a device credential with your order to restore access and check refunds. The desktop app stores a signed receipt so you can work offline.</p>' : ''}
      <h2>Contact and requests</h2>
      <p>We use your email address and the information you send to handle your request. If you choose to support the project and request follow-up, we use your email to thank you and invite feedback. You can ask us to stop contacting you, or ask about access, correction or deletion of your information, at ${support}. We may need to keep transaction records required by law.</p>`,
  },
  {
    path: 'terms',
    title: 'Terms of service',
    description: 'The terms for using AISLAND and purchasing early-bird access.',
    body: `<h2>Using AISLAND</h2>
      <p>AISLAND displays progress for connected agents and lets you continue supported tasks. Use it with devices, agents and accounts you are authorized to control. Agent subscriptions and third-party services are managed separately.</p>
      <h2>Early-bird access</h2>
      <p>The early-bird offer is a one-time purchase of $10 USD and includes all future AISLAND updates. Check the <a href="../docs/#install">installation guide</a> for supported platforms and requirements. ${checkout ? `Download the installers from <a href="${ordersUrl}">your Creem order</a>.` : 'The currently published preview is free.'}</p>
      <h2>Payments and delivery</h2>
      <p>${checkout ? 'Creem processes purchases' : 'When sales open, Creem will process purchases'} as the merchant of record. Your receipt email provides access to your order and downloads. The <a href="https://www.creem.io/buyer-terms">Creem buyer terms</a> and our <a href="../refunds/">refund policy</a> apply to purchases.</p>
      <h2>Questions</h2><p>For product or order support, contact ${support}.</p>`,
  },
  {
    path: 'refunds',
    title: 'Refund policy',
    description: 'When an AISLAND purchase qualifies for a refund and how to request one.',
    body: `<h2>Duplicate charges and delivery problems</h2>
      <p>If the same purchase was charged twice, we will refund the duplicate charge. If you paid and cannot obtain your installers, contact us so we can restore access. If we cannot deliver your purchase, we will arrange a refund.</p>
      <p>Change-of-mind purchases are generally final. This policy preserves all mandatory consumer rights, including any cancellation or refund rights that apply where you live.</p>
      <h2>Request a refund</h2>
      <p>Email ${support} with the email used at checkout, your Creem order number and a short description of what happened. Please omit payment card details.</p>
      <p>Approved refunds are processed through Creem to the original payment method. The time to appear on your statement depends on the payment provider.</p>`,
  },
];

export async function writeStorePages(directory, checkout) {
  const pages = storePages(checkout);
  for (const page of pages) {
    const nav = pages.map(({ path, title }) =>
      `<a href="../${path}/"${path === page.path ? ' aria-current="page"' : ''}>${title}</a>`
    ).join('\n');
    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${page.description}">
  <meta name="theme-color" content="#08090b">
  <title>${page.title} — AISLAND</title>
  <link rel="canonical" href="https://aisland.caliyang.cn/${page.path}/">
  <link rel="icon" type="image/png" sizes="32x32" href="../assets/favicon-32.png?v=ink1">
  <link rel="icon" type="image/svg+xml" sizes="any" href="../assets/icon.svg?v=ink1">
  <link rel="apple-touch-icon" sizes="180x180" href="../assets/apple-touch-icon.png?v=ink1">
  <link rel="stylesheet" href="../marketing.css">
  <link rel="stylesheet" href="../docs.css">
  <link rel="stylesheet" href="../night.css">
</head>
<body class="landing">
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="header"><div class="header-inner container">
    <a class="brand" href="../"><img src="../assets/wordmark.svg" width="138" height="29" alt="AISLAND home"></a>
    <a class="nav-download" href="../#download">${checkout ? 'Get AISLAND' : 'Download preview'} ↗</a>
  </div></header>
  <div class="container docs-layout">
    <nav class="docs-sidebar" aria-label="Customer information">${nav}</nav>
    <main class="docs-content" id="main"><h1>${page.title}</h1>${page.body}</main>
  </div>
</body>
</html>\n`;
    await mkdir(join(directory, page.path), { recursive: true });
    await writeFile(join(directory, page.path, 'index.html'), html);
  }
}
