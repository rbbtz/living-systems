/* The nine models behind the studies. Pure functions, seeded so results repeat. */
((root) => {
  function random(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  // Smooth hills from a few random waves.
  function hills(w, h, seed, rough = 1) {
    const r = random(seed),
      k = Array.from({ length: 9 }, () => [r() * 0.22 * rough, r() * 0.22 * rough, r() * 6.3, 0.4 + r()]);
    return Array.from({ length: w * h }, (_, i) =>
      k.reduce((s, [a, b, c, d]) => s + d * Math.sin((i % w) * a + Math.floor(i / w) * b + c), 0),
    );
  }
  const around = (i, w, h, diagonal) => {
    const x = i % w,
      y = Math.floor(i / w),
      out = [];
    for (let b = -1; b <= 1; b++)
      for (let a = -1; a <= 1; a++)
        if ((a || b) && (diagonal || !a || !b) && x + a >= 0 && x + a < w && y + b >= 0 && y + b < h)
          out.push((y + b) * w + x + a);
    return out;
  };

  /* 1. Water: each cell sends its rain to its lowest neighbor. A basin keeps some. */
  const Water = {
    W: 60,
    H: 40,
    land() {
      const z = hills(60, 40, 12, 1.1).map(
        (v, i) => v * 1.1 + (60 - (i % 60)) * 0.32 + Math.abs(Math.floor(i / 60) - 20) * 0.1,
      );
      const down = z.map((_v, i) => {
        const n = around(i, 60, 40, true).reduce((a, b) => (z[b] < z[a] ? b : a), i);
        return n === i ? -1 : n;
      });
      return { z, down, order: z.map((_, i) => i).sort((a, b) => z[b] - z[a]) };
    },
    // rain in mm, soak is the share the ground absorbs, cells are 5 m wide, a basin is 15 m square
    flow(land, basins, rain, soak, depth) {
      const each = (rain / 1000) * 25 * (1 - soak),
        q = new Float64Array(2400).fill(each),
        hold = depth * 225;
      let kept = 0,
        left = 0,
        pond = 0;
      for (const i of land.order) {
        if (basins.has(i)) {
          const k = Math.min(q[i], hold);
          q[i] -= k;
          kept += k;
        }
        const d = land.down[i],
          x = i % 60;
        if (x === 59 || (d < 0 && (x === 0 || i < 60 || i >= 2340))) left += q[i];
        else if (d >= 0) q[d] += q[i];
        else pond += q[i];
      }
      return { q, kept, left, pond, total: each * 2400 };
    },
    // Add the basin that stops the most runoff. When several tie, take the one farthest from the others.
    best(land, count, rain, soak, depth) {
      const b = new Set(),
        away = (i) =>
          Math.min(
            99,
            ...[...b].map((k) => Math.hypot((k % 60) - (i % 60), Math.floor(k / 60) - Math.floor(i / 60))),
          );
      for (let k = 0; k < count; k++) {
        const now = Water.flow(land, b, rain, soak, depth),
          pool = [...now.q.keys()]
            .filter((i) => !b.has(i) && i % 60 < 57 && away(i) >= 4)
            .sort((x, y) => now.q[y] - now.q[x])
            .slice(0, 240);
        let top = null,
          val = 1e-9,
          far = 0;
        for (const i of pool) {
          b.add(i);
          const v = now.left - Water.flow(land, b, rain, soak, depth).left;
          b.delete(i);
          const a = away(i);
          if (v > val * 1.001 || (v > val * 0.999 && a > far)) {
            val = Math.max(v, val);
            far = a;
            top = i;
          }
        }
        if (top === null) break;
        b.add(top);
      }
      return b;
    },
    even(count) {
      const cols = Math.ceil(Math.sqrt(count * 1.5)),
        rows = Math.ceil(count / cols),
        b = new Set();
      for (let k = 0; k < count; k++)
        b.add(
          Math.floor(((k % cols) + 0.5) * (60 / cols)) +
            60 * Math.floor((Math.floor(k / cols) + 0.5) * (40 / rows)),
        );
      return b;
    },
  };

  /* 2. Crossing: the easiest route for an animal from the west side to the east side of a highway. */
  const Crossing = {
    W: 60,
    H: 40,
    ROAD: 30,
    land(seed = 4) {
      const v = hills(60, 40, seed, 1.5),
        t = [...v].sort((a, b) => a - b),
        a = t[960],
        b = t[1680];
      return v.map((x, i) => {
        const c = i % 60;
        return c === 30 || c === 31 ? 'road' : x < a ? 'forest' : x < b ? 'scrub' : 'farm';
      });
    },
    cost: { forest: 1, scrub: 3, farm: 12, road: 400 },
    route(land, row, width = 3) {
      const n = 2400,
        dist = new Float64Array(n).fill(Infinity),
        from = new Int32Array(n).fill(-1),
        done = new Uint8Array(n),
        open = (i) => land[i] === 'road' && row !== null && Math.abs(Math.floor(i / 60) - row) < width / 2,
        step = (i) => (open(i) ? 1 : Crossing.cost[land[i]]);
      const heap = [];
      const push = (d, i) => {
        heap.push([d, i]);
        let k = heap.length - 1;
        while (k) {
          const p = (k - 1) >> 1;
          if (heap[p][0] <= heap[k][0]) break;
          [heap[p], heap[k]] = [heap[k], heap[p]];
          k = p;
        }
      };
      const pop = () => {
        const t = heap[0],
          l = heap.pop();
        if (heap.length) {
          heap[0] = l;
          let k = 0;
          for (;;) {
            let c = 2 * k + 1;
            if (c >= heap.length) break;
            if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
            if (heap[k][0] <= heap[c][0]) break;
            [heap[c], heap[k]] = [heap[k], heap[c]];
            k = c;
          }
        }
        return t;
      };
      for (let y = 0; y < 40; y++) {
        const i = y * 60;
        if (land[i] !== 'farm') {
          dist[i] = step(i);
          push(dist[i], i);
        }
      }
      while (heap.length) {
        const [d, i] = pop();
        if (done[i]) continue;
        done[i] = 1;
        if (i % 60 === 59) {
          const path = [];
          for (let k = i; k >= 0; k = from[k]) path.push(k);
          return { cost: d, path };
        }
        for (const j of around(i, 60, 40)) {
          const v = d + step(j);
          if (v < dist[j]) {
            dist[j] = v;
            from[j] = i;
            push(v, j);
          }
        }
      }
      return { cost: Infinity, path: [] };
    },
    scan(land, width = 3) {
      return Array.from({ length: 40 }, (_, y) => Crossing.route(land, y, width).cost);
    },
  };

  /* 3. Fire: each burning cell may light its neighbors. Wind helps in one direction and carries embers over gaps. */
  const Fire = {
    W: 60,
    H: 40,
    // One fire, recorded as the cells that light at each step, so the page can replay it.
    once({ dryness, wind, at, width, embers = 0.012, seed = 1 }) {
      const r = random(seed * 101 + 7),
        lit = new Uint8Array(2400),
        steps = [];
      let front = [Math.floor(r() * 40) * 60 + Math.floor(r() * 5)];
      lit[front[0]] = 1;
      while (front.length) {
        steps.push(front);
        const next = [],
          spark = (j) => {
            if (!lit[j] && !(j % 60 >= at && j % 60 < at + width)) {
              lit[j] = 1;
              next.push(j);
            }
          };
        for (const i of front) {
          const x = i % 60;
          if (r() < embers * (1 + 3 * wind)) {
            const j = i + 2 + Math.floor(r() * (3 + 9 * wind));
            if (Math.floor(j / 60) === Math.floor(i / 60)) spark(j);
          }
          for (const j of around(i, 60, 40)) {
            const p = dryness * (j % 60 > x ? 1 + wind : j % 60 < x ? 1 - wind * 0.7 : 1);
            if (r() < p) spark(j);
          }
        }
        front = next;
      }
      return steps;
    },
    burn({ dryness, wind, at, width, embers = 0.012, runs = 160 }) {
      const hit = new Float64Array(2400),
        r = random(9);
      let homes = 0,
        area = 0;
      for (let k = 0; k < runs; k++) {
        const lit = new Uint8Array(2400);
        let front = [Math.floor(r() * 40) * 60 + Math.floor(r() * 5)];
        front.forEach((i) => {
          lit[i] = 1;
        });
        while (front.length) {
          const next = [];
          for (const i of front) {
            const x = i % 60;
            if (r() < embers * (1 + 3 * wind)) {
              const j = i + 2 + Math.floor(r() * (3 + 9 * wind));
              if (
                Math.floor(j / 60) === Math.floor(i / 60) &&
                !lit[j] &&
                !(j % 60 >= at && j % 60 < at + width)
              ) {
                lit[j] = 1;
                next.push(j);
              }
            }
            for (const j of around(i, 60, 40)) {
              if (lit[j]) continue;
              const xj = j % 60;
              if (xj >= at && xj < at + width) continue;
              const p = dryness * (xj > x ? 1 + wind : xj < x ? 1 - wind * 0.7 : 1);
              if (r() < p) {
                lit[j] = 1;
                next.push(j);
              }
            }
          }
          front = next;
        }
        let h = 0;
        for (let i = 0; i < 2400; i++)
          if (lit[i]) {
            hit[i]++;
            area++;
            if (i % 60 >= 52) h = 1;
          }
        homes += h;
      }
      return { hit: Array.from(hit, (v) => v / runs), reached: homes / runs, area: area / runs / 2400 };
    },
  };

  /* 4. Material only where it carries load: topology optimization by the SIMP method (after Sigmund's 99-line code, 2001). */
  const KE = (() => {
    const nu = 0.3,
      k = [
        1 / 2 - nu / 6,
        1 / 8 + nu / 8,
        -1 / 4 - nu / 12,
        -1 / 8 + (3 * nu) / 8,
        -1 / 4 + nu / 12,
        -1 / 8 - nu / 8,
        nu / 6,
        1 / 8 - (3 * nu) / 8,
      ],
      ix = [
        [0, 1, 2, 3, 4, 5, 6, 7],
        [1, 0, 7, 6, 5, 4, 3, 2],
        [2, 7, 0, 5, 6, 3, 4, 1],
        [3, 6, 5, 0, 7, 2, 1, 4],
        [4, 5, 6, 7, 0, 1, 2, 3],
        [5, 4, 3, 2, 1, 0, 7, 6],
        [6, 3, 4, 1, 2, 7, 0, 5],
        [7, 2, 1, 4, 3, 6, 5, 0],
      ];
    return ix.map((r) => r.map((c) => k[c] / (1 - nu * nu)));
  })();
  const Form = {
    start({ nx = 66, ny = 26, share = 0.4, load = 1, supports = 'wall' }) {
      const nodes = (nx + 1) * (ny + 1),
        dof = (x, y, d) => 2 * (x * (ny + 1) + y) + d,
        fixed = new Uint8Array(2 * nodes),
        f = new Float64Array(2 * nodes);
      if (supports === 'wall') {
        for (let y = 0; y <= ny; y++) {
          fixed[dof(0, y, 0)] = 1;
          fixed[dof(0, y, 1)] = 1;
        }
        f[dof(nx, Math.round(ny * load), 1)] = 1;
      } else {
        fixed[dof(0, ny, 0)] = 1;
        fixed[dof(0, ny, 1)] = 1;
        fixed[dof(nx, ny, 1)] = 1;
        for (let x = 0; x <= nx; x++) f[dof(x, 0, 1)] = 1 / (nx + 1);
      }
      const e = [];
      for (let x = 0; x < nx; x++)
        for (let y = 0; y < ny; y++)
          e.push([
            dof(x, y, 0),
            dof(x, y, 1),
            dof(x + 1, y, 0),
            dof(x + 1, y, 1),
            dof(x + 1, y + 1, 0),
            dof(x + 1, y + 1, 1),
            dof(x, y + 1, 0),
            dof(x, y + 1, 1),
          ]);
      return {
        nx,
        ny,
        share,
        fixed,
        f,
        e,
        u: new Float64Array(2 * nodes),
        x: new Float64Array(nx * ny).fill(share),
        round: 0,
        history: [],
        change: 1,
        deck: supports !== 'wall',
      };
    },
    solve(m) {
      const n = m.f.length,
        E = m.x.map((v) => 1e-3 + 0.999 * v ** 3),
        mul = (p) => {
          const out = new Float64Array(n);
          m.e.forEach((d, k) => {
            for (let a = 0; a < 8; a++) {
              let s = 0;
              for (let b = 0; b < 8; b++) s += KE[a][b] * p[d[b]];
              out[d[a]] += E[k] * s;
            }
          });
          for (let i = 0; i < n; i++) if (m.fixed[i]) out[i] = 0;
          return out;
        };
      const diag = new Float64Array(n);
      m.e.forEach((d, k) =>
        d.forEach((i, a) => {
          diag[i] += E[k] * KE[a][a];
        }),
      );
      const u = m.u,
        Au = mul(u),
        r = m.f.map((v, i) => (m.fixed[i] ? 0 : v - Au[i]));
      let z = r.map((v, i) => v / diag[i]),
        p = z.slice(),
        rz = r.reduce((s, v, i) => s + v * z[i], 0);
      const goal = 1e-3 * Math.hypot(...m.f.filter((v) => v));
      for (let k = 0; k < 400; k++) {
        let norm = 0;
        for (let i = 0; i < n; i++) norm += r[i] * r[i];
        if (Math.sqrt(norm) < goal) break;
        const Ap = mul(p);
        let pAp = 0;
        for (let i = 0; i < n; i++) pAp += p[i] * Ap[i];
        const a = rz / pAp;
        for (let i = 0; i < n; i++) {
          u[i] += a * p[i];
          r[i] -= a * Ap[i];
        }
        let next = 0;
        for (let i = 0; i < n; i++) {
          z[i] = r[i] / diag[i];
          next += r[i] * z[i];
        }
        const b = next / rz;
        rz = next;
        for (let i = 0; i < n; i++) p[i] = z[i] + b * p[i];
      }
    },
    step(m) {
      Form.solve(m);
      const { nx, ny, x, u } = m;
      let c = 0;
      const dc = new Float64Array(x.length);
      m.e.forEach((d, k) => {
        let s = 0;
        for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) s += u[d[a]] * KE[a][b] * u[d[b]];
        c += (1e-3 + 0.999 * x[k] ** 3) * s;
        dc[k] = -3 * 0.999 * x[k] ** 2 * s;
      });
      const R = 1.6,
        soft = dc.map((_, k) => {
          const a = Math.floor(k / ny),
            b = k % ny;
          let s = 0,
            w = 0;
          for (let i = Math.max(0, a - 1); i <= Math.min(nx - 1, a + 1); i++)
            for (let j = Math.max(0, b - 1); j <= Math.min(ny - 1, b + 1); j++) {
              const h = R - Math.hypot(a - i, b - j);
              if (h > 0) {
                s += h * x[i * ny + j] * dc[i * ny + j];
                w += h;
              }
            }
          return s / (w * Math.max(0.01, x[k]));
        });
      let lo = 0,
        hi = 1e6,
        next;
      while ((hi - lo) / (lo + hi) > 1e-4) {
        const mid = (lo + hi) / 2;
        let sum = 0;
        next = x.map((v, k) => {
          const t =
            m.deck && k % ny === 0
              ? 1
              : clamp(v * Math.sqrt(-soft[k] / mid), Math.max(0.01, v - 0.2), Math.min(1, v + 0.2));
          sum += t;
          return t;
        });
        if (sum > m.share * x.length) lo = mid;
        else hi = mid;
      }
      m.change = Math.max(...next.map((v, k) => Math.abs(v - x[k])));
      m.x = next;
      m.round++;
      m.history.push(c);
      return c;
    },
  };

  /* 5. Knit shaping: turn a width profile in centimeters into stitch counts and row by row instructions. */
  const Knit = {
    width(points, t) {
      for (let i = 1; i < points.length; i++)
        if (t <= points[i][0]) {
          const [a, u] = points[i - 1],
            [b, v] = points[i],
            k = (t - a) / (b - a || 1),
            s = k * k * (3 - 2 * k);
          return u + (v - u) * s;
        }
      return points[points.length - 1][1];
    },
    // Stitches change two at a time (one each side) so the piece stays centered.
    plan({ points, height, stitches, rows, most }) {
      const n = Math.round(height * rows),
        out = [];
      let now = 2 * Math.round((Knit.width(points, 0) * stitches) / 2);
      for (let r = 0; r < n; r++) {
        const want = 2 * Math.round((Knit.width(points, r / (n - 1)) * stitches) / 2),
          step = clamp(want - now, -2 * most, 2 * most);
        now += step;
        out.push({ row: r + 1, stitches: now, change: step, want });
      }
      return out;
    },
    text(plan) {
      const lines = [`Cast on ${plan[0].stitches} stitches.`];
      let i = 1;
      while (i < plan.length) {
        if (!plan[i].change) {
          let j = i;
          while (j < plan.length && !plan[j].change) j++;
          lines.push(
            `${j - i === 1 ? `Row ${plan[i].row}` : `Rows ${plan[i].row} to ${plan[j - 1].row}`}: knit even, ${plan[i].stitches} stitches.`,
          );
          i = j;
          continue;
        }
        const c = plan[i].change;
        let gap = 1;
        while (i + gap < plan.length && !plan[i + gap].change) gap++;
        let times = 1;
        while (
          i + times * gap < plan.length &&
          plan[i + times * gap].change === c &&
          plan.slice(i + (times - 1) * gap + 1, i + times * gap).every((p) => !p.change)
        )
          times++;
        const last = plan[i + (times - 1) * gap],
          word = `${c > 0 ? 'increase' : 'decrease'} ${Math.abs(c) / 2} each side`;
        lines.push(
          times === 1
            ? `Row ${plan[i].row}: ${word}, to ${last.stitches} stitches.`
            : `Rows ${plan[i].row} to ${last.row}: ${word} ${gap === 1 ? 'every row' : `every ${gap} rows`}, ${times} times, to ${last.stitches} stitches.`,
        );
        i += (times - 1) * gap + 1;
      }
      lines.push(`Bind off ${plan[plan.length - 1].stitches} stitches.`);
      return lines;
    },
  };

  /* 6. Skin: two chemicals react and spread (Gray and Scott, 1984). Heat changes the recipe, so openings grow where it is hot. */
  const Skin = {
    start(seed = 3, w = 150, h = 100) {
      const r = random(seed),
        a = new Float32Array(w * h).fill(1),
        b = new Float32Array(w * h);
      for (let k = 0; k < 90; k++) {
        const x = Math.floor(r() * (w - 6)),
          y = Math.floor(r() * (h - 6));
        for (let j = 0; j < 5; j++)
          for (let i = 0; i < 5; i++) {
            b[(y + j) * w + x + i] = 0.5;
            a[(y + j) * w + x + i] = 0.5;
          }
      }
      return { a, b, w, h, t: 0 };
    },
    // Heat from points someone placed: warmest at each point and cooler with distance.
    spots: (list, w = 150, h = 100) =>
      Float32Array.from({ length: w * h }, (_, i) =>
        Math.min(
          1,
          list.reduce(
            (s, [x, y]) => s + Math.exp(-(((i % w) - x * w) ** 2 + (Math.floor(i / w) - y * h) ** 2) / 420),
            0,
          ),
        ),
      ),
    heat: (x, w, side) => (side === 'left' ? 1 - x / (w - 1) : side === 'right' ? x / (w - 1) : 0.5),
    step(m, side, contrast, times = 12) {
      const { w, h } = m;
      for (let q = 0; q < times; q++) {
        const A = new Float32Array(m.a),
          B = new Float32Array(m.b);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const i = y * w + x,
              l = y * w + ((x + w - 1) % w),
              r = y * w + ((x + 1) % w),
              u = ((y + h - 1) % h) * w + x,
              d = ((y + 1) % h) * w + x,
              ar = A[i] * B[i] * B[i],
              hot = 0.5 + ((typeof side === 'string' ? Skin.heat(x, w, side) : side[i]) - 0.5) * contrast,
              f = 0.037,
              k = 0.0655 - 0.0065 * hot;
            m.a[i] = A[i] + 0.16 * (A[l] + A[r] + A[u] + A[d] - 4 * A[i]) - ar + f * (1 - A[i]);
            m.b[i] = B[i] + 0.08 * (B[l] + B[r] + B[u] + B[d] - 4 * B[i]) + ar - (k + f) * B[i];
          }
        m.t++;
      }
      return m;
    },
    open(m, from, to) {
      let n = 0,
        s = 0;
      for (let y = 0; y < m.h; y++)
        for (let x = Math.floor(from * m.w); x < to * m.w; x++) {
          n++;
          if (m.b[y * m.w + x] > 0.2) s++;
        }
      return s / n;
    },
  };

  /* 7. Years: four layers of planting share light and space. Taller layers shade the ones below. */
  const Years = {
    LAYERS: [
      ['Meadow', '#ffd21f', 1.4, 0.25],
      ['Shrubs', '#9be15d', 0.55, 0.5],
      ['Fast trees', '#19b36b', 0.34, 0.45],
      ['Slow trees', '#075c3b', 0.15, 1],
    ], // growth per year, how well it bears shade
    run({ mix, years = 60, thin = false }) {
      let c = mix.map((m) => m * 0.12);
      const out = [c.slice()];
      for (let y = 0; y < years; y++) {
        for (let k = 0; k < 10; k++) {
          const d = c.map((v, i) => {
            const shade = c.slice(i + 1).reduce((a, b) => a + b, 0),
              light = Math.max(0, 1 - shade * (1 - Years.LAYERS[i][3] * 0.85)),
              same = c[i];
            return Years.LAYERS[i][2] * v * (light - same) - (i === 2 ? 0.006 * y * 0.1 * v * 5 : 0);
          });
          c = c.map((v, i) => clamp(v + d[i] * 0.1));
        }
        if (thin && y % 10 === 9) c[2] *= 0.6;
        out.push(c.slice());
      }
      return out;
    },
    // Effective number of layers (exponential of Shannon entropy): 4 means all four share equally.
    variety(c) {
      const s = c.reduce((a, b) => a + b, 0) || 1;
      return Math.exp(-c.reduce((a, v) => a + (v > 1e-6 ? (v / s) * Math.log(v / s) : 0), 0));
    },
  };

  /* 8. Sun: where the sun is, and what is in its way. Angles in degrees, azimuth clockwise from north. */
  const Sun = {
    LAT: 40.66,
    place(day, hour, lat = 40.66) {
      const R = Math.PI / 180,
        dec = 23.45 * Math.sin(((360 * (284 + day)) / 365) * R) * R,
        H = 15 * (hour - 12) * R,
        L = lat * R,
        alt = Math.asin(Math.sin(L) * Math.sin(dec) + Math.cos(L) * Math.cos(dec) * Math.cos(H)),
        az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(L) - Math.tan(dec) * Math.cos(L));
      return { altitude: alt / R, azimuth: (az / R + 180 + 360) % 360 };
    },
    // Where a building's shadow falls at one moment: the corners of its roof, pushed away from the sun.
    shadow([bx, by, bw, bd, bh], day, hour) {
      const s = Sun.place(day, hour),
        R = Math.PI / 180;
      if (s.altitude < 3) return null;
      const len = bh / Math.tan(s.altitude * R),
        dx = -Math.sin(s.azimuth * R) * len,
        dy = Math.cos(s.azimuth * R) * len,
        base = [
          [bx, by],
          [bx + bw, by],
          [bx + bw, by + bd],
          [bx, by + bd],
        ],
        pts = [...base, ...base.map(([x, y]) => [x + dx, y + dy])].sort((a, b) => a[0] - b[0] || a[1] - b[1]),
        cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]),
        half = (l) => {
          const o = [];
          for (const p of l) {
            while (o.length > 1 && cross(o.at(-2), o.at(-1), p) <= 0) o.pop();
            o.push(p);
          }
          o.pop();
          return o;
        };
      return [...half(pts), ...half([...pts].reverse())];
    },
    // blocks: [x, y, width, depth, height] in meters, north is up
    hours(blocks, day, w = 48, h = 32, every = 0.25) {
      const out = new Float32Array(w * h),
        R = Math.PI / 180;
      for (let t = 4; t <= 20; t += every) {
        const s = Sun.place(day, t);
        if (s.altitude < 3) continue;
        const dx = Math.sin(s.azimuth * R),
          dy = -Math.cos(s.azimuth * R),
          rise = Math.tan(s.altitude * R);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            let lit = true;
            for (const [bx, by, bw, bd, bh] of blocks) {
              const px = x + 0.5,
                py = y + 0.5;
              if (px >= bx && px <= bx + bw && py >= by && py <= by + bd) {
                lit = false;
                break;
              }
              let a = 0,
                b = Infinity;
              for (const [p, d, lo, hi] of [
                [px, dx, bx, bx + bw],
                [py, dy, by, by + bd],
              ]) {
                if (Math.abs(d) < 1e-9) {
                  if (p < lo || p > hi) a = Infinity;
                } else {
                  const u = (lo - p) / d,
                    v = (hi - p) / d;
                  a = Math.max(a, Math.min(u, v));
                  b = Math.min(b, Math.max(u, v));
                }
              }
              if (a <= b && a * rise < bh) {
                lit = false;
                break;
              }
            }
            if (lit) out[y * w + x] += every;
          }
      }
      return out;
    },
  };

  /* 9. Loophole: a search maximizes whatever it is told to. Then the plan meets a check it was never shown. */
  const Loophole = {
    W: 24,
    H: 16,
    KINDS: ['#0b8449', '#ff8a1f', '#4a1fd6', '#e3202b', '#111111'],
    survive(p) {
      let alive = 0,
        trees = 0;
      const by = [0, 0, 0, 0, 0];
      p.forEach((k, i) => {
        if (k < 0) return;
        trees++;
        const n = around(i, 24, 16, true),
          crowd = n.filter((j) => p[j] >= 0).length,
          same = n.filter((j) => p[j] === k).length,
          s = clamp(1 - Math.max(0, crowd - 2) * 0.17 - same * 0.05, 0.02);
        alive += s;
        by[k] += s;
      });
      const e = by.filter((v) => v > 0).reduce((a, v) => a - (v / alive) * Math.log(v / alive), 0);
      return { trees, alive, kinds: alive ? Math.exp(e) : 0 };
    },
    score: {
      count: (p) => p.filter((k) => k >= 0).length / 384,
      kinds: (p) => new Set(p.filter((k) => k >= 0)).size / 5,
      honest: (p) => {
        const s = Loophole.survive(p);
        return (s.alive / 130) * (s.kinds / 5);
      },
    },
    run(rule, steps = 9000) {
      const r = random(4),
        p = new Array(384).fill(-1),
        f = Loophole.score[rule];
      for (let i = 0; i < 12; i++) p[Math.floor(r() * 384)] = Math.floor(r() * 2);
      let v = f(p);
      for (let k = 0; k < steps; k++) {
        const i = Math.floor(r() * 384),
          was = p[i];
        p[i] = Math.floor(r() * 6) - 1;
        const u = f(p);
        if (u > v || (u === v && rule === 'count' && p[i] === was)) v = u;
        else p[i] = was;
      }
      return { p, score: v, ...Loophole.survive(p) };
    },
  };
  const api = { random, hills, around, Water, Crossing, Fire, Form, Knit, Skin, Years, Sun, Loophole };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Models = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
