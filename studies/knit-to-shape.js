const { Knit } = Models;
const YARN = {
  plain: ['#2c7290', '#23607a'],
  stripes: ['#c8452f', '#fff3df'],
  check: ['#26304f', '#e9b52f'],
};
Study({
  title: 'Knit to shape',
  look: 'yarn',
  lede: 'Give a shape in centimeters and get the row by row instructions that make it. A knitting machine cannot follow a curve. It can only add or drop whole stitches.',
  height: 900,
  controls: [
    { key: 'hem', label: 'Width at the bottom', min: 10, max: 60, value: 44, show: (v) => `${v} cm` },
    { key: 'waist', label: 'Width at the middle', min: 10, max: 60, value: 30, show: (v) => `${v} cm` },
    { key: 'top', label: 'Width at the top', min: 10, max: 60, value: 40, show: (v) => `${v} cm` },
    { key: 'height', label: 'Height', min: 20, max: 70, value: 48, show: (v) => `${v} cm` },
    { key: 'stitches', label: 'Stitches per 10 cm', min: 12, max: 60, value: 28 },
    { key: 'rows', label: 'Rows per 10 cm', min: 16, max: 80, value: 38 },
    { key: 'most', label: 'Most stitches to add or drop per side in one row', min: 1, max: 4, value: 1 },
    {
      key: 'pattern',
      label: 'Pattern',
      options: [
        ['stripes', 'Stripes'],
        ['check', 'Checks'],
        ['plain', 'Plain'],
      ],
      value: 'stripes',
    },
    {
      key: 'at',
      label: 'The row I am on',
      min: 0,
      max: 100,
      value: 0,
      light: true,
      show: (v) => (v ? `${v}% of the way up` : 'Not started'),
    },
  ],
  scenes: [
    { name: 'Lampshade', set: { hem: 50, waist: 38, top: 20, height: 30 } },
    { name: 'Vase cover', set: { hem: 24, waist: 44, top: 16, height: 40 } },
    { name: 'Straight panel', set: { hem: 40, waist: 40, top: 40, height: 50 } },
  ],
  play: { key: 'at', label: 'Knit it', pace: 60 },
  model(s) {
    const points = [
        [0, s.hem],
        [0.5, s.waist],
        [1, s.top],
      ],
      plan = Knit.plan({
        points,
        height: s.height,
        stitches: s.stitches / 10,
        rows: s.rows / 10,
        most: s.most,
      });
    return {
      plan,
      lines: Knit.text(plan),
      miss: Math.max(...plan.map((p) => Math.abs(p.want - p.stitches))) / (s.stitches / 10),
      total: plan.reduce((n, p) => n + p.stitches, 0),
      wide: Math.max(...plan.map((p) => p.stitches)),
      now: s.at ? plan[Math.max(0, Math.ceil((s.at / 100) * plan.length) - 1)] : null,
    };
  },
  headline: (_s, r) =>
    r.miss < 0.05
      ? `${r.plan.length} rows follow the shape to the nearest stitch`
      : `The knitting falls ${r.miss.toFixed(1)} cm short of the shape at its worst row`,
  facts: (_s, r) => [
    ...(r.now
      ? [
          [
            `Row ${r.now.row}`,
            r.now.change
              ? `${r.now.change > 0 ? 'Increase' : 'Decrease'} ${Math.abs(r.now.change) / 2} each side, to ${r.now.stitches}`
              : `Knit even, ${r.now.stitches} stitches`,
          ],
        ]
      : []),
    ['Stitches in all', r.total.toLocaleString('en-US')],
    ['Widest row', `${r.wide} stitches`],
    ['Material saved against a rectangle', `${Math.round((1 - r.total / (r.wide * r.plan.length)) * 100)}%`],
  ],
  buttons: [
    {
      text: 'Download the instructions',
      run(_s, r, page) {
        page.save('knit-instructions.txt', 'text/plain', `${r.lines.join('\n')}\n`);
      },
    },
    {
      text: 'Download the row counts (CSV)',
      run(_s, r, page) {
        page.save(
          'knit-rows.csv',
          'text/csv',
          ['Row,Stitches,Change', ...r.plan.map((p) => `${p.row},${p.stitches},${p.change}`)].join('\r\n'),
        );
      },
    },
  ],
  more: (_s, r, el) => [
    el('h2', { text: 'Instructions, from the bottom up' }),
    el('pre', { text: r.lines.join('\n') }),
  ],
  draw(g, w, h, s, r) {
    g.fillStyle = '#fff6dc';
    g.fillRect(0, 0, w, h);
    const n = r.plan.length,
      k = Math.min((h - 60) / s.height, (w - 80) / 60),
      sw = k / (s.stitches / 10),
      rh = k / (s.rows / 10),
      base = h / 2 + (s.height * k) / 2;
    r.plan.forEach((p, i) => {
      const y = base - (i + 1) * rh,
        x0 = w / 2 - (p.stitches * sw) / 2;
      const Y = YARN[s.pattern],
        done = !s.at || i < (s.at / 100) * n;
      g.globalAlpha = done ? 1 : 0.16;
      if (s.pattern === 'check') {
        for (let a = 0; a < p.stitches; a += 6) {
          g.fillStyle = Y[(Math.floor(a / 6) + Math.floor(i / 8)) % 2];
          g.fillRect(x0 + a * sw, y, Math.min(6, p.stitches - a) * sw + 0.6, rh + 0.6);
        }
      } else {
        g.fillStyle = Y[s.pattern === 'plain' ? i % 2 : Math.floor(i / 9) % 2];
        g.fillRect(x0, y, p.stitches * sw, rh + 0.6);
      }
      if (p.change) {
        g.fillStyle = p.change > 0 ? '#f2b632' : '#e4572e';
        const m = (Math.abs(p.change) / 2) * sw;
        g.fillRect(x0 - (p.change > 0 ? 0 : 1), y, Math.max(m, 5), rh + 1);
        g.fillRect(x0 + p.stitches * sw - Math.max(m, 5), y, Math.max(m, 5), rh + 1);
      }
      if (sw > 5) {
        g.strokeStyle = 'rgba(38,48,79,.3)';
        g.lineWidth = 1;
        g.beginPath();
        for (let a = 0; a < p.stitches; a++) {
          const x = x0 + a * sw;
          g.moveTo(x, y);
          g.lineTo(x + sw / 2, y + rh);
          g.lineTo(x + sw, y);
        }
        g.stroke();
      }
      g.globalAlpha = 1;
      if (r.now && r.now.row === p.row) {
        g.strokeStyle = '#26304f';
        g.lineWidth = 7;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(x0 - 60, y);
        g.lineTo(x0 + p.stitches * sw + 60, y);
        g.stroke();
      }
    });
    g.strokeStyle = '#15181c';
    g.lineWidth = 3;
    g.setLineDash([10, 8]);
    for (const side of [-1, 1]) {
      g.beginPath();
      for (let i = 0; i <= 100; i++) {
        const x =
            w / 2 +
            (side *
              Knit.width(
                [
                  [0, s.hem],
                  [0.5, s.waist],
                  [1, s.top],
                ],
                i / 100,
              ) *
              k) /
              2,
          y = base - (i / 100) * s.height * k;
        g[i ? 'lineTo' : 'moveTo'](x, y);
      }
      g.stroke();
    }
    g.setLineDash([]);
  },
  caption: 'The dashed line is the shape you asked for. Yellow rows add stitches and red rows drop them.',
  note: 'For flat pieces shaped at both edges. It assumes an even gauge and does not model stretch, so a real piece needs a test swatch. The text is for a person to follow. A machine file for a specific brand would be the next step.',
});
