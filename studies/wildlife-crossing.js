const { Crossing } = Models,
  land = Crossing.land(),
  start = Crossing.scan(land),
  best = start.slice(2, 38).reduce((b, c, i, a) => (c < a[b] ? i : b), 0) + 2,
  none = Crossing.route(land, null).cost,
  COLORS = { forest: '#3f7a4d', scrub: '#a3b56b', farm: '#ead9a0', road: '#4a4e55' };
const memo = {},
  scanFor = (w) => (memo[w] = memo[w] || Crossing.scan(land, w)),
  bestIn = (sc) => sc.slice(2, 38).reduce((b, c, i, a) => (c < a[b] ? i : b), 0) + 2;
Study({
  title: 'One bridge, where?',
  look: 'highway',
  lede: 'A highway cuts a landscape in two. Move the crossing and watch the easiest route change. Drag the bridge up and down. Animals prefer cover, so the shortest crossing is not always the right one.',
  controls: [
    {
      key: 'row',
      label: 'Crossing position, north to south',
      min: 2,
      max: 37,
      value: best,
      show: (v) => `${((v * 50) / 1000).toFixed(2)} km`,
    },
    { key: 'wide', label: 'Bridge width', min: 1, max: 9, step: 2, value: 3, show: (v) => `${v * 50} m` },
  ],
  model(s) {
    const sc = scanFor(s.wide),
      b = bestIn(sc);
    return { ...Crossing.route(land, s.row, s.wide), sc, b, worst: Math.max(...sc.slice(2, 38)) };
  },
  drag: true,
  click(s, _x, y, _r) {
    s.row = Math.max(2, Math.min(37, Math.floor(y * 40)));
    document.getElementById('c-row').value = s.row;
    document.querySelector('label[for=c-row] b').textContent = `${((s.row * 50) / 1000).toFixed(2)} km`;
    return true;
  },
  buttons: [
    {
      text: 'Show the best spot',
      run(s, r, page) {
        s.row = r.b;
        page.controls();
        page.update();
      },
    },
  ],
  anim: {
    label: 'Send a deer across',
    ms: 6000,
    draw(g, w, _h, _s, r, t) {
      const c = w / 60,
        p = [...r.path].reverse(),
        up = p[0] % 60 > 30 ? r.path : p,
        k = Math.min(up.length - 1.001, t * (up.length - 1)),
        a = up[Math.floor(k)],
        b = up[Math.floor(k) + 1] ?? a,
        f = k % 1,
        x = ((a % 60) * (1 - f) + (b % 60) * f + 0.5) * c,
        y = (Math.floor(a / 60) * (1 - f) + Math.floor(b / 60) * f + 0.5) * c,
        hop = Math.abs(Math.sin(k * 1.6)) * 9;
      g.save();
      g.translate(x, y - 26 - hop);
      g.fillStyle = '#1b1b1b';
      g.strokeStyle = '#ffd23c';
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(0, 0, 25, 11, -0.1, 0, 7);
      g.moveTo(18, -5);
      g.lineTo(31, -27);
      g.lineTo(44, -21);
      g.lineTo(28, 4);
      g.moveTo(-18, 4);
      g.lineTo(-22, 27);
      g.lineTo(-16, 27);
      g.lineTo(-10, 7);
      g.moveTo(12, 5);
      g.lineTo(18, 27);
      g.lineTo(24, 27);
      g.lineTo(21, 3);
      g.fill();
      g.strokeStyle = '#1b1b1b';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(33, -26);
      g.lineTo(27, -43);
      g.moveTo(37, -26);
      g.lineTo(41, -43);
      g.stroke();
      g.restore();
    },
  },
  headline: (s, r) =>
    s.row === r.b
      ? `Here, the trip takes ${Math.round((1 - r.cost / r.worst) * 100)}% less effort than at the worst spot`
      : `This spot takes ${Math.round((r.cost / r.sc[r.b] - 1) * 100)}% more effort than the best one`,
  facts: (_s, r) => [
    ['Effort with this crossing', Math.round(r.cost)],
    ['Effort at the best spot', Math.round(r.sc[r.b])],
    ['Effort with no crossing', Math.round(none)],
    ['Steps through open farmland', r.path.filter((i) => land[i] === 'farm').length],
  ],
  draw(g, w, h, s, r) {
    const c = w / 60;
    land.forEach((k, i) => {
      g.fillStyle = COLORS[k];
      g.fillRect((i % 60) * c, Math.floor(i / 60) * c, c + 1, c + 1);
    });
    g.strokeStyle = '#f5d44c';
    g.setLineDash([16, 14]);
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(31 * c, 0);
    g.lineTo(31 * c, h);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#6fae6a';
    g.fillRect(29.4 * c, (s.row - (s.wide - 1) / 2) * c, 3.2 * c, s.wide * c);
    g.strokeStyle = '#fff';
    g.lineWidth = 4;
    g.strokeRect(29.4 * c, (s.row - (s.wide - 1) / 2) * c, 3.2 * c, s.wide * c);
    for (const [col, lw] of [
      ['#fff', 13],
      ['#d8590f', 7],
    ]) {
      g.strokeStyle = col;
      g.lineWidth = lw;
      g.lineJoin = 'round';
      g.beginPath();
      r.path.forEach((i, k) =>
        g[k ? 'lineTo' : 'moveTo'](((i % 60) + 0.5) * c, (Math.floor(i / 60) + 0.5) * c),
      );
      g.stroke();
    }
    const top = Math.max(...r.sc);
    g.fillStyle = 'rgba(255,255,255,.86)';
    g.fillRect(w - 170, 0, 170, h);
    r.sc.forEach((v, y) => {
      if (y < 2 || y > 37) return;
      g.fillStyle = y === s.row ? '#d8590f' : y === r.b ? '#0f6a56' : '#8d949b';
      g.fillRect(w - 160, y * c + 3, 150 * (v / top), c - 6);
    });
  },
  caption:
    'Dark green is forest, light green is scrub and yellow is farmland. The bars on the right show the effort for each position. Shorter is better.',
  note: "The landscape is invented, 3 by 2 km. Effort per 50 m step is 1 in forest, 3 in scrub, 12 on farmland and 400 on the road. Those weights are assumptions, and a real study would set them from animal tracking. The route is the least-cost path found with Dijkstra's method.",
});
