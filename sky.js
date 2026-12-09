// Draws the twinkling stars and drifting clouds behind every page.
(function () {
  const stars = [
    [8, 10, 0], [14, 32, 1.2], [6, 55, 2.1], [22, 72, 0.6], [30, 5, 2.8], [40, 92, 1.7],
    [55, 15, 0.9], [62, 84, 3.2], [75, 40, 2.4], [82, 8, 1.4], [88, 66, 0.3]
  ];
  const clouds = [
    [3, 1.0, 90, -10, 'p1'], [14, 0.75, 75, -50, 'p2'], [26, 1.1, 110, -80, 'p3'],
    [38, 0.65, 65, -20, 'p1'], [50, 0.95, 95, -60, 'p2'], [61, 0.8, 80, -35, 'p3'],
    [72, 1.05, 105, -5, 'p1'], [80, 0.7, 70, -45, 'p2'], [8, 0.6, 60, -25, 'p3'],
    [44, 0.85, 100, -95, 'p1']
  ];
  const paths = {
    p1: 'M45 100 A30 30 0 0 1 42 40 A42 42 0 0 1 120 28 A34 34 0 0 1 168 58 A24 24 0 0 1 150 102 A28 28 0 0 1 100 106 A28 28 0 0 1 45 100 Z',
    p2: 'M30 80 A22 22 0 0 1 40 42 A30 30 0 0 1 95 30 A36 36 0 0 1 165 36 A26 26 0 0 1 215 60 A20 20 0 0 1 200 92 A30 30 0 0 1 145 96 A30 30 0 0 1 85 96 A28 28 0 0 1 30 80 Z',
    p3: 'M40 110 A26 26 0 0 1 36 62 A34 34 0 0 1 80 26 A38 38 0 0 1 140 44 A26 26 0 0 1 150 96 A30 30 0 0 1 95 122 A30 30 0 0 1 40 110 Z'
  };

  const symbols = Object.entries(paths).map(([id, d]) =>
    `<symbol id="${id}" viewBox="0 0 240 140" overflow="visible"><path fill="url(#cg)" d="${d}"/></symbol>`).join('');

  const html =
    '<div class="stars" aria-hidden="true">' +
    stars.map(([t, l, d]) => `<span style="top:${t}%;left:${l}%;animation-delay:${d}s"></span>`).join('') +
    '</div>' +
    '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
    '<linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/>' +
    '<stop offset="0.6" stop-color="#fff"/><stop offset="1" stop-color="#dfe7fb"/></linearGradient>' +
    symbols + '</defs></svg>' +
    '<div class="clouds" aria-hidden="true">' +
    clouds.map(([t, k, dur, delay, p]) =>
      `<svg class="cloud" viewBox="0 0 240 140" style="top:${t}%;--k:${k};animation-duration:${dur}s;animation-delay:${delay}s"><use href="#${p}"/></svg>`).join('') +
    '</div>';

  document.body.insertAdjacentHTML('afterbegin', html);

  // ---- hanging string lights across the top of the page ----
  const lights = document.createElement('div');
  lights.className = 'string-lights';
  lights.setAttribute('aria-hidden', 'true');
  document.body.prepend(lights);

  function drawLights() {
    const W = document.documentElement.clientWidth;
    const swags = Math.max(2, Math.round(W / 280)); // one dip of wire every ~280px
    const sw = W / swags, top = 4, sag = 30;
    let wire = '', bulbs = '', n = 0;
    for (let i = 0; i < swags; i++) {
      const x0 = i * sw, x1 = x0 + sw, cx = x0 + sw / 2, cy = top + sag * 2;
      wire += `M${x0} ${top} Q${cx} ${cy} ${x1} ${top} `;
      [0.17, 0.39, 0.61, 0.83].forEach(t => {
        const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1;
        const y = (1 - t) ** 2 * top + 2 * (1 - t) * t * cy + t * t * top;
        const tilt = (t - 0.5) * -24; // bulbs lean with the wire
        bulbs += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${tilt.toFixed(1)})">` +
          `<rect x="-3" y="-1" width="6" height="6" rx="1.5" fill="#2f3658"/>` +
          `<path class="bulb" style="animation-delay:${((n * 0.37) % 3).toFixed(2)}s" ` +
          `d="M0 4 C6 4 7.5 11 6 15 C4.5 19 1.5 21 0 21 C-1.5 21 -4.5 19 -6 15 C-7.5 11 -6 4 0 4Z" ` +
          `fill="${n % 3 === 1 ? '#fff1c9' : '#ffd27a'}"/></g>`;
        n++;
      });
    }
    lights.innerHTML = `<svg width="${W}" height="${top + sag + 40}" viewBox="0 0 ${W} ${top + sag + 40}">` +
      `<path d="${wire}" fill="none" stroke="#2f3658" stroke-width="1.6" stroke-linecap="round"/>${bulbs}</svg>`;
  }

  drawLights();
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(drawLights, 150);
  });
})();
