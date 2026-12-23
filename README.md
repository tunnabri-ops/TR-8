# TR-8

A CSS transition recipe toolkit. Twenty-two built-in transition recipes
(fade, slide, scale, flip, blur-in, stagger list, accordion height, modal
pop, toast slide, skeleton shimmer, underline grow, card lift, page fade,
drawer, tooltip, button press, image zoom, rotate icon, progress fill,
shake error, and more) stored as structured data, with generators that turn
them into copy-ready CSS.

Every generated recipe includes a `prefers-reduced-motion` fallback. That is
not an option you can forget to enable; the validator rejects any recipe
that does not define its reduced-motion behaviour.

Zero dependencies. Node.js 18 or newer.

Inspired by [Jakubantalik/transitions.dev](https://github.com/Jakubantalik/transitions.dev) —
an interactive collection of reusable CSS transitions. TR-8 takes the idea
in a tooling direction: recipes as data, generated output in three formats,
an easing sampler, and validation. All recipes and code here are original.

## Install

```sh
git clone <this-repo>
cd TR-8
node bin/tr8.js help
```

No install step and no dependencies. To get a `tr8` command on your PATH,
run `npm link` in the repo directory.

## Use

List the catalogue:

```sh
tr8 list
tr8 list --category feedback
tr8 show modal-pop
```

Generate CSS (all recipes, or just the ones you name):

```sh
tr8 css fade-in slide-up modal-pop
tr8 css --format vars --out transitions.css
tr8 css card-lift underline-grow --format tailwind
```

Formats:

- `plain` — self-contained classes. Class-triggered recipes toggle with
  `.is-active`; hover recipes use `:hover`/`:focus-visible`; the press
  recipe uses `:active`; keyframe recipes run when the class is present.
- `vars` — the same classes, with durations and easings read from
  `--tr8-duration-<id>` / `--tr8-ease-<id>` variables declared in a
  `:root` theme block you can override.
- `tailwind` — utility-class strings using arbitrary values, plus notes.
  Tailwind cannot express custom keyframes as utilities, so those recipes
  point you at the `@keyframes` block from the plain output, and the notes
  include the `motion-reduce:` classes you need (the plain and vars
  formats handle reduced motion for you).

Generate a standalone demo page for a chosen set:

```sh
tr8 demo fade-in stagger-list shake-error --out demo.html
```

The file is self-contained: inline CSS, one card per recipe, toggle buttons
for class-triggered recipes, no external requests.

Validate your own recipe JSON (see `examples/custom-recipe.json`):

```sh
tr8 validate examples/custom-recipe.json
tr8 validate examples/invalid-recipe.json   # exits 1, lists every problem
```

The validator flags unknown CSS properties, unknown easings, bad durations,
layout properties animated per-frame (width, top, ...), unknown top-level
keys, and missing reduced-motion handling.

Sample an easing curve (cubic-bezier evaluation):

```sh
tr8 easing ease-out
tr8 easing 0.22,1,0.36,1 --samples 21
tr8 easing out-back --svg > curve.svg
```

Ask for a timing recommendation:

```sh
tr8 recommend --distance 240 --size 360 --kind entrance
```

The recommendation is a stated heuristic, printed with its working:
140ms base + 0.55ms per px travelled (capped) + 0.15ms per px of element
size (capped), clamped to 120–600ms. Easing follows the motion kind:
entrances decelerate, exits accelerate, moves ease at both ends.

## Local studio

```sh
tr8 serve            # http://127.0.0.1:4178/
tr8 serve --port 8080
```

Live preview cards for every recipe, category filter, format picker, and a
copy button for the selected set. Binds to 127.0.0.1 only.

## Library

```js
const {
  listRecipes, getRecipe, generateCss, generateDemoHtml,
  validateRecipe, sampleEasing, easingSvgPath, recommendTiming,
} = require('./src/index');

const css = generateCss(['fade-in', 'drawer'], 'vars');
const { points } = sampleEasing('out-expo', 21);
const timing = recommendTiming({ distancePx: 240, elementSizePx: 360, kind: 'entrance' });
```

## MCP server

```sh
tr8 mcp
```

A stdio MCP server (JSON-RPC 2.0, newline-delimited) exposing
`list_recipes`, `get_recipe`, `generate_css`, `generate_demo`,
`validate_recipe`, `sample_easing`, and `recommend_timing`. Read/generate
only; it writes no files and makes no network requests. `SKILL.md`
describes the same surface for agent use.

## Recipe format

A recipe is plain data: `id`, `name`, `category`, `description`,
`duration` (ms), `easing` (a known name or `[x1, y1, x2, y2]`),
`trigger` (`class` | `hover` | `active` | `auto`), `kind`
(`transition` | `keyframes`), `properties`, `from`/`to` state objects (or
keyframe `stops`), and a required `reduced` block:
`{ "strategy": "fade" | "instant" | "static", "duration": 120 }`.
Optional fields cover stagger delays (`delayStep`), pseudo-elements
(`pseudo`, `hostExtra`), and static declarations (`extra`).
`examples/custom-recipe.json` is a complete working example.

## Tests

```sh
npm test
```

Node's built-in test runner. Covers bezier endpoints, monotonicity and
overshoot, CSS generation in all three formats (including a
reduced-motion block per recipe), validator failures, the timing
heuristic, the MCP handler, and the studio HTTP API.

## Limits

- The studio is API-tested only; it has not been visually browser-tested.
  The generated demo page and studio use the same generated CSS the tests
  assert on, but layout and preview behaviour in a real browser are
  unverified.
- Tailwind output is class strings and notes, not a Tailwind plugin; it
  assumes arbitrary values are enabled (the default) and that you add the
  `motion-reduce:` classes the notes specify.
- The timing recommendation is a heuristic with its formula printed, not a
  measured optimum for your interface. Treat it as a starting point.
- Recipes cover common interaction patterns with fixed distances (16px
  rise, 24px toast travel, and so on). Edit the generated CSS, or copy a
  recipe JSON and adjust it, for different distances.
- `blur-in` animates `filter`, which is expensive on large elements; the
  recipe description says so, and the reduced-motion fallback removes it.

## License

MIT. See `LICENSE`.
