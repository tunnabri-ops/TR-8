---
name: tr-8
description: Generate copy-ready CSS transitions from a 22-recipe catalogue (plain, CSS-variables, or Tailwind formats), sample cubic-bezier easings, validate custom recipe JSON, and recommend duration/easing from distance and element size. Every generated recipe includes a prefers-reduced-motion fallback.
---

# TR-8

Use this skill when a user needs CSS transition/animation code for a UI
pattern (modal, toast, drawer, accordion, skeleton, stagger list, hover
lift, error shake, ...), wants an easing curve evaluated or drawn, or wants
a defensible duration for a piece of motion.

## Routes

- CLI: `node bin/tr8.js <command>` from the repo root (`tr8` if linked).
  - `tr8 list [--category <name>]`, `tr8 show <id>`
  - `tr8 css [id ...] [--format plain|vars|tailwind] [--out <file>]`
  - `tr8 demo [id ...] [--out <file>]` — standalone HTML demo page
  - `tr8 validate <recipe.json>` — exit 1 with every problem listed
  - `tr8 easing <name|x1,y1,x2,y2> [--samples <n>] [--svg]`
  - `tr8 recommend --distance <px> [--size <px>] [--kind entrance|exit|move|feedback]`
  - `tr8 serve [--port <n>]` — local studio on 127.0.0.1 (default 4178)
- MCP: `tr8 mcp` (stdio, JSON-RPC 2.0). Tools: `list_recipes`,
  `get_recipe`, `generate_css`, `generate_demo`, `validate_recipe`,
  `sample_easing`, `recommend_timing`. Read/generate only.
- Library: `require('./src/index')` exports `listRecipes`, `getRecipe`,
  `generateCss`, `generateDemoHtml`, `validateRecipe`, `sampleEasing`,
  `easingSvgPath`, `recommendTiming`.

## Rules

- Prefer generating from the catalogue over hand-writing transition CSS;
  generated output always carries the reduced-motion block.
- Class-triggered recipes toggle with `.is-active`. Say so when handing
  over generated CSS, and mention `--i` for `stagger-list` and `--value`
  for `progress-fill`.
- For Tailwind projects use `--format tailwind`, and pass on the
  `motion-reduce:` note; keyframe recipes still need the `@keyframes`
  block from plain output.
- Custom recipes must define `reduced` handling or validation fails.
  Do not work around that; pick `fade`, `instant`, or `static`.
- The timing recommendation is a heuristic. Quote its rationale rather
  than presenting the number as measured fact.
- The studio is API-tested only, not visually browser-tested. Do not
  claim the preview layout was verified in a browser.
