const { Water } = Models,
  land = Water.land(),
  hi = Math.max(...land.z),
  lo = Math.min(...land.z);
Study({
  title: 'Where water wants to go',
  look: 'water',
  lede: 'Rain always finds the low ground. Put a few basins in its way and the site keeps more of the storm. Click the map to place your own, or let it rain and watch.',
  controls: [
    { key: 'count', label: 'Basins', min: 0, max: 12, value: 6 },
    { key: 'rain', label: 'Storm', min: 20, max: 100, step: 5, value: 50, show: (v) => `${v} mm` },
    {
      key: 'soak',
      label: 'Rain the soil absorbs',
      min: 0,
      max: 80,
      step: 5,
      value: 40,
      show: (v) => `${v}%`,
    },
    {
      key: 'deep',
      label: 'Basin depth',
      min: 20,
      max: 150,
      step: 10,
      value: 50,
      show: (v) => `${(v / 100).toFixed(1)} m`,
    },
  ],
  extra: () => ({ own: null }),
  restore: (r) => ({
    own: Array.isArray(r.own)
      ? r.own.filter((i) => Number.isInteger(i) && i >= 0 && i < 2400).slice(0, 60)
      : null,
  }),
  scenes: [
    { name: 'Summer shower', set: { rain: 25, soak: 60 } },
    { name: 'Hurricane', set: { rain: 100, soak: 20 } },
    { name: 'Paved over', set: { rain: 50, soak: 0 } },
  ],
  model(s) {
    const D = s.deep / 100,
      b = s.own ? new Set(s.own) : Water.best(land, s.count, s.rain, s.soak / 100, D),
      run = (x) => Water.flow(land, x, s.rain, s.soak / 100, D);
    return { b, ...run(b), even: run(Water.even(b.size)).kept };
  },
  click(s, x, y, r) {
    const i = Math.floor(y * 40) * 60 + Math.floor(x * 60),
      own = new Set(r.b);
    const hit = [...own].find(
      (k) => Math.abs((k % 60) - (i % 60)) <= 1 && Math.abs(Math.floor(k / 60) - Math.floor(i / 60)) <= 1,
    );
    if (hit !== undefined) own.delete(hit);
    else own.add(i);
    s.own = [...own];
    return true;
  },
  buttons: [
    {
      text: 'Find the best spots',
      run(s, _r, page) {
        s.own = null;
        page.update();
      },
    },
  ],
  anim: {
    label: 'Let it rain',
    ms: 6500,
    draw(g, w, _h, _s, r, t) {
      const c = w / 60;
      for (let k = 0; k < 520; k++) {
        let i = (k * 1237) % 2400,
          held = false;
        const steps = Math.floor(t * 85) - (k % 24);
        if (steps < 0) continue;
        for (let q = 0; q < steps && !held; q++) {
          if (r.b.has(i)) held = true;
          else {
            const d = land.down[i];
            if (d < 0) {
              i = -1;
              break;
            }
            i = d;
          }
        }
        if (i < 0) continue;
        g.fillStyle = held ? '#9fd8ff' : '#fff';
        g.beginPath();
        g.arc(
          ((i % 60) + 0.5) * c + ((k % 5) - 2) * 2,
          (Math.floor(i / 60) + 0.5) * c + ((k % 7) - 3) * 2,
          4.5,
          0,
          7,
        );
        g.fill();
      }
    },
  },
  headline: (_s, r) =>
    r.b.size
      ? `${r.b.size} ${r.b.size === 1 ? 'basin holds' : 'basins hold'} ${Math.round((r.kept / r.total) * 100)}% of the runoff`
      : 'With no basins, all the runoff leaves the site',
  facts: (s, r) => [
    ['Same number, evenly spaced', `${Math.round((r.even / r.total) * 100)}%`],
    ['Runoff from the storm', `${Math.round(r.total).toLocaleString('en-US')} m³`],
    ['Held in basins', `${Math.round(r.kept).toLocaleString('en-US')} m³`],
    ['Water each basin holds when full', `${Math.round(s.deep * 2.25)} m³`],
    ['Leaves on the east side', `${Math.round(r.left).toLocaleString('en-US')} m³`],
  ],
  draw(g, w, _h, _s, r) {
    const c = w / 60;
    land.z.forEach((z, i) => {
      const t = (z - lo) / (hi - lo),
        // Flat steps of height, like the layers of a cut paper model.
        step = Math.min(5, Math.floor(t * 6));
      g.fillStyle = ['#7ccf9a', '#9fdfb0', '#c0ecc6', '#dcf5da', '#eefaea', '#ffffff'][step];
      g.fillRect((i % 60) * c, Math.floor(i / 60) * c, c + 1, c + 1);
    });
    const top = Math.max(...r.q, 1);
    g.lineCap = 'round';
    r.q.forEach((q, i) => {
      const d = land.down[i];
      if (d < 0 || q < top * 0.004) return;
      g.strokeStyle = `rgba(31,63,224,${0.3 + 0.7 * Math.sqrt(q / top)})`;
      g.lineWidth = 1 + 13 * Math.sqrt(q / top);
      g.beginPath();
      g.moveTo(((i % 60) + 0.5) * c, (Math.floor(i / 60) + 0.5) * c);
      g.lineTo(((d % 60) + 0.5) * c, (Math.floor(d / 60) + 0.5) * c);
      g.stroke();
    });
    r.b.forEach((i) => {
      g.fillStyle = '#e3202b';
      g.strokeStyle = '#fff';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(((i % 60) + 0.5) * c, (Math.floor(i / 60) + 0.5) * c, c * 1.15, 0, 7);
      g.fill();
      g.stroke();
    });
  },
  caption: 'Blue lines are runoff, wider where more water passes. Red circles are basins, 15 m across.',
  note: 'The land is invented and covers 300 by 200 m. Each cell drains to its lowest neighbor, the D8 method used in terrain analysis. The search adds one basin at a time, so its answer is good and not guaranteed to be the best possible.',
});
