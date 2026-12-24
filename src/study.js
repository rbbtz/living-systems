/*
 * Builds a page from a short description: a headline, a picture, some controls and the facts behind it.
 * Also gives every page the same tools: starting points, play, a tray for comparing results, a link that holds the settings, and a saved picture.
 */
(() => {
  const el = (tag, props, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k === 'text') n.textContent = v;
      else if (k in n && k !== 'list') n[k] = v;
      else n.setAttribute(k, v);
    }
    n.append(...kids.filter(Boolean));
    return n;
  };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.Study = (d) => {
    document.title = d.title;
    const copy = (v) => (typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v),
      start = () => ({
        ...Object.fromEntries(d.controls.map((c) => [c.key, copy(c.value)])),
        ...(d.extra ? d.extra() : {}),
      });
    // A link can come from anyone, so every setting is checked against its control.
    function accept(raw) {
      const out = {};
      if (!raw || typeof raw !== 'object') return out;
      for (const c of d.controls) {
        const v = raw[c.key];
        if (v === undefined) continue;
        if (c.options) {
          if (c.options.some(([o]) => o === v)) out[c.key] = v;
        } else if (typeof c.value === 'boolean') {
          if (typeof v === 'boolean') out[c.key] = v;
        } else if (c.type === 'text') out[c.key] = String(v).slice(0, 400);
        else if (Number.isFinite(v)) out[c.key] = Math.min(c.max ?? Infinity, Math.max(c.min ?? 0, v));
      }
      return { ...out, ...(d.restore ? d.restore(raw) : {}) };
    }
    let s = start(),
      res,
      timer,
      playing = 0,
      kept = [];
    try {
      const h = location.hash.slice(1);
      if (h) s = { ...s, ...accept(JSON.parse(decodeURIComponent(h))) };
    } catch (_e) {
      /* use the starting settings */
    }
    const h1 = el('h1'),
      canvas = el('canvas', { width: d.width || 1200, height: d.height || 800 }),
      facts = el('dl'),
      form = el('div', { className: 'form' }),
      more = el('div', { className: 'more' }),
      said = el('span', { className: 'said', role: 'status' }),
      tray = el('div', { className: 'tray', hidden: true }),
      scenes = el('div', { className: 'scenes' });
    canvas.setAttribute('role', 'img');
    const g = canvas.getContext('2d');
    const paint = (t) => {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      d.draw(g, canvas.width, canvas.height, s, res);
      if (t !== undefined && d.anim) d.anim.draw(g, canvas.width, canvas.height, s, res, t);
    };
    const say = (t) => {
      said.textContent = t;
      clearTimeout(say.t);
      say.t = setTimeout(() => {
        said.textContent = '';
      }, 3500);
    };
    function update(fresh = true) {
      if (fresh) res = d.model(s, res);
      const line = d.headline(s, res);
      h1.textContent = line;
      canvas.setAttribute('aria-label', line);
      paint();
      if (d.mood) d.mood(document.body, s, res);
      facts.replaceChildren(
        ...(d.facts ? d.facts(s, res) : []).map(([a, b]) =>
          el('div', {}, el('dt', { text: a }), el('dd', { text: b })),
        ),
      );
      if (d.more) {
        more.replaceChildren(...d.more(s, res, el, () => update()));
        // Wide tables scroll sideways on phones, so keyboard users need to be able to reach them.
        if (more.querySelector('table') && !more.hasAttribute('tabindex'))
          for (const [k, v] of Object.entries({ tabindex: '0', role: 'region', 'aria-label': 'Details' }))
            more.setAttribute(k, v);
      }
    }
    function controls() {
      form.replaceChildren(
        ...d.controls
          .filter((c) => c.label && !(c.when && !c.when(s)))
          .map((c) => {
            const id = `c-${c.key}`,
              label = el('label', { htmlFor: id, text: c.label });
            if (c.options) {
              const i = el('select', { id });
              c.options.forEach(([v, t]) => i.append(el('option', { value: v, text: t })));
              i.value = s[c.key];
              i.onchange = () => {
                s[c.key] = i.value;
                if (c.redo) controls();
                restart();
              };
              return el('div', {}, label, i);
            }
            if (typeof c.value === 'boolean') {
              const i = el('input', { id, type: 'checkbox', checked: s[c.key] });
              i.onchange = () => {
                s[c.key] = i.checked;
                restart();
              };
              return el('div', { className: 'tick' }, i, label);
            }
            if (c.type) {
              const i = el('input', { id, type: c.type, value: s[c.key] });
              if (c.type === 'number') {
                i.min = c.min ?? 0;
                i.step = c.step || 'any';
              }
              i.oninput = () => {
                if (
                  c.type === 'number' &&
                  (i.value === '' || Number(i.value) < (c.min ?? 0) || Number(i.value) > (c.max ?? Infinity))
                )
                  return;
                s[c.key] = c.type === 'number' ? Number(i.value) : i.value;
                restart();
              };
              return el('div', { className: c.type === 'text' ? 'num wide' : 'num' }, label, i);
            }
            const out = el('b', { text: c.show ? c.show(s[c.key]) : s[c.key] }),
              i = el('input', { id, type: 'range', min: c.min, max: c.max, step: c.step || 1 });
            i.value = s[c.key];
            i.oninput = () => {
              stop();
              s[c.key] = Number(i.value);
              out.textContent = c.show ? c.show(s[c.key]) : s[c.key];
              if (c.light) update();
              else restart();
            };
            label.append(out);
            return el('div', {}, label, i);
          }),
      );
      scenes.replaceChildren(
        ...(d.scenes || []).map(({ name, set }) =>
          el('button', {
            type: 'button',
            text: name,
            onclick: () => {
              s = { ...s, ...(d.extra ? d.extra() : {}), ...copy(set) };
              controls();
              restart();
            },
          }),
        ),
      );
    }
    // Move one control through its range, or run a short animation over the picture.
    const go = el('button', { type: 'button', className: 'go' }),
      restLabel = d.play ? d.play.label : d.anim ? d.anim.label : '';
    function stop() {
      if (!playing) return;
      cancelAnimationFrame(playing);
      clearTimeout(playing);
      playing = 0;
      go.textContent = restLabel;
    }
    function play() {
      if (playing) {
        stop();
        paint();
        return;
      }
      go.textContent = 'Stop';
      if (d.play) {
        const c = d.controls.find((x) => x.key === d.play.key),
          i = document.getElementById(`c-${c.key}`);
        if (s[c.key] >= c.max) s[c.key] = c.min;
        const tick = () => {
          s[c.key] = Math.min(c.max, s[c.key] + (c.step || 1));
          i.value = s[c.key];
          const b = document.querySelector(`label[for=c-${c.key}] b`);
          if (b) b.textContent = c.show ? c.show(s[c.key]) : s[c.key];
          update();
          if (s[c.key] >= c.max) {
            playing = 0;
            go.textContent = restLabel;
            return;
          }
          playing = setTimeout(tick, d.play.pace || 90);
        };
        playing = setTimeout(tick, 10);
        return;
      }
      if (d.anim.begin) d.anim.begin(s, res);
      const t0 = performance.now(),
        ms = d.anim.ms || 4000;
      const frame = (now) => {
        const t = Math.min(1, (now - t0) / ms);
        paint(calm ? 1 : t);
        if (t >= 1 || calm) {
          playing = 0;
          go.textContent = restLabel;
          if (!d.anim.hold)
            setTimeout(() => {
              if (!playing) paint();
            }, 900);
          return;
        }
        playing = requestAnimationFrame(frame);
      };
      playing = requestAnimationFrame(frame);
    }
    go.textContent = restLabel;
    go.onclick = play;
    function keep() {
      const t = el('canvas', { width: 480, height: Math.round((480 * canvas.height) / canvas.width) });
      t.getContext('2d').drawImage(canvas, 0, 0, t.width, t.height);
      kept.push({
        t,
        line: h1.textContent,
        s: copy(s),
        f: [...facts.querySelectorAll('div')]
          .slice(0, 3)
          .map((x) => [x.children[0].textContent, x.children[1].textContent]),
      });
      if (kept.length > 4) kept.shift();
      showKept();
    }
    function showKept() {
      tray.hidden = !kept.length;
      tray.replaceChildren(
        el('h2', { text: 'Kept to compare' }),
        el(
          'div',
          { className: 'keeps' },
          ...kept.map((k, i) =>
            el(
              'article',
              {},
              k.t,
              el('b', { text: k.line }),
              el('p', { text: k.f.map(([a, b]) => `${a}: ${b}`).join('. ') }),
              el('button', {
                type: 'button',
                text: 'Go back to this',
                onclick: () => {
                  s = copy(k.s);
                  controls();
                  restart();
                },
              }),
              el('button', {
                type: 'button',
                className: 'quiet',
                text: 'Remove',
                onclick: () => {
                  kept.splice(i, 1);
                  showKept();
                },
              }),
            ),
          ),
        ),
      );
    }
    let halt = null;
    // The first drawing happens before the page is shown, so the headline never pushes the layout down.
    function restart(first) {
      stop();
      clearTimeout(timer);
      if (halt) halt();
      halt = null;
      if (d.step) {
        res = undefined;
        update();
        loop();
      } else if (first) update();
      else timer = setTimeout(() => update(), 15);
    }
    // A page can hand its steps to a background worker. If the browser blocks workers, the steps run here.
    function loop() {
      const mine = d.away?.(
        s,
        res,
        (part) => {
          Object.assign(res, part);
          update(false);
        },
        inline,
      );
      if (mine) halt = mine;
      else inline();
    }
    function inline() {
      timer = setTimeout(() => {
        if (d.step(s, res)) {
          update(false);
          inline();
        } else update(false);
      }, d.pace || 16);
    }
    const file = (name, href) => {
      const a = el('a', { href, download: name });
      document.body.append(a);
      a.click();
      a.remove();
    };
    const api = {
      update,
      controls,
      canvas,
      restart,
      say,
      copy: async (text, ok) => {
        try {
          await navigator.clipboard.writeText(text);
          say(ok || 'Copied');
        } catch (_e) {
          say('Your browser blocked copying');
        }
      },
      save(name, type, text) {
        const u = URL.createObjectURL(new Blob([text], { type }));
        file(name, u);
        setTimeout(() => URL.revokeObjectURL(u), 1000);
      },
    };
    if (d.click) {
      canvas.classList.add('hand');
      let down = false,
        last = '';
      const hit = (e, first) => {
        const r = canvas.getBoundingClientRect(),
          x = (e.clientX - r.left) / r.width,
          y = (e.clientY - r.top) / r.height,
          k = `${Math.floor(x * 60)},${Math.floor(y * 40)}`;
        if (x < 0 || y < 0 || x >= 1 || y >= 1 || (!first && k === last)) return;
        last = k;
        if (d.click(s, x, y, res, first)) {
          if (d.step) restart();
          else update();
          if (d.redraw) controls();
        }
      };
      canvas.onpointerdown = (e) => {
        stop();
        down = Boolean(d.drag);
        if (down) {
          canvas.setPointerCapture(e.pointerId);
          e.preventDefault();
        }
        hit(e, true);
      };
      canvas.onpointermove = (e) => {
        if (down) hit(e, false);
      };
      canvas.onpointerup = canvas.onpointercancel = () => {
        down = false;
      };
      if (d.drag) canvas.style.touchAction = 'none';
    }
    const plain = (text, onclick) => el('button', { type: 'button', className: 'plain', text, onclick });
    const bar = el(
      'div',
      { className: 'buttons' },
      restLabel ? go : null,
      ...(d.buttons || []).map((b) =>
        el('button', { type: 'button', text: b.text, onclick: () => b.run(s, res, api) }),
      ),
      plain('Keep to compare', keep),
      plain('Copy a link', () => {
        const u = `${location.href.split('#')[0]}#${encodeURIComponent(JSON.stringify(s))}`;
        api.copy(u, 'Link copied');
      }),
      plain('Save the picture', () =>
        file(
          `${d.title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '')}.png`,
          canvas.toDataURL(),
        ),
      ),
      plain('Start over', () => {
        s = start();
        history.replaceState(null, '', location.pathname + location.search);
        controls();
        restart();
      }),
      said,
    );
    document.body.className = d.look || '';
    document.body.append(
      el(
        'main',
        {},
        el(
          'p',
          { className: 'back' },
          el('a', { href: '../index.html', text: window.HOME || 'All studies' }),
          el('span', { text: d.title }),
        ),
        el('div', { className: 'head' }, h1, el('p', { className: 'lede', text: d.lede })),
        el(
          'div',
          { className: 'desk' },
          el(
            'div',
            { className: 'picture' },
            canvas,
            d.caption && el('p', { className: 'cap', text: d.caption }),
          ),
          el('div', { className: 'side' }, d.scenes && scenes, form, facts),
          bar,
        ),
        more,
        tray,
        el(
          'footer',
          {},
          el('p', { text: d.note }),
          el(
            'p',
            {},
            'By ',
            el('a', { href: 'https://github.com/rbbtz', text: 'Rob Betz' }),
            '. ',
            el('a', {
              href: `https://github.com/rbbtz/${location.pathname.split('/').slice(-3)[0]}`,
              text: 'See the code',
            }),
            '.',
          ),
        ),
      ),
    );
    controls();
    restart(true);
    if (document.fonts)
      document.fonts.ready.then(() => {
        if (res) paint();
      });
  };
})();
