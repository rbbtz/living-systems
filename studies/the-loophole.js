const { Loophole } = Models,
  RULES = [
    ['count', 'Plant as many trees as possible'],
    ['kinds', 'Include as many species as possible'],
    ['honest', 'Trees alive after ten years, spread across species'],
  ],
  runs = Object.fromEntries(RULES.map(([k]) => [k, Loophole.run(k)]));
const NAMES = ['Green', 'Gold', 'Purple', 'Red', 'Blue'],
  result = (s) =>
    s.rule === 'mine'
      ? { p: s.mine, score: Loophole.score.honest(s.mine), ...Loophole.survive(s.mine) }
      : runs[s.rule];
Study({
  title: 'The loophole in the score',
  look: 'ledger',
  lede: 'A search gives you what you ask for, not what you meant. The same search plants this plot three times. Only the scoring rule changes. Then try to beat it yourself.',
  controls: [
    {
      key: 'rule',
      label: 'What the search is told to do',
      options: [...RULES, ['mine', 'Nothing. I will plant it myself']],
      value: 'count',
      redo: true,
    },
    {
      key: 'kind',
      label: 'Species to plant',
      options: [...NAMES.map((n, i) => [String(i), n]), ['-1', 'Dig one up']],
      value: '0',
      when: (s) => s.rule === 'mine',
    },
    { key: 'later', label: 'Show the plot ten years later', value: false },
  ],
  extra: () => ({ mine: Array(384).fill(-1) }),
  restore: (r) => ({
    mine:
      Array.isArray(r.mine) &&
      r.mine.length === 384 &&
      r.mine.every((k) => Number.isInteger(k) && k >= -1 && k < 5)
        ? r.mine
        : Array(384).fill(-1),
  }),
  drag: true,
  click(s, x, y) {
    const i = Math.floor(y * 16) * 24 + Math.floor(x * 24);
    if (s.rule !== 'mine') {
      s.mine = runs[s.rule].p.slice();
      s.rule = 'mine';
      s.mine[i] = Number(s.kind);
      document.getElementById('c-rule').value = 'mine';
      return true;
    }
    if (s.mine[i] === Number(s.kind)) return false;
    s.mine[i] = Number(s.kind);
    return true;
  },
  redraw: true,
  model: (s) => result(s),
  headline: (s, r) =>
    s.rule === 'mine'
      ? r.trees
        ? `You planted ${r.trees} trees. About ${Math.round(r.alive)} will live.`
        : 'Click the plot to plant your first tree'
      : s.rule === 'count'
        ? `A perfect score, and ${Math.round((1 - r.alive / r.trees) * 100)}% of the trees die`
        : s.rule === 'kinds'
          ? `A perfect score, with only ${r.trees} trees`
          : `${Math.round(r.alive)} trees survive, evenly across five species`,
  facts: (s, r) => [
    [
      'Score on its own rule',
      s.rule === 'honest'
        ? 'Best found'
        : s.rule === 'mine'
          ? `${Math.round((r.score / runs.honest.score) * 100)}% of the best plan`
          : `${Math.round(r.score * 100)}%`,
    ],
    ['Trees planted', r.trees],
    ['Expected alive in ten years', Math.round(r.alive)],
    ['Species sharing the plot', `${r.kinds.toFixed(1)} of 5`],
  ],
  more: (_s, _r, el) => {
    const t = el('table', {});
    t.append(
      el('tr', {}, ...['Rule', 'Planted', 'Alive in ten years', 'Species'].map((x) => el('th', { text: x }))),
    );
    RULES.forEach(([k, n]) =>
      t.append(
        el(
          'tr',
          {},
          ...[n, runs[k].trees, Math.round(runs[k].alive), `${runs[k].kinds.toFixed(1)} of 5`].map((x) =>
            el('td', { text: x }),
          ),
        ),
      ),
    );
    return [el('h2', { text: 'The same check, applied to all three' }), t];
  },
  draw(g, w, h, s, r) {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ddd6ee';
    g.lineWidth = 2;
    for (let a = 0; a <= 24; a++) {
      g.beginPath();
      g.moveTo((a * w) / 24, 0);
      g.lineTo((a * w) / 24, h);
      g.stroke();
    }
    for (let a = 0; a <= 16; a++) {
      g.beginPath();
      g.moveTo(0, (a * h) / 16);
      g.lineTo(w, (a * h) / 16);
      g.stroke();
    }
    const c = w / 24,
      rnd = Models.random(11);
    r.p.forEach((k, i) => {
      const roll = rnd();
      if (k < 0) return;
      const n = Models.around(i, 24, 16, true),
        crowd = n.filter((j) => r.p[j] >= 0).length,
        same = n.filter((j) => r.p[j] === k).length,
        live = Math.max(0.02, 1 - Math.max(0, crowd - 2) * 0.17 - same * 0.05),
        x = ((i % 24) + 0.5) * c,
        y = (Math.floor(i / 24) + 0.5) * c;
      if (s.later && roll > live) {
        g.strokeStyle = '#a59a86';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(x - 6, y - 6);
        g.lineTo(x + 6, y + 6);
        g.moveTo(x + 6, y - 6);
        g.lineTo(x - 6, y + 6);
        g.stroke();
        return;
      }
      g.fillStyle = Loophole.KINDS[k];
      g.beginPath();
      g.arc(x, y, c * (s.later ? 0.5 : 0.36), 0, 7);
      g.fill();
    });
  },
  caption: 'Each color is a species. After ten years, an x marks a tree that did not make it.',
  note: 'Survival falls when more than two of the eight neighboring spots are planted, and a little more when neighbors are the same species. Those rates are assumptions. The point is the method: write a check the search never sees, then run every plan through it.',
});
