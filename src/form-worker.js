/* Solves the shape away from the page and sends back each round to draw. */
importScripts('models.js');
self.addEventListener('message', ({ data }) => {
  const m = Models.Form.start(data);
  do {
    Models.Form.step(m);
    postMessage({ x: m.x, round: m.round, change: m.change, history: m.history });
  } while (m.round < 45 && m.change > 0.02);
  close();
});
