// Display the prepared release notes only after the same index used by the
// mobile apps confirms App Store availability. The main site and the static
// mirror intentionally read the same public index. No account data is sent.
const journal = document.getElementById('changelog');
const history = document.querySelector('.docs-content #desktop-115');
const target = journal || history;

function addNote(first, html, date, month) {
  const fragment = document.createElement('template');
  // Markup is authored here. The only value read from the network is the date.
  fragment.innerHTML = html;
  const time = fragment.content.querySelector('time');
  time.dateTime = new Date(date.getTime() + 8*3600000).toISOString().slice(0, 10);
  time.textContent = date.toLocaleDateString('en-US', {month, day:'numeric', year:'numeric', timeZone:'Asia/Taipei'});
  first.before(fragment.content);
}

async function showPublishedNotes() {
  const response = await fetch('https://aisland.caliyang.cn/download-checksums.txt', {
    credentials:'omit', cache:'no-store', referrerPolicy:'no-referrer', signal:AbortSignal.timeout(7000),
  });
  if (!response.ok) return;
  const match = (await response.text()).match(/^# App Store release (\S+)\n[a-f0-9]{64}  AISLAND-Mobile-0\.2\.23-iphone\.ipa$/m);
  if (!match) return;
  const date = new Date(match[1]);
  if (!Number.isFinite(date.getTime()) || date.getTime() > Date.now()) return;
  if (journal) {
    addNote(journal.querySelector('.journal-entry'), `<article class="journal-entry">
    <div class="journal-meta">
    <time></time>
    <span>0.2.23 · iPhone &amp; iPad</span>
    </div>
    <div class="journal-copy">
    <h4>See when your instruction reaches your agent</h4>
    <ul>
    <li>Return to your workspace as AISLAND reconnects during launch.</li>
    <li>Follow each instruction through delivery, its place in line and the start of work.</li>
    </ul>
    </div>
    </article>`, date, 'short');
  } else {
    addNote(history, `<section id="ios-223">
    <h2>0.2.23 · See when your instruction reaches your agent</h2>
    <p><time></time> · iPhone and iPad</p>
    <p><strong>Keep track of delivery.</strong> The AISLAND mark appears while your device connects or sends a follow-up. See your position in the queue, then watch the running indicator take over when your agent starts.</p>
    <p><strong>Pick up where you left off.</strong> Check delivery before you send again after a lost connection. Withdraw a queued instruction without interrupting the current task.</p>
    <p><strong>Reconnect on launch.</strong> AISLAND starts reconnecting during the opening animation and fades into your workspace. Short operations skip the loading icon. Reduce Motion keeps it still. <a href="https://apps.apple.com/app/id6837668505">Update from the App Store</a>.</p>
    </section>`, date, 'long');
    document.querySelector('.docs-sidebar a[href="#desktop-115"]').insertAdjacentHTML('beforebegin',
      '<a href="#ios-223">0.2.23 · iPhone &amp; iPad</a>');
    if (location.hash === '#ios-223') document.getElementById('ios-223').scrollIntoView();
  }
}

if (target && !document.getElementById('ios-223') && !journal?.textContent.includes('0.2.23 · iPhone')) {
  const run = () => showPublishedNotes().catch(() => { /* Keep the published static history. */ });
  if (journal && typeof IntersectionObserver !== 'undefined') {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      run();
    }, {rootMargin:'600px'});
    observer.observe(journal);
  } else {
    run();
  }
}
