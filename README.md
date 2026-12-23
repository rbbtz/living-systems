# Living Systems

**What changes when the client is a river, a forest or a bee?**

[Open the live page](https://rbbtz.github.io/living-systems/)

[![Test](https://github.com/rbbtz/living-systems/actions/workflows/test.yml/badge.svg)](https://github.com/rbbtz/living-systems/actions/workflows/test.yml)

![Nine studies, each in the colors of its own material](docs/screenshot.png)

Nine small studies in computational design and ecology. Each one builds a simple model, draws it and lets you push on the answer. The landscapes are invented, and every page states its assumptions.

## The studies

| Study | Question | What it shows |
|---|---|---|
| [Where water wants to go](https://rbbtz.github.io/living-systems/studies/water-path.html) | Where should six rain basins go? | In the right places they hold 38% of the runoff. Spaced evenly they hold 2% |
| [One bridge, where?](https://rbbtz.github.io/living-systems/studies/wildlife-crossing.html) | Where does one wildlife bridge help most? | The best spot takes 59% less effort to cross than the worst |
| [How wide is wide enough?](https://rbbtz.github.io/living-systems/studies/fire-break.html) | How wide should a firebreak be? | At 40 m, fire still reached homes in 63% of runs with moderate wind |
| [Only where it is needed](https://rbbtz.github.io/living-systems/studies/only-where-needed.html) | How much material can a part lose? | 35% of the material keeps 42% of the stiffness |
| [Knit to shape](https://rbbtz.github.io/living-systems/studies/knit-to-shape.html) | How does a shape become knitting instructions? | Rows, stitches and shaping from a few measurements |
| [A skin that opens where it is hot](https://rbbtz.github.io/living-systems/studies/skin-that-breathes.html) | Can one rule vary a surface? | A grown pattern with wider openings on the hot side |
| [Planting for sixty years](https://rbbtz.github.io/living-systems/studies/planting-for-sixty-years.html) | What does a planting become? | Four layers competing for light |
| [How many hours of sun](https://rbbtz.github.io/living-systems/studies/hours-of-sun.html) | Which plants suit which spot? | Sun and shade in Brooklyn through the year |
| [The loophole in the score](https://rbbtz.github.io/living-systems/studies/the-loophole.html) | Can a perfect score be a bad plan? | A plan scores 100% and loses 89% of its trees |

## Why the loophole matters

A search will satisfy the score you wrote, including the parts you got wrong. The last study asks for tree cover and variety, gets both and plants the trees so close together that most of them die. The fix is a separate check that the search never sees.

## Methods

- **Water:** each cell drains to its lowest neighbor (D8)
- **Crossing:** least-cost path, found with Dijkstra's method
- **Structure:** topology optimization, following Sigmund's 99-line code (2001)
- **Skin:** the Gray-Scott reaction and diffusion model
- **Sun:** solar position every 15 minutes at 40.66 degrees north

All nine models are plain functions in [`src/models.js`](src/models.js), and each has tests.

## How the design works

Each study takes its look from its subject:

- **Water** sits on contour lines from a survey map
- **Wildlife crossing** is a green highway sign
- **Fire** is charcoal and ember
- **Material** is an x-ray
- **Knitting** has a striped cuff
- **Skin** is soft and rounded
- **Planting** has tree rings
- **Sun** changes color with the time of day
- **Loophole** is a planting ledger

Underneath, all nine run on one page builder in [`src/study.js`](src/study.js). It gives every study the same tools: starting points, a tray for comparing results, a link that holds the settings and a saved picture. Most can also be played or edited by hand. You can let it rain, light one fire, walk a deer across the bridge or plant the trees yourself.

## Limits

- These are studies for thinking and are not engineering tools. The fire page in particular is not a safety tool.
- Effort, growth and survival rates are assumptions. Real work would fit them to field data.
- The knitting text is for a person to follow. It is not a file for a knitting machine.

## Related

[Site Trade-offs](https://github.com/rbbtz/site-tradeoffs) is the larger companion project. It is about how a person chooses between generated plans.

## Run it

Open `index.html` in a browser. There is nothing to install.

```
git clone https://github.com/rbbtz/living-systems
cd living-systems
npm test
```

## Quality checks

GitHub Actions runs these on every change:

| Check | Tool |
|---|---|
| Code style and common mistakes | [Biome](https://biomejs.dev) |
| Calculations | Node's built-in test runner |
| Every page in a real browser, at desktop and phone size | [Playwright](https://playwright.dev) |
| Accessibility rules, WCAG 2.1 AA | [axe](https://github.com/dequelabs/axe-core) |

The shape solver runs in a Web Worker, so the page never freezes while it works.

```
npm install
npm run lint
npm test
npm run e2e
```

## About

I'm [Rob Betz](https://github.com/rbbtz), a product manager in Brooklyn. I studied painting and art history, and I have long been interested in using code to express ideas.

MIT license.
