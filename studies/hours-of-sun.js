const { Sun } = Models,
  DAYS = [
    ['355', 'Shortest day, December 21'],
    ['80', 'Spring, March 21'],
    ['172', 'Longest day, June 21'],
    ['265', 'Fall, September 22'],
  ];
const blocks = (s) => [
  [s.bx, s.by, 12, 8, s.south],
  [30, 20, 14, 9, s.south * 0.7],
  [21, 3, 9, 5, 6],
];
const clock = (t) =>
  `${((Math.floor(t) + 11) % 12) + 1}:${String(Math.round((t % 1) * 60)).padStart(2, '0')} ${t < 12 ? 'a.m.' : 'p.m.'}`;
Study({
  title: 'How many hours of sun',
  look: 'sun',
  lede: 'A plant label says full sun or shade. A site has both, and they move through the year. Drag the tallest building, change the season and run through a day.',
  controls: [
    { key: 'day', label: 'Day', options: DAYS, value: '355' },
    {
      key: 'south',
      label: 'Height of the tallest building',
      min: 3,
      max: 40,
      value: 15,
      show: (v) => `${v} m`,
    },
    { key: 'hour', label: 'Shadow at', min: 5, max: 20, step: 0.25, value: 10, light: true, show: clock },
  ],
  extra: () => ({ bx: 4, by: 21 }),
  restore: (r) => ({
    bx: Math.min(36, Math.max(0, Math.round(Number(r.bx)) || 4)),
    by: Math.min(24, Math.max(0, Math.round(Number(r.by)) || 21)),
  }),
  drag: true,
  play: { key: 'hour', label: 'Run through the day', pace: 90 },
  click(s, x, y) {
    s.bx = Math.max(0, Math.min(36, Math.round(x * 48 - 6)));
    s.by = Math.max(0, Math.min(24, Math.round(y * 32 - 4)));
    return true;
  },
  mood(body, s) {
    const a = Sun.place(Number(s.day), s.hour).altitude,
      t = Math.max(0, Math.min(1, a / 40));
    body.style.setProperty(
      '--bg',
      a < 0
        ? '#c9c6dd'
        : `rgb(${Math.round(250 + 5 * t)},${Math.round(208 + 33 * t)},${Math.round(176 + 17 * t)})`,
    );
  },
  model(s, was) {
    const b = blocks(s),
      key = JSON.stringify([b, s.day]);
    if (was && was.key === key) return was;
    const hours = Sun.hours(b, Number(s.day)),
      open = [...hours].filter(
        (_, i) =>
          !b.some(
            ([x, y, w, d]) =>
              i % 48 >= x && i % 48 < x + w && Math.floor(i / 48) >= y && Math.floor(i / 48) < y + d,
          ),
      );
    const n = (f) => open.filter(f).length / open.length;
    return {
      key,
      b,
      hours,
      full: n((v) => v >= 6),
      part: n((v) => v >= 3 && v < 6),
      shade: n((v) => v < 3),
      noon: Sun.place(Number(s.day), 12).altitude,
    };
  },
  headline: (_s, r) => `${Math.round(r.full * 100)}% of the open ground gets full sun`,
  facts: (s, r) => [
    ['Full sun, 6 hours or more', `${Math.round(r.full * 100)}%`],
    ['Part shade, 3 to 6 hours', `${Math.round(r.part * 100)}%`],
    ['Shade, under 3 hours', `${Math.round(r.shade * 100)}%`],
    ['Sun above the horizon now', `${Math.max(0, Math.round(Sun.place(Number(s.day), s.hour).altitude))}°`],
    ['Height of the sun at noon', `${Math.round(r.noon)}°`],
  ],
  draw(g, w, h, s, r) {
    const c = w / 48;
    r.hours.forEach((v, i) => {
      const t = Math.min(1, v / 12);
      g.fillStyle =
        v < 3
          ? `hsl(205 22% ${40 + v * 6}%)`
          : v < 6
            ? `hsl(75 28% ${58 + v * 2}%)`
            : `hsl(46 88% ${58 + t * 20}%)`;
      g.fillRect((i % 48) * c, Math.floor(i / 48) * c, c + 1, c + 1);
    });
    r.b.forEach(([x, y, bw, d, t]) => {
      g.fillStyle = '#23272c';
      g.fillRect(x * c, y * c, bw * c, d * c);
      g.fillStyle = '#fff';
      g.font = '600 26px "Outfit", sans-serif';
      g.textAlign = 'center';
      g.fillText(`${Math.round(t)} m`, (x + bw / 2) * c, (y + d / 2) * c + 9);
    });
    g.fillStyle = '#15181c';
    g.font = '700 26px "Outfit", sans-serif';
    g.textAlign = 'right';
    g.fillText('North', w - 16, 34);
    r.b.forEach((q) => {
      const p = Sun.shadow(q, Number(s.day), s.hour);
      if (!p) return;
      g.save();
      g.fillStyle = 'rgba(42,36,56,.34)';
      g.beginPath();
      p.forEach(([x, y], k) => g[k ? 'lineTo' : 'moveTo'](x * c, y * c));
      g.closePath();
      g.rect(0, 0, 0, 0);
      g.fill();
      g.restore();
    });
    r.b.forEach(([x, y, bw, d, t]) => {
      g.fillStyle = '#2a2438';
      g.fillRect(x * c, y * c, bw * c, d * c);
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      g.fillText(`${Math.round(t)} m`, (x + bw / 2) * c, (y + d / 2) * c + 9);
    });
    const sun = Sun.place(Number(s.day), s.hour);
    if (sun.altitude > 0) {
      const a = (sun.azimuth * Math.PI) / 180,
        R = Math.min(w, h) * 0.46;
      g.fillStyle = '#ffb400';
      g.strokeStyle = '#2a2438';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(w / 2 + Math.sin(a) * R * 1.42, h / 2 - Math.cos(a) * R, 24, 0, 7);
      g.fill();
      g.stroke();
    }
  },
  caption:
    'Yellow is full sun, green is part shade and blue is shade. North is at the top, so buildings at the bottom cast shade upward. The dark shape is the shadow at the time you picked.',
  note: 'Sun position is calculated for Brooklyn, at 40.66 degrees north, every 15 minutes. Times are solar time, so noon is when the sun is highest. It assumes clear sky and flat ground, and it leaves out trees. Six hours is the usual gardening definition of full sun.',
});
