# MiniDash Design System

Source: `https://designmd.ai/chef/minidash` (by `@chef`, License: MIT, Version: v1)

## Overview

MiniDash is a widget-like, compact design system engineered for mobile dashboard and widget-style apps. It packs maximum information into minimal space using tight grids, small-but-readable type, and color-coded metric widgets. The indigo-teal-amber palette provides distinct channels for different data categories. Every component is optimized for dense data display on constrained mobile viewports, making complex dashboards feel organized and scannable at a glance.

## Design Read (antislop)

Reading this as: Personal workout journal PWA (`REPLOG`) for fitness trackers, in a compact widget-grid MiniDash style, dial `ENERGY 2 / RHYTHM 2 / MOTION 1`.

- **Focal point:** Primary KPI summary & active workout/journal action per screen.
- **One deliberate accent:** Indigo (`#6366F1` / `#4F46E5` for AA text contrast) for primary actions and primary KPIs; Teal (`#14B8A6`) for secondary/positive workout trends; Amber (`#F59E0B`) for rest-day/attention states.
- **Identity motif:** Crisp 1px-bordered white widget cards (`#FFFFFF`) on a cool light canvas (`#F3F4F6`) arranged in a compact 2-column mobile widget grid with tabular numeric readouts.

## Color Palette

- **Primary:** `#6366F1` (Indigo: main actions, primary metrics; `#4F46E5` for AA text/button fill contrast)
- **Secondary:** `#14B8A6` (Teal: secondary metrics, positive trends)
- **Tertiary:** `#F59E0B` (Amber: alerts, attention-required metrics)
- **Background:** `#F3F4F6` (App background, dashboard canvas)
- **Surface:** `#FFFFFF` (Widget cards, panels)
- **Success:** `#10B981` (Positive metrics, upward trends)
- **Warning:** `#F59E0B` (Threshold warnings, caution)
- **Error:** `#EF4444` (Negative metrics, critical alerts)
- **Info:** `#6366F1` (Informational widgets, tips)

## Typography

- **Display:** `Inter`, 28px, Bold (700)
- **Headline:** `Inter`, 22px, Bold (700)
- **Subhead:** `Inter`, 17px, SemiBold (600)
- **Body Large:** `DM Sans`, 15px, Regular (400)
- **Body:** `DM Sans`, 13px, Regular (400)
- **Body Small:** `DM Sans`, 12px, Regular (400)
- **Caption:** `DM Sans`, 11px, Medium (500)
- **Overline:** `DM Sans`, 10px, SemiBold (600)
- **Code / Tabular Numeric:** `IBM Plex Mono`, 12px, Regular (400)

## Spacing & Elevation

- **Base unit:** `4px`
- **Elevation:** Subtle light shadows (`0 1px 2px rgba(17, 24, 39, 0.05)`) paired with crisp `1px solid #E5E7EB` borders so the widget grid reads as flat and organized.

## Do's & Don'ts

### Do
- Use the 2-column widget grid as the primary layout pattern for dashboard screens.
- Display metric values in large, bold type with contextual trend indicators.
- Color-code metrics consistently: indigo for primary KPIs, teal for positive trends, amber for warnings/attention.
- Use semantic colors for threshold indicators so users can instantly spot values that need attention.

### Don't
- Exceed 8 widgets on a single screen; scroll for additional data to avoid overwhelming users.
- Use text smaller than 10px even in compact mode; readability must not be sacrificed for density.
- Animate data updates aggressively; use subtle fade transitions (`150ms`) for changing values.
- Use heavy shadows on widgets in the grid; keep them light so the layout reads as flat and organized.
