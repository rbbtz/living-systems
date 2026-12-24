// Stiffness against the full solid block. The first round spreads material evenly, which the method scores at share cubed.
const { Form } = Models,
  kept = (s, m) => (m.history[0] * (0.001 + 0.999 * (s.share / 100) ** 3)) / m.history.at(-1);
const weigh = (s, m) => {
  const all = (s.long / 100) * ((s.long / 100) * (m.ny / m.nx)) * (s.thick / 100) * Number(s.stuff),
    f = (k) =>
      k >= 100
        ? `${Math.round(k).toLocaleString('en-US')} kg`
        : k >= 1
          ? `${k.toFixed(1)} kg`
          : `${Math.round(k * 1000)} g`;
  return [f((all * s.share) / 100), f(all)];
};
const STUFF = [
  ['7850', 'Steel'],
  ['2700', 'Aluminum'],
  ['1240', 'Printed plastic (PLA)'],
  ['500', 'Pine'],
];
Study({
  title: 'Only where it is needed',
  look: 'xray',
  height: 500,
  width: 1200,
  lede: 'Start with a solid block and a load. Move material toward the places that carry force, over and over. What is left looks like bone, for the same reason bone does.',
  controls: [
    {
      key: 'supports',
      label: 'Shape',
      options: [
        ['wall', 'Arm fixed to a wall'],
        ['deck', 'Bridge under an even load'],
      ],
      value: 'wall',
      redo: true,
    },
    {
      key: 'share',
      label: 'Material to use',
      min: 20,
      max: 60,
      step: 5,
      value: 35,
      show: (v) => `${v}% of the block`,
    },
    {
      key: 'load',
      label: 'Load height on the arm',
      min: 0,
      max: 100,
      step: 10,
      value: 100,
      show: (v) => (v < 30 ? 'Top' : v < 70 ? 'Middle' : 'Bottom'),
      when: (s) => s.supports === 'wall',
    },
    { key: 'long', label: 'Length of the part (cm)', type: 'number', min: 1, max: 5000, value: 60 },
    { key: 'thick', label: 'Thickness (cm)', type: 'number', min: 0.1, max: 500, value: 4 },
    { key: 'stuff', label: 'Made of', options: STUFF, value: '2700' },
  ],
  scenes: [
    {
      name: 'Shelf bracket',
      set: { supports: 'wall', share: 30, load: 0, long: 25, thick: 2, stuff: '1240' },
    },
    { name: 'Footbridge', set: { supports: 'deck', share: 30, long: 1200, thick: 20, stuff: '7850' } },
  ],
  model: (s, r) => r || Form.start({ supports: s.supports, share: s.share / 100, load: s.load / 100 }),
  step(_s, m) {
    Form.step(m);
    return m.round < 45 && m.change > 0.02;
  },
  away(s, _m, show, inline) {
    let w;
    try {
      w = new Worker('../src/form-worker.js');
    } catch {
      return null;
    }
    w.onmessage = ({ data }) => show(data);
    w.onerror = () => {
      w.terminate();
      inline();
    };
    w.postMessage({ supports: s.supports, share: s.share / 100, load: s.load / 100 });
    return () => w.terminate();
  },
  headline: (s, m) =>
    m.round < 3
      ? 'Moving material to where the force is'
      : `${s.share}% of the material keeps ${Math.round(kept(s, m) * 100)}% of the stiffness`,
  facts: (s, m) => [
    ['Rounds', m.round],
    ['Weight', weigh(s, m)[0]],
    ['Weight if it were solid', weigh(s, m)[1]],
  ],
  buttons: [
    {
      text: 'Download for a cutter (SVG)',
      run(s, m, page) {
        const c = (s.long * 10) / m.nx;
        page.save(
          'form.svg',
          'image/svg+xml',
          `<svg xmlns="http://www.w3.org/2000/svg" width="${m.nx * c}mm" height="${m.ny * c}mm" viewBox="0 0 ${m.nx * c} ${m.ny * c}">${[...m.x].map((v, k) => (v > 0.5 ? `<rect x="${Math.floor(k / m.ny) * c}" y="${(k % m.ny) * c}" width="${c}" height="${c}"/>` : '')).join('')}</svg>`,
        );
      },
    },
  ],
  draw(g, w, h, s, m) {
    g.fillStyle = '#0a2bff';
    g.fillRect(0, 0, w, h);
    const c = Math.min((w - 120) / m.nx, (h - 60) / m.ny),
      X = (w - c * m.nx) / 2,
      Y = (h - c * m.ny) / 2;
    const at = (x, y) => m.x[Math.max(0, Math.min(m.nx - 1, x)) * m.ny + Math.max(0, Math.min(m.ny - 1, y))];
    const q = 3;
    for (let x = 0; x < m.nx * q; x++)
      for (let y = 0; y < m.ny * q; y++) {
        const u = (x + 0.5) / q - 0.5,
          v = (y + 0.5) / q - 0.5,
          a = Math.floor(u),
          b = Math.floor(v),
          p = u - a,
          r = v - b,
          d =
            at(a, b) * (1 - p) * (1 - r) +
            at(a + 1, b) * p * (1 - r) +
            at(a, b + 1) * (1 - p) * r +
            at(a + 1, b + 1) * p * r;
        if (d < 0.08) continue;
        g.fillStyle = `rgba(255,255,255,${Math.min(1, d * 1.15)})`;
        g.fillRect(X + (x * c) / q, Y + (y * c) / q, c / q + 0.7, c / q + 0.7);
      }
    g.fillStyle = g.strokeStyle = '#ffe600';
    g.lineWidth = 4;
    const arrow = (x, y) => {
      g.beginPath();
      g.moveTo(x, y - 34);
      g.lineTo(x, y - 6);
      g.stroke();
      g.beginPath();
      g.moveTo(x - 9, y - 12);
      g.lineTo(x + 9, y - 12);
      g.lineTo(x, y);
      g.fill();
    };
    if (m.deck) for (let k = 0; k <= 6; k++) arrow(X + (k / 6) * c * m.nx, Y);
    else {
      arrow(X + c * m.nx, Y + (s.load / 100) * c * m.ny);
      g.fillStyle = '#ffe600';
      g.fillRect(X - 14, Y, 14, c * m.ny);
    }
  },
  caption: 'Yellow arrows show the load. Brighter areas are solid, as on an x-ray.',
  note: "This is topology optimization by the SIMP method, following Ole Sigmund's 99-line code (2001). It solves the forces on 1,716 elements every round, in the browser. It ignores buckling, fatigue and how the part would be made.",
});
