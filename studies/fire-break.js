const { Fire } = Models;
const homes = (g, c, wall) => {
  for (let y = 2; y < 40; y += 5)
    for (let x = 53; x < 60; x += 4) {
      g.fillStyle = wall;
      g.fillRect(x * c, y * c, c * 2.2, c * 2.2);
      g.fillStyle = '#111111';
      g.beginPath();
      g.moveTo(x * c - 5, y * c + 10);
      g.lineTo((x + 1.1) * c, y * c - 14);
      g.lineTo((x + 2.2) * c + 5, y * c + 10);
      g.fill();
    }
};
let seed = 0,
  steps = [];
Study({
  title: 'How wide is wide enough?',
  look: 'ember',
  lede: 'A firebreak works until the wind carries embers over it. Each setting is run 160 times, because fires do not repeat.',
  controls: [
    { key: 'width', label: 'Break width', min: 0, max: 14, value: 4, show: (v) => `${v * 10} m` },
    { key: 'at', label: 'Distance from the homes', min: 2, max: 40, value: 12, show: (v) => `${v * 10} m` },
    {
      key: 'wind',
      label: 'Wind toward the homes',
      min: 0,
      max: 100,
      step: 10,
      value: 40,
      show: (v) => (v < 25 ? 'Light' : v < 60 ? 'Moderate' : v < 85 ? 'Strong' : 'Severe'),
    },
    {
      key: 'dry',
      label: 'How dry the plants are',
      min: 40,
      max: 70,
      step: 5,
      value: 55,
      show: (v) => (v < 50 ? 'Damp' : v < 60 ? 'Dry' : 'Very dry'),
    },
  ],
  scenes: [
    { name: 'Calm day', set: { wind: 10, dry: 50 } },
    { name: 'Red flag warning', set: { wind: 100, dry: 65 } },
    { name: 'Only a dirt road', set: { width: 1 } },
  ],
  anim: {
    label: 'Light one fire',
    ms: 5200,
    hold: true,
    begin(s) {
      steps = Fire.once({
        dryness: s.dry / 100,
        wind: s.wind / 100,
        at: 52 - s.at - s.width,
        width: s.width,
        seed: ++seed,
      });
    },
    draw(g, w, h, s, _r, t) {
      const c = w / 60,
        a = 52 - s.at - s.width;
      g.fillStyle = 'rgba(17,17,17,.9)';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffffff';
      g.fillRect(a * c, 0, s.width * c, h);
      const n = Math.floor(t * steps.length);
      let lost = false;
      for (let k = 0; k < Math.min(steps.length, n + 1); k++) {
        const age = n - k;
        g.fillStyle = age < 1 ? '#ffffff' : age < 3 ? '#ffd21f' : age < 7 ? '#e3202b' : '#111111';
        for (const i of steps[k]) {
          if (i % 60 >= 52) lost = true;
          g.fillRect((i % 60) * c, Math.floor(i / 60) * c, c + 1, c + 1);
        }
      }
      homes(g, c, lost ? '#ff5a1f' : '#fff');
    },
  },
  model(s) {
    const run = (width) =>
      Fire.burn({ dryness: s.dry / 100, wind: s.wind / 100, at: 52 - s.at - width, width });
    const now = run(s.width);
    let need = null;
    for (let w = 0; w <= 14; w++)
      if (run(w).reached <= 0.05) {
        need = w;
        break;
      }
    return { ...now, need };
  },
  headline: (_s, r) => {
    const n = Math.round(r.reached * 100);
    return n === 0 ? 'No fire reached the homes in 160 runs' : `Fire reached the homes in ${n}% of runs`;
  },
  facts: (s, r) => [
    [
      'Width needed for 5% or less',
      r.need === null ? 'More than 140 m' : r.need === 0 ? 'None' : `${r.need * 10} m`,
    ],
    ['Average area burned', `${Math.round(r.area * 100)}%`],
    ['Land cleared for the break', `${(s.width * 0.4).toFixed(1)} ha`],
  ],
  draw(g, w, _h, s, r) {
    const c = w / 60,
      a = 52 - s.at - s.width;
    r.hit.forEach((p, i) => {
      const x = i % 60;
      g.fillStyle =
        x >= a && x < a + s.width
          ? '#ffffff'
          : ['#0b8449', '#7ccf6f', '#ffd21f', '#ff8a1f', '#e3202b'][Math.min(4, Math.floor(p * 5))];
      g.fillRect(x * c, Math.floor(i / 60) * c, c + 1, c + 1);
    });
    homes(g, c, '#fff');
  },
  caption:
    'Red ground burned in most runs and dark green ground rarely did. The white strip is the break. Fires start on the left.',
  note: 'A teaching model, not a safety tool. Fire passes from cell to cell by chance, more often downwind, and embers land up to 130 m ahead in severe wind. Each cell is 10 m. Real breaks need slope, fuel and weather data and a fire professional.',
});
