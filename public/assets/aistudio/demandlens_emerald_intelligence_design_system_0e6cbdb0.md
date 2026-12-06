---
name: "DemandLens — Emerald Intelligence"
description: "Light-first analytical design system for DemandLens, a multi-business AI demand intelligence platform."
---

## Overview

DemandLens is an AI-powered Multi-Business Demand Intelligence Platform that transforms raw sales history into clear, trustworthy demand forecasts. Its visual language — **Emerald Intelligence (Light)** — blends financial analytics terminal precision with editorial clarity.

- **Audience:** Retail business owners, e-commerce operators, inventory managers, SMB leaders, and business analysts.
- **Personality:** Intelligent, cinematic, analytical, trustworthy, and restrained. No decorative neon, no excessive card rounding, no playful illustrations, and no generic AI chatbot tropes.
- **Design Style:** Light-first tonal layering on soft botanical white (`#F4FBF6`) with crisp white cards, delicate 1px borders, subtle emerald accents, high-contrast `IBM Plex Mono` telemetry, and editorial `Syne` display headers.

## Colors

The light-mode palette pairs crisp botanical off-white surfaces and deep **Obsidian** (`#06130F`) ink with **Emerald** (`#143C2B`) primary actions, **Electric Mint** (`#4DE0A0`) historical signals, and **Forecast Lime** (`#C7ED67`) / deep olive-lime forecast indicators.

- **Brand Surfaces:** `surface` (`#F4FBF6`) serves as the primary canvas, crisp white (`#FFFFFF`) for elevated cards (`surface-container`), and `#EEF5F0` (`surface-container-low`) for sidebars and recessed regions.
- **Signal Accents:** `emerald` (`#143C2B`) drives primary CTAs and active navigation states, while `electric-mint` (`#4DE0A0`) and `forecast-lime` (`#C7ED67`) distinguish historical vs. forecast chart series.
- **Text & Borders:** `obsidian` (`#06130F`) provides high-contrast reading on light surfaces; muted forest-gray tones (`#414844`) handle secondary metadata and hairline borders (`#C1C8C2`).

```yaml
colors:
  obsidian: "#06130F"
  deep-forest: "#0C2119"
  emerald: "#143C2B"
  electric-mint: "#4DE0A0"
  forecast-lime: "#C7ED67"
  soft-white: "#E5ECE7"
  primary: "#143C2B"
  on-primary: "#FFFFFF"
  primary-container: "#BFFFDA"
  on-primary-container: "#002113"
  secondary: "#4E6700"
  on-secondary: "#FFFFFF"
  secondary-container: "#CFEF80"
  on-secondary-container: "#273500"
  surface: "#F4FBF6"
  surface-container-low: "#EEF5F0"
  surface-container: "#FFFFFF"
  surface-container-high: "#E3EAE5"
  surface-container-highest: "#DDE4DF"
  on-surface: "#06130F"
  on-surface-variant: "#414844"
  outline: "#717973"
  outline-variant: "#C1C8C2"
  success: "#006C47"
  on-success: "#FFFFFF"
  warning: "#987100"
  on-warning: "#070707"
  error: "#BA1A1A"
  on-error: "#FFFFFF"
```

## Typography

A three-font hierarchy separates brand authority, interface clarity, and quantitative precision:

- **Syne** (`display-*`, `headline-*`): Wide geometric editorial headlines and brand wordmark.
- **DM Sans** (`title-*`, `body-*`, `label-*`): Clean, legible interface copy, navigation, forms, and descriptions.
- **IBM Plex Mono** (`mono-*`): Tabular-numeral KPI metrics, timestamps, SKU codes, RMSE/MAE scores, and technical metadata.

```yaml
typography:
  display-lg:
    fontFamily: "Syne"
    fontSize: 48px
    fontWeight: 700
    lineHeight: 54px
    letterSpacing: -1px
  display-lg-mobile:
    fontFamily: "Syne"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.5px
  display-md:
    fontFamily: "Syne"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.5px
  display-md-mobile:
    fontFamily: "Syne"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Syne"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Syne"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-lg:
    fontFamily: "DM Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "DM Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "DM Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "DM Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "DM Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "DM Sans"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "DM Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "DM Sans"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-lg:
    fontFamily: "IBM Plex Mono"
    fontSize: 34px
    fontWeight: 600
    lineHeight: 40px
    letterSpacing: -0.5px
  mono-lg-mobile:
    fontFamily: "IBM Plex Mono"
    fontSize: 26px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.25px
  mono-md:
    fontFamily: "IBM Plex Mono"
    fontSize: 20px
    fontWeight: 500
    lineHeight: 26px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "IBM Plex Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.4px
```

## Layout & Spacing

Desktop is the primary analytical workspace, structured around a fixed 240px left sidebar, a 64px top context bar, and a 12-column fluid workspace grid with 24px gutters (`gutter-lg`) and 32px page margins (`gutter-xl`).

- **Tablet (`768px`–`1023px`):** Collapsible sidebar drawer, 2-column KPI grid, stacked chart and detail panels.
- **Mobile (`< 768px`):** Top bar with menu trigger, single-column stacked analytics, `-mobile` display and mono typography tokens.
- **Spacing Scale:** Strict 4px/8px grid. Component internal padding (`12px`–`20px`) stays distinct from section gaps (`24px`–`48px`).

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy is established through **tonal surface stepping** and **delicate 1px borders** (`outline-variant` `#26332E`), never heavy drop shadows or frosted-glass blurs.

- **Base Canvas:** `obsidian` (`#06130F`) with a subtle, low-opacity radial emerald glow behind focal hero or chart regions.
- **Primary Panels & Cards:** `deep-forest` (`#0C2119`) with a 1px `outline-variant` border.
- **Interactive / Active Surfaces:** `emerald` (`#143C2B`) with subtle `electric-mint` border accents on hover or focus.
- **Elevated Tooltips & Popovers:** `surface-container-highest` (`#1E4B38`) with a crisp 1px `outline` border and a subtle ambient shadow.

## Shapes

Restrained, architectural corner radii — sharp enough to feel like a financial terminal, soft enough to feel modern. Avoid overly rounded (`rounded-2xl` / `rounded-3xl`) cards.

- **Cards, Panels, Charts:** `8px` (`rounded`) or `10px` (`rounded-md`).
- **Buttons, Inputs, Selectors:** `6px` (`rounded-sm` / `rounded`).
- **Status Pills & Forecast Badges:** `9999px` (`rounded-full`) for compact semantic tags only.

```yaml
rounded:
  sm: 4px
  DEFAULT: 6px
  md: 8px
  lg: 10px
  xl: 16px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp, purposeful, and restrained. All transitions honor `prefers-reduced-motion: reduce`.

- **Interactive Feedback:** `120ms` `ease-out` on button hovers, border highlights, and row focus.
- **Surface & Chart Transitions:** `240ms` `cubic-bezier(0.2, 0, 0, 1)` for drawers, modals, and chart data reveals.
- **Ambient Light:** Gentle, ultra-slow opacity/transform drift on hero atmospheric gradients only — never on analytical workspaces.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Direct, analytical, and transparent. State uncertainty and baseline comparisons plainly; never overclaim AI certainty or imply illustrative sample numbers are real business results.
- **Capitalisation:** Sentence case for headings, buttons, and table headers (`Total units sold`, `Upload dataset`, `Next-week forecast`).
- **Terminology:** Use consistent domain terms: *Business* (workspace), *Dataset* (uploaded CSV/XLSX), *Historical* (observed sales), *Forecast* (predicted demand), *Horizon* (1-, 2-, or 3-week window).
- **Numbers:** Always use `tabular-nums` in `IBM Plex Mono`. Format units with commas (`14,280`), percentages with one decimal (`+12.4%`), and error metrics to two decimals (`MAE 18.40`, `RMSE 24.15`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
