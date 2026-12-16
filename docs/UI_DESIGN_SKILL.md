# Torikoe UI Design Skill (Anti-AI-Slop Precision Dashboard)

Use this guardrail specification for all UI work in Torikoe so the dashboard remains clean, straightforward, and free of generic AI-generated visual clutter.

## 1. Core Aesthetic: Crisp Light Architectural (Nordic Civic Operations)

- **Flat, sharp geometry:** Use `rounded-none` (`0px`) on all layout panes, metric strips, buttons, inputs, telemetry tags, tooltips, and dialogs. Avoid `rounded-lg`, `rounded-xl`, `rounded-2xl`, and `rounded-full` on containers or badges.
- **1px hairline borders over shadows:** Separate functional regions with crisp `1px solid var(--color-line)` dividers (`border`, `divide-x`, `divide-y`). Do not wrap every section in floating shadowed cards (`shadow-card`, `shadow-lift`).
- **Restrained editorial palette:**
  - Structural rail & subtle ground: `#f4f3ef` (`--color-canvas`)
  - Primary pane surface: `#ffffff` (`--color-surface`)
  - Hairlines: `#dfdcd4` (`--color-line`) and `#c5c1b5` (`--color-line-strong`)
  - Typography: `#141917` (`--color-ink`), `#343c39` (`--color-ink-2`), `#636966` (`--color-muted`)
  - Functional accents ONLY for real state: Pine Green (`#1a523c`) for live/calm, Amber (`#b77911`) for caution/transit, Crimson (`#ad322a`) for high alert, Muted Slate (`#344675`) for What-If Sandbox.
- **100% `lucide-react` iconography:** Every UI icon must come from `lucide-react` with consistent stroke weight (`1.75`–`2`). Never use raw emojis or miscellaneous Unicode glyphs (`◫`, `◈`, `⚡`) as icons.
- **Tabular numerals:** Always apply `.tnum` (`font-variant-numeric: tabular-nums`) or `font-mono` to counts, percentages, temperatures, timestamps, and table columns.

## 2. Banned Patterns

- Floating rounded cards (`rounded-xl`, `rounded-2xl`) with soft drop shadows (`shadow-card`, `shadow-lg`).
- Pill badge soup (`rounded-full`) for metadata tags, timestamps, or filter toggles.
- Duplicate status indicators shown in two places at once (e.g., repeating the API mode badge in both sidebar and header).
- Giant decorative pastel icon boxes or gradient background blobs.
- Bubbly circular range slider handles — use crisp rectangular fader thumbs on a 2px hairline track.

## 3. Structural Pattern Reference

- **Metric strips:** Flush grid (`grid divide-x divide-line border-b border-line bg-surface`) rather than spaced floating cards.
- **Split workspaces:** Full-bleed panes joined by `1px` vertical/horizontal borders (`border-r`, `border-b`).
- **Action & filter controls:** Sharp `h-8 border border-line bg-surface px-2.5 text-[12px]` buttons with clean border darkening on hover and `active:translate-y-px` tactile feedback.
- **Telemetry overlays on the map:** Crisp flat `border border-line-strong bg-white px-2 py-1` labels (no glass blur, no drop shadows).
