# Changelog

## 1.0.0 - 2026-12-23

Initial release.

- 22 built-in transition recipes as structured data, each with a required
  `prefers-reduced-motion` strategy (fade, instant, or static).
- CSS generation in three formats: plain classes, CSS-variables theme,
  and Tailwind arbitrary-value class strings with notes.
- Standalone HTML demo page generator for a chosen recipe set.
- Recipe validator: unknown CSS properties, unknown easings, bad
  durations, per-frame layout animation warnings, and missing
  reduced-motion handling.
- Cubic-bezier easing sampler (Newton-Raphson with bisection fallback)
  with SVG curve output.
- Duration/easing recommendation from travel distance, element size, and
  motion kind, with the heuristic printed.
- CLI (`tr8`), local studio server on 127.0.0.1 with live preview cards,
  and a read/generate MCP stdio server.
- Zero dependencies; Node.js 18+.
