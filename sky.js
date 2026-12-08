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
})();
