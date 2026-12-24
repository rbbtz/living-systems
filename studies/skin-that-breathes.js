const { Skin } = Models;
const field = (s) => (s.side === 'spots' ? Skin.spots(s.spots) : s.side);
Study({
  title: 'A skin that opens where it is hot',
  look: 'pores',
  width: 1200,
  height: 800,
  lede: 'Two chemicals react, spread and settle into a pattern, the way spots form on an animal. Here heat changes the recipe, so one rule makes a different texture in every place.',
  controls: [
    {
      key: 'side',
      label: 'Hot side',
      options: [
        ['right', 'Right'],
        ['left', 'Left'],
        ['none', 'Even heat'],
        ['spots', 'Where I click'],
      ],
      value: 'right',
    },
    {
      key: 'contrast',
      label: 'Difference in heat',
      min: 0,
      max: 100,
      step: 10,
      value: 100,
      show: (v) => `${v}%`,
    },
    { key: 'seed', label: 'Starting point', min: 1, max: 20, value: 3 },
  ],
  extra: () => ({
    spots: [
      [0.3, 0.35],
      [0.72, 0.66],
    ],
  }),
  restore: (r) => ({
    spots: Array.isArray(r.spots)
      ? r.spots
          .filter((p) => Array.isArray(p) && p.length === 2 && p.every((v) => v >= 0 && v <= 1))
          .slice(0, 12)
      : [
          [0.3, 0.35],
          [0.72, 0.66],
        ],
  }),
  redraw: true,
  click(s, x, y) {
    if (s.side !== 'spots') {
      s.side = 'spots';
      s.spots = [];
    }
    const k = s.spots.findIndex(([a, b]) => Math.hypot(a - x, (b - y) * 0.67) < 0.05);
    if (k >= 0) s.spots.splice(k, 1);
    else if (s.spots.length < 12) s.spots.push([x, y]);
    return true;
  },
  model: (s, r) => r || { ...Skin.start(s.seed), field: field(s) },
  step(s, m) {
    Skin.step(m, m.field, s.contrast / 100, 24);
    return m.t < 6000;
  },
  headline(s, m) {
    const a = Skin.open(m, 0, 0.25),
      b = Skin.open(m, 0.75, 1),
      hot = s.side === 'left' ? a : b,
      cool = s.side === 'left' ? b : a;
    return m.t < 1500
      ? 'The pattern is still spreading'
      : s.side === 'spots'
        ? `${s.spots.length} warm ${s.spots.length === 1 ? 'spot' : 'spots'}, ${Math.round(Skin.open(m, 0, 1) * 100)}% open overall`
        : s.side === 'none' || s.contrast === 0
          ? `${Math.round(Skin.open(m, 0, 1) * 100)}% open, about the same everywhere`
          : `${Math.round(hot * 100)}% open on the hot side, ${Math.round(cool * 100)}% on the cool side`;
  },
  facts: (_s, m) => [
    ['Open overall', `${Math.round(Skin.open(m, 0, 1) * 100)}%`],
    ['Steps', m.t.toLocaleString('en-US')],
  ],
  buttons: [
    {
      text: 'Download for a cutter (SVG)',
      run(_s, m, page) {
        const c = 4;
        let d = '';
        for (let y = 0; y < m.h; y++) {
          let x = 0;
          while (x < m.w) {
            if (m.b[y * m.w + x] <= 0.2) {
              x++;
              continue;
            }
            let e = x;
            while (e < m.w && m.b[y * m.w + e] > 0.2) e++;
            d += `M${x * c} ${y * c}h${(e - x) * c}v${c}h${(x - e) * c}z`;
            x = e;
          }
        }
        page.save(
          'skin.svg',
          'image/svg+xml',
          `<svg xmlns="http://www.w3.org/2000/svg" width="${m.w * c}mm" height="${m.h * c}mm" viewBox="0 0 ${m.w * c} ${m.h * c}"><path d="${d}"/></svg>`,
        );
      },
    },
  ],
  draw(g, w, h, s, m) {
    const t = document.createElement('canvas');
    t.width = m.w;
    t.height = m.h;
    const c = t.getContext('2d'),
      d = c.createImageData(m.w, m.h);
    for (let i = 0; i < m.b.length; i++) {
      const v = Math.min(1, Math.max(0, (m.b[i] - 0.16) / 0.06)),
        heat = typeof m.field === 'string' ? Skin.heat(i % m.w, m.w, m.field) : m.field[i];
      const skin = [255, 208, 220],
        hole = [23 + 204 * heat, 2 + 18 * heat, 3 + 34 * heat];
      for (let k = 0; k < 3; k++) d.data[i * 4 + k] = skin[k] * (1 - v) + hole[k] * v;
      d.data[i * 4 + 3] = 255;
    }
    c.putImageData(d, 0, 0);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(t, 0, 0, w, h);
    if (s.side === 'spots')
      s.spots.forEach(([x, y]) => {
        g.strokeStyle = '#170203';
        g.lineWidth = 5;
        g.beginPath();
        g.arc(x * w, y * h, 22, 0, 7);
        g.stroke();
      });
  },
  caption: 'Dark areas are openings. Click the skin to add a warm spot, and click it again to remove it.',
  note: "The Gray-Scott model (1984) of two reacting chemicals, following Alan Turing's idea from 1952 about how living patterns form. The link between heat and openness is a design choice here, not a measured material.",
});
