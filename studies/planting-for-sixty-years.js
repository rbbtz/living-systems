const { Years } = Models,
  _TOP = 4;
const noise = (i, k) => {
  const q = Math.sin(i * 91.7 + k * 47.3) * 43758.5453;
  return q - Math.floor(q);
};
// A side view of the site. The number of plants follows the ground each layer covers, and size follows age.
function wood(g, w, base, c, year) {
  const age = (f) => 1 - Math.exp(-year / f),
    put = (i, k) => 30 + noise(i, k) * (w - 60);
  for (let i = 0; i < Math.round(c[3] * 26); i++) {
    const x = put(i, 3),
      H = 30 + 235 * age(26) * (0.8 + noise(i, 9) * 0.3);
    g.fillStyle = '#111111';
    g.fillRect(x - 3, base - H * 0.6, 6, H * 0.6);
    g.fillStyle = i % 2 ? '#075c3b' : '#0b8449';
    g.beginPath();
    g.ellipse(x, base - H * 0.68, H * 0.23, H * 0.33, 0, 0, 7);
    g.fill();
  }
  for (let i = 0; i < Math.round(c[2] * 26); i++) {
    const x = put(i, 2),
      H = 26 + 190 * age(9) * (0.8 + noise(i, 8) * 0.3);
    g.fillStyle = '#111111';
    g.fillRect(x - 2, base - H * 0.6, 4, H * 0.6);
    g.fillStyle = i % 2 ? '#19b36b' : '#19b36b';
    g.beginPath();
    g.moveTo(x, base - H);
    g.lineTo(x + H * 0.17, base - H * 0.24);
    g.lineTo(x - H * 0.17, base - H * 0.24);
    g.fill();
  }
  for (let i = 0; i < Math.round(c[1] * 60); i++) {
    const x = put(i, 1),
      r = 9 + 15 * age(4);
    g.fillStyle = i % 2 ? '#9be15d' : '#7ccf3f';
    g.beginPath();
    g.arc(x, base - r * 0.7, r, 0, 7);
    g.fill();
  }
  g.strokeStyle = '#ffd21f';
  g.lineWidth = 2;
  for (let i = 0; i < Math.round(c[0] * 420); i++) {
    const x = put(i, 0);
    g.beginPath();
    g.moveTo(x, base);
    g.lineTo(x + (noise(i, 5) - 0.5) * 9, base - 12 - noise(i, 6) * 14);
    g.stroke();
  }
}
Study({
  title: 'Planting for sixty years',
  look: 'rings',
  lede: 'A planting plan shows opening day. What matters is what the plants do to each other afterward. Change the mix and move through time.',
  height: 900,
  controls: [
    ...Years.LAYERS.map(([n], i) => ({ key: `m${i}`, label: n, min: 0, max: 10, value: [6, 4, 4, 2][i] })),
    { key: 'year', label: 'Look at year', min: 0, max: 60, value: 30, light: true },
    { key: 'thin', label: 'Thin the fast trees every ten years', value: false },
  ],
  scenes: [
    { name: 'Meadow with a few oaks', set: { m0: 9, m1: 1, m2: 0, m3: 2 } },
    { name: 'Quick screen', set: { m0: 0, m1: 3, m2: 10, m3: 0 } },
    { name: 'Even mix', set: { m0: 5, m1: 5, m2: 5, m3: 5 } },
  ],
  play: { key: 'year', label: 'Grow it for sixty years', pace: 110 },
  model(s) {
    const mix = [0, 1, 2, 3].map((i) => s[`m${i}`]),
      sum = mix.reduce((a, b) => a + b, 0) || 1,
      go = (thin) => Years.run({ mix: mix.map((m) => (m / sum) * 2), thin }),
      run = go(s.thin);
    return { run, other: go(!s.thin), v: run.map(Years.variety), none: !mix.some(Boolean) };
  },
  headline(s, r) {
    if (r.none) return 'Choose something to plant';
    const c = r.run[s.year],
      i = c.indexOf(Math.max(...c)),
      name = Years.LAYERS[i][0].toLowerCase();
    return s.year === 0
      ? 'Opening day'
      : `By year ${s.year}, ${name} ${name === 'meadow' ? 'covers' : 'cover'} the most ground`;
  },
  facts: (s, r) =>
    r.none
      ? []
      : [
          ...Years.LAYERS.map(([n], i) => [`${n}, ground covered`, `${Math.round(r.run[s.year][i] * 100)}%`]),
          ['Layers sharing the site', `${r.v[s.year].toFixed(1)} of 4`],
          [`${s.thin ? 'Without' : 'With'} thinning`, `${Years.variety(r.other[s.year]).toFixed(1)} of 4`],
        ],
  draw(g, w, H0, s, r) {
    const h = H0 - 330;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, 330);
    wood(g, w, 318, r.run[s.year], s.year);
    g.fillStyle = '#111111';
    g.fillRect(0, 316, w, 14);
    g.save();
    g.translate(0, 330);
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    const x = (y) => 20 + (y / 60) * (w - 40),
      base = h - 60,
      H = (h - 100) / 2.2;
    Years.LAYERS.map((_l, i) => i).forEach((i) => {
      g.fillStyle = Years.LAYERS[i][1];
    });
    let below = Array(61).fill(0);
    Years.LAYERS.forEach(([, col], i) => {
      const next = below.map((b, y) => b + r.run[y][i] * H);
      g.beginPath();
      below.forEach((b, y) => g[y ? 'lineTo' : 'moveTo'](x(y), base - b));
      for (let y = 60; y >= 0; y--) g.lineTo(x(y), base - next[y]);
      g.closePath();
      g.fillStyle = col;
      g.fill();
      g.strokeStyle = '#fff';
      g.lineWidth = 3;
      g.stroke();
      below = next;
    });
    g.fillStyle = '#111111';
    g.font = '600 24px "Familjen Grotesk", sans-serif';
    g.textAlign = 'center';
    for (let y = 0; y <= 60; y += 10) g.fillText(y ? y : 'Now', Math.max(40, Math.min(w - 40, x(y))), h - 22);
    g.lineWidth = 4;
    g.strokeStyle = '#e3202b';
    g.beginPath();
    g.moveTo(x(s.year), 16);
    g.lineTo(x(s.year), base);
    g.stroke();
    let run = 0;
    g.textAlign = 'left';
    Years.LAYERS.forEach(([n], i) => {
      const v = r.run[45][i] * H;
      if (v > 26) {
        g.fillStyle = i === 0 || i === 1 ? '#111111' : '#fff';
        g.fillText(n, x(45), base - run - v / 2 + 8);
      }
      run += v;
    });
    g.restore();
  },
  caption:
    'The top shows the site in the year you picked, and the chart shows all sixty years. Height is how much ground each layer covers. Layers overlap, as they do in a real wood, so the total can pass 100%.',
  note: 'Growth and shade values are assumptions chosen to show how layers compete. They are not measurements of any species. A real plan would fit them to field data for the plants and the soil.',
});
