---
name: QinComic Warm Paper
description: Cream-paper reading platform with fox-orange actions and ink-brown type for Vietnamese readers and authors.
colors:
  cream: "#FFF6EC"
  paper: "#FFFAF4"
  sunken: "#F4E8D6"
  ink: "#5A3026"
  ink-soft: "#7A5348"
  fox: "#FF7A32"
  fox-deep: "#E85E25"
  fox-soft: "#FFB088"
  on-fox: "#1C1410"
  book: "#1D4E89"
  night: "#1C1410"
  night-raised: "#2C211C"
  danger: "#B91C1C"
  success: "#15803D"
typography:
  display:
    fontFamily: "Sora, \"Be Vietnam Pro\", system-ui, sans-serif"
    fontSize: "1.35rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Sora, \"Be Vietnam Pro\", system-ui, sans-serif"
    fontSize: "1.15rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.02em"
  body:
    fontFamily: "\"Be Vietnam Pro\", \"Segoe UI\", system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.625
    letterSpacing: "normal"
  label:
    fontFamily: "\"Be Vietnam Pro\", \"Segoe UI\", system-ui, sans-serif"
    fontSize: "0.82rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "normal"
  reader:
    fontFamily: "Literata, \"Times New Roman\", serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.8
    letterSpacing: "normal"
rounded:
  sm: "10px"
  md: "14px"
  lg: "20px"
  pill: "999px"
spacing:
  sm: "0.5rem"
  md: "1rem"
  lg: "1.5rem"
  touch: "2.75rem"
components:
  button-primary:
    backgroundColor: "{colors.fox}"
    textColor: "{colors.on-fox}"
    rounded: "{rounded.sm}"
    padding: "0.7rem 1rem"
    height: "{spacing.touch}"
  button-primary-hover:
    backgroundColor: "{colors.fox-deep}"
    textColor: "{colors.on-fox}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
  card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "{spacing.lg}"
  link:
    textColor: "{colors.book}"
---

# Design System: QinComic Warm Paper

## Overview

**Creative North Star: Warm Paper Fox Den** — a cream-paper reading room where a fox brand mark and fox-orange actions guide Vietnamese readers and authors. Chrome stays light by default; night theme is a warm dark of the same palette. Reading theme (`data-reader-theme`) is independent of chrome (`data-theme`).

Primary surface authority: Express app on `:3456` (login kit, shelf home, account/studio, tools). Source tokens: `design-system/tokens/build/tokens.css`.

## Colors

| Role | Token / hex | Use |
|------|-------------|-----|
| Canvas | cream `#FFF6EC` | App background |
| Surface | paper `#FFFAF4` | Cards, raised chrome |
| Ink | `#5A3026` | Primary text |
| Muted | `#7A5348` | Secondary text / labels |
| Brand action | fox `#FF7A32` | Primary buttons, wordmark accent |
| Brand hover | fox-deep `#E85E25` | Primary button hover/active |
| On brand | `#1C1410` | Text on fox buttons (never white on fox) |
| Link / book | `#1D4E89` | Text links and info — **not** primary button fill |
| Night | `#1C1410` / raised `#2C211C` | Dark chrome theme |

Contrast commitments (from Warm Paper spec): ink on cream ≥10:1; fox + on-fox ≥6.9:1; book on cream ≥7.8:1.

## Typography

- **Chrome UI:** Be Vietnam Pro, 16px base, line-height 1.625.
- **Titles / wordmark:** Sora.
- **Reading:** Literata 18px default, line-height 1.8, ~60–75 characters.
- Density: comfortable / 44px controls for reader & author; admin may use compact rows ≥13px.

## Layout

- Max content widths: auth card ~440px; wide studio/import ~960px; home full-bleed with sticky top + bottom dock.
- Touch targets ≥44px (`--size-touch-min` / 2.75rem).
- Mobile-first; dock fixed on home; account pages padded 16–24px.

## Elevation & Depth

- Prefer soft ink-tinted shadows (`rgba(90,48,38,…)`) over pure black slabs.
- Kit cards: light blur + soft shadow; avoid heavy `rgba(0,0,0,.42)` on account chrome going forward.
- Focus: fox-deep ring / border, not sky-blue Midnite leftovers.

## Shapes

- Controls: 10–12px radius; cards 14–20px; pills and search 999px.
- Cover aspect 2:3; story cards snap-scroll horizontally on home.

## Components

### Buttons
- **Primary:** fox fill, on-fox text, full-width on forms. **Hover stays fox-deep** — never book blue.
- **Ghost:** transparent + ink border.
- One primary CTA per Operate section; publish/public actions should be secondary until confirmed.

### Cards / Containers
- Paper fill, ink border ~12–14% opacity, Warm Paper radius.
- Kit login card may be translucent over hero photography.

### Inputs
- Paper/white fill, ink border; focus uses fox border language.
- Labels: muted ink, semibold, smaller size.

### Navigation
- Home: sticky top brand + search; bottom dock for primary modes.
- Feature chips must not dump every admin/tool link as equal weight (see PRODUCT principles + critique distill).
- Brand mark: fox PNG (`/assets/brand/qincomic-logo.png`) + QinComic wordmark; Comic in fox orange.

### Links
- Book blue `#1D4E89` for textual links only.

## Do's and Don'ts

### Do:
- **Do** keep Warm Paper cream/ink/fox and the fox logo as binding brand.
- **Do** use Vietnamese UI copy on Express `:3456`.
- **Do** keep primary button hover on fox-deep (`#E85E25`).
- **Do** default `data-theme="light"` on Express HTML shells.
- **Do** meet WCAG AA contrast for text and controls.

### Don't:
- **Don't** use Midnite Teal / sky `#38bdf8` or light-on-cream brand text.
- **Don't** put white text on fox orange.
- **Don't** use primary button hover as book blue (`#1D4E89`).
- **Don't** invent a new palette or drop the fox mark without an explicit redesign.
- **Don't** expose Admin/tools as equal peer pills to first-time readers.
