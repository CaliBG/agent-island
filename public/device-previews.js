(() => {
  const hero = document.querySelector('.device-composition');
  const dialog = document.querySelector('.image-dialog');
  const preview = document.querySelector('#mobile .pairing-wave');
  const enlarged = dialog?.querySelector('.pairing-wave');
  if (!hero || !preview || !enlarged) return;

  // CSS backgrounds can otherwise arrive after the entrance has already ended.
  const mac = hero.querySelector('.hero-mac');
  const layers = Array.from(document.querySelectorAll('link[data-mac-layer]'), link => {
    const image = new Image();
    image.src = link.href;
    return image;
  });
  layers.push(mac.querySelector('.scene-window img'));
  Promise.allSettled(layers.map(image => image.decode())).then(() => mac.classList.add('is-ready'));

  // PairingHorizon from the iOS and mobile web clients, in iPhone 3× pixels.
  // Rasterize each glyph once, then draw only the visible preview at 24 fps.
  const glyphs = ' =+xX0S8#@';
  const colors = ['#355fff', '#f6f8ff', '#a5d8ff', '#38bdf8'];
  const cell = 33;
  const {width, height} = preview;
  const columns = Math.ceil(width / cell);
  const band = height * .32;
  const atlas = document.createElement('canvas');
  atlas.width = glyphs.length * cell;
  atlas.height = colors.length * cell;
  const brush = atlas.getContext('2d');
  if (!brush || !preview.getContext('2d') || !enlarged.getContext('2d')) return;
  brush.font = '500 28px ui-monospace, monospace';
  brush.textBaseline = 'middle';
  brush.textAlign = 'center';
  colors.forEach((color, row) => {
    brush.fillStyle = color;
    Array.from(glyphs).forEach((glyph, col) => {
      brush.fillText(glyph, (col + .5) * cell, (row + .53) * cell);
    });
  });

  function paint(canvas, time) {
    const context = canvas.getContext('2d');
    context.clearRect(0, 0, width, height);
    for (let x = 0; x < columns; ++x) {
      const u = x / columns;
      const center = height * .5 + band * (.42 * Math.sin(u*8 - time*.38) + .22 * Math.sin(u*15 + time*.29));
      const start = Math.max(0, Math.floor((center - band) / cell));
      const end = Math.ceil(Math.min(height, center + band) / cell);
      for (let y = start; y < end; ++y) {
        const seed = Math.imul(x+1, 73856093) ^ Math.imul(y+1, 19349663);
        if ((seed >>> 0) % 997 >= 818) continue;
        const v = ((y + .5)*cell - center) / band;
        const light = Math.pow(Math.max(0, 1 - Math.abs(v)), 1.2);
        const ripple = .5 + .5 * Math.sin(u*19 + v*5 - time*.85);
        const glyph = Math.round(light * (.58 + .42*ripple) * (glyphs.length-1));
        if (!glyph) continue;
        const color = Math.floor((u*.58 + ripple*.42)*colors.length);
        context.globalAlpha = light * .84;
        context.drawImage(atlas, glyph*cell, color*cell, cell, cell, x*cell, y*cell, cell, cell);
      }
    }
    context.globalAlpha = 1;
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const visible = new Set();
  let active = null;
  let phase = 0, last = 0, next = 0, frame = 0;

  function tick(now) {
    if (now >= next) {
      if (last) phase += Math.min(now - last, 100) / 1000;
      next = Math.max(next + 1000 / 24, now);
      last = now;
      paint(active, phase);
      if (!active.classList.contains('is-painted')) active.classList.add('is-painted');
    }
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    const play = !document.hidden && !reduced.matches;
    hero.classList.toggle('is-playing', play && visible.has(hero) && !dialog.open);
    const screen = dialog.open ? enlarged : preview;
    const target = play && visible.has(screen) ? screen : null;
    if (target === active) return;
    cancelAnimationFrame(frame);
    active = target;
    if (!active) return;
    last = 0;
    next = performance.now();
    frame = requestAnimationFrame(tick);
  }

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    }
    sync();
  });
  [hero, preview, enlarged].forEach(element => observer.observe(element));
  reduced.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  dialog.addEventListener('close', sync);
})();
