const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../src/models.js');
const near = (a, b, e) => assert.ok(Math.abs(a - b) <= e, `${a} is not within ${e} of ${b}`);
test('water: every drop is held, ponded or leaves', () => {
  const l = M.Water.land();
  for (const b of [new Set(), M.Water.best(l, 6, 50, 0.4, 0.5)]) {
    const f = M.Water.flow(l, b, 50, 0.4, 0.5);
    near(f.kept + f.left + f.pond, f.total, 1e-6);
  }
});
test('water: chosen spots beat evenly spaced ones', () => {
  const l = M.Water.land(),
    f = (b) => M.Water.flow(l, b, 50, 0.4, 0.5).kept;
  for (const n of [3, 6, 10]) assert.ok(f(M.Water.best(l, n, 50, 0.4, 0.5)) > 2 * f(M.Water.even(n)));
});
test('crossing: a bridge never makes the route harder, and the path is unbroken', () => {
  const l = M.Crossing.land(),
    none = M.Crossing.route(l, null).cost;
  M.Crossing.scan(l).forEach((c) => assert.ok(c <= none));
  const p = M.Crossing.route(l, 14).path;
  p.slice(1).forEach((i, k) => assert.ok(M.around(i, 60, 40).includes(p[k])));
});
test('crossing: on plain ground the cost is the straight line', () => {
  const l = Array(2400).fill('forest');
  assert.equal(M.Crossing.route(l, null).cost, 60);
});
test('fire: wider breaks protect better, and wind makes them worse', () => {
  const f = (width, wind) => M.Fire.burn({ dryness: 0.55, wind, at: 40, width }).reached;
  assert.ok(f(0, 0.2) > f(3, 0.2) && f(3, 0.2) > f(6, 0.2));
  assert.ok(f(6, 1) > f(6, 0.2));
});
test('form: gets stiffer while the material stays the same', () => {
  const m = M.Form.start({ nx: 30, ny: 12, share: 0.4 });
  for (let i = 0; i < 20; i++) M.Form.step(m);
  assert.ok(m.history.at(-1) < m.history[0] / 2);
  near(m.x.reduce((a, b) => a + b) / m.x.length, 0.4, 0.002);
});
test('form: the solver matches a beam it can be checked against', () => {
  const m = M.Form.start({ nx: 40, ny: 8, share: 1, load: 0.5 });
  M.Form.solve(m);
  const tip = 2 * (40 * 9 + 4) + 1,
    beam = (40 ** 3 * 12) / (3 * 8 ** 3) + (40 / 8) * 1.2 * 2.6;
  near(m.u[tip] / beam, 1, 0.05);
});
test('knit: the instructions rebuild the exact plan', () => {
  for (const o of [
    {
      points: [
        [0, 44],
        [0.5, 30],
        [1, 40],
      ],
      most: 1,
    },
    {
      points: [
        [0, 60],
        [0.5, 10],
        [1, 60],
      ],
      most: 3,
    },
    {
      points: [
        [0, 20],
        [0.5, 20],
        [1, 20],
      ],
      most: 1,
    },
  ]) {
    const plan = M.Knit.plan({ height: 48, stitches: 2.8, rows: 3.8, ...o }),
      rows = [];
    let now;
    for (const line of M.Knit.text(plan)) {
      let q;
      if ((q = line.match(/^Cast on (\d+)/))) {
        now = +q[1];
        rows[0] = now;
      } else if ((q = line.match(/^Rows? (\d+)(?: to (\d+))?: knit even/)))
        for (let r = +q[1]; r <= +(q[2] || q[1]); r++) rows[r - 1] = now;
      else if (
        (q = line.match(
          /^Rows? (\d+)(?: to (\d+))?: (in|de)crease (\d+) each side(?: every (?:(\d+) )?rows?, (\d+) times)?/,
        ))
      ) {
        const gap = +(q[5] || 1),
          times = +(q[6] || 1);
        for (let t = 0; t < times; t++) {
          now += (q[3] === 'in' ? 2 : -2) * +q[4];
          for (let r = +q[1] + t * gap; r < +q[1] + (t + 1) * gap && r <= +(q[2] || q[1]); r++)
            rows[r - 1] = now;
        }
      }
    }
    assert.deepEqual(
      rows,
      plan.map((p) => p.stitches),
    );
  }
});
test('skin: the hot side opens more', () => {
  const m = M.Skin.start();
  M.Skin.step(m, 'right', 1, 4000);
  assert.ok(M.Skin.open(m, 0.75, 1) > 1.8 * M.Skin.open(m, 0, 0.25));
});
test('years: cover stays between none and all, and one plant alone fills the ground', () => {
  for (const mix of [
    [1, 1, 1, 1],
    [0, 2, 0, 1],
  ])
    M.Years.run({ mix })
      .flat()
      .forEach((v) => assert.ok(v >= 0 && v <= 1));
  assert.ok(M.Years.run({ mix: [1, 0, 0, 0] })[30][0] > 0.98);
  near(M.Years.variety([1, 1, 1, 1]), 4, 1e-9);
});
test('sun: noon height is 90 minus latitude plus the tilt', () => {
  near(M.Sun.place(172, 12).altitude, 90 - 40.66 + 23.45, 0.1);
  near(M.Sun.place(355, 12).altitude, 90 - 40.66 - 23.45, 0.1);
  near(M.Sun.place(80, 12).azimuth, 180, 0.5);
  assert.ok(M.Sun.place(172, 9).azimuth < 180);
});
test('sun: shade falls to the north of a building', () => {
  const h = M.Sun.hours([[20, 14, 8, 6, 12]], 80);
  assert.ok(h[11 * 48 + 24] < h[23 * 48 + 24]);
});
test('loophole: the count rule wins its own score and loses the check', () => {
  const a = M.Loophole.run('count'),
    b = M.Loophole.run('honest');
  assert.equal(a.score, 1);
  assert.ok(b.alive > 3 * a.alive);
});
test('fire: a replay never burns the break and never lights a cell twice', () => {
  for (let seed = 1; seed < 20; seed++) {
    const all = M.Fire.once({ dryness: 0.6, wind: 0.5, at: 30, width: 5, seed }).flat();
    assert.equal(new Set(all).size, all.length);
    assert.ok(all.every((i) => i % 60 < 30 || i % 60 >= 35));
  }
});
test('sun: the shadow at noon points north and matches the height of the sun', () => {
  const s = M.Sun.shadow([10, 10, 4, 4, 10], 80, 12),
    top = Math.min(...s.map((p) => p[1]));
  near(10 - top, 10 / Math.tan((M.Sun.place(80, 12).altitude * Math.PI) / 180), 0.05);
  assert.equal(M.Sun.shadow([10, 10, 4, 4, 10], 80, 2), null);
});
test('skin: openings gather around a warm point', () => {
  const m = M.Skin.start(),
    heat = M.Skin.spots([[0.15, 0.5]]);
  M.Skin.step(m, heat, 1, 4000);
  assert.ok(M.Skin.open(m, 0.05, 0.25) > 1.4 * M.Skin.open(m, 0.7, 0.95));
});
test('crossing: a wider bridge is never harder to reach', () => {
  const l = M.Crossing.land(),
    a = M.Crossing.scan(l, 1),
    b = M.Crossing.scan(l, 7);
  a.forEach((c, i) => assert.ok(b[i] <= c));
});
