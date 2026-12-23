/* Builds a study page from a short description: a headline, a picture, some controls and the facts behind it. */
(function () {
  const el = (tag, props, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props || {})) { if (k === 'text') n.textContent = v; else if (k in n && k !== 'list') n[k] = v; else n.setAttribute(k, v); } n.append(...kids.filter(Boolean)); return n; };
  window.Study = function (d) {
    document.title = d.title;
    const start = () => Object.fromEntries(d.controls.map((c) => [c.key, typeof c.value === 'object' ? JSON.parse(JSON.stringify(c.value)) : c.value]));
    let s = { ...start(), ...(d.extra ? d.extra() : {}) }, res, timer;
    const h1 = el('h1'), canvas = el('canvas', { width: d.width || 1200, height: d.height || 800 }), facts = el('dl'), form = el('div', { className: 'form' }), more = el('div', { className: 'more' });
    canvas.setAttribute('role', 'img'); const g = canvas.getContext('2d');
    const paint = () => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); d.draw(g, canvas.width, canvas.height, s, res); };
    function update(fresh = true) {
      if (fresh) res = d.model(s, res);
      const line = d.headline(s, res); h1.textContent = line; canvas.setAttribute('aria-label', line); paint();
      facts.replaceChildren(...(d.facts ? d.facts(s, res) : []).map(([a, b]) => el('div', {}, el('dt', { text: a }), el('dd', { text: b }))));
      if (d.more) more.replaceChildren(...d.more(s, res, el, () => update()));
    }
    function controls() {
      form.replaceChildren(...d.controls.filter((c) => c.label).map((c) => {
        const id = `c-${c.key}`, label = el('label', { htmlFor: id, text: c.label });
        if (c.options) { const i = el('select', { id }); c.options.forEach(([v, t]) => i.append(el('option', { value: v, text: t }))); i.value = s[c.key]; i.onchange = () => { s[c.key] = i.value; restart(); }; return el('div', {}, label, i); }
        if (typeof c.value === 'boolean') { const i = el('input', { id, type: 'checkbox', checked: s[c.key] }); i.onchange = () => { s[c.key] = i.checked; restart(); }; return el('div', { className: 'tick' }, i, label); }
        if (c.type) { const i = el('input', { id, type: c.type, value: s[c.key] }); if (c.type === 'number') { i.min = c.min ?? 0; i.step = c.step || 'any'; } i.oninput = () => { if (c.type === 'number' && (i.value === '' || Number(i.value) < (c.min ?? 0) || Number(i.value) > (c.max ?? Infinity))) return; s[c.key] = c.type === 'number' ? Number(i.value) : i.value; restart(); }; return el('div', { className: 'num' }, label, i); }
        const out = el('b', { text: c.show ? c.show(s[c.key]) : s[c.key] }), i = el('input', { id, type: 'range', min: c.min, max: c.max, step: c.step || 1 }); i.value = s[c.key];
        i.oninput = () => { s[c.key] = Number(i.value); out.textContent = c.show ? c.show(s[c.key]) : s[c.key]; restart(); }; label.append(out); return el('div', {}, label, i);
      }), el('p', { className: 'buttons' }, ...(d.buttons || []).map((b) => el('button', { type: 'button', text: b.text, onclick: () => { b.run(s, res, api); } })), el('button', { type: 'button', className: 'plain', text: 'Start over', onclick: () => { s = { ...start(), ...(d.extra ? d.extra() : {}) }; res = undefined; controls(); restart(); } })));
    }
    function restart() { clearTimeout(timer); if (d.step) { res = undefined; update(); loop(); } else timer = setTimeout(() => update(), 15); }
    function loop() { timer = setTimeout(() => { if (d.step(s, res)) { update(false); loop(); } else update(false); }, d.pace || 16); }
    const api = { update, controls, canvas, save(name, type, text) { const u = URL.createObjectURL(new Blob([text], { type })), a = el('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000); } };
    if (d.click) { canvas.style.cursor = 'crosshair'; canvas.onclick = (e) => { const r = canvas.getBoundingClientRect(); if (d.click(s, ((e.clientX - r.left) / r.width), ((e.clientY - r.top) / r.height), res)) update(); }; }
    document.body.append(el('main', {}, el('p', { className: 'back' }, el('a', { href: '../index.html', text: `All studies` }), el('span', { text: d.title })), h1, el('p', { className: 'lede', text: d.lede }), el('div', { className: 'desk' }, el('div', {}, canvas, d.caption && el('p', { className: 'cap', text: d.caption })), el('div', {}, form, facts)), more, el('footer', { text: d.note })));
    controls(); restart();
  };
})();
