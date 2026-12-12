# Ember Design System

**Status:** Implemented in the shared application theme and core product surfaces. See the Priority 4 entry in [the product roadmap](PRODUCT_ROADMAP.md) for verification status.

## Brand

Use the Ember geometric mark as five overlapping rounded-square forms. The center is teal; the surrounding forms use dark teal, turquoise, and blue. Keep the mark intact and pair it with the title-case serif Ember wordmark. The brand line is **Healthcare, simplified.** The application may use the compact mark where space is limited.

## Color tokens

| Token | HEX | Use |
| --- | --- | --- |
| `--accent` | `#08776E` | Primary actions, selected controls, key links |
| `--accent-strong` | `#075C56` | High-emphasis text links and active states |
| `--brand-teal-950` | `#073D3B` | Deep brand emphasis |
| `--brand-teal-900` | `#075C56` | Deep teal and high emphasis |
| `--brand-teal-800` | `#08736D` | Secondary teal and mark |
| `--brand-turquoise-600` | `#0AB39F` | Bright brand mark accent |
| `--brand-turquoise-500` | `#13B9AE` | Bright teal details |
| `--brand-blue-500` | `#36A9E8` | Mark accent and limited informational detail |
| `--accent-soft` | `#E4F5F1` | Selected and tinted surfaces |
| `--accent-border` | `#B7E0D8` | Accent outlines and separators |
| `--canvas` | `#F7F9F7` | Main application background |
| `--surface-ivory` / `--accent-warm` | `#FBFAF5` | Warm public and quiet surfaces |
| `--paper` | `#FFFFFF` | Cards, forms, dialogs |
| `--surface-subtle` | `#F3F7F5` | Table headers and secondary areas |
| `--ink` | `#173633` | Primary text |
| `--muted` | `#5E7470` | Supporting text |
| `--line` | `#E2EBE8` | Borders and dividers |
| `--sidebar-deep` | `#103D38` | Sidebar top |
| `--sidebar-deeper` | `#0B332F` | Sidebar bottom |
| `--status-success` | `#176C53` | Completed and successful states |
| `--status-success-soft` | `#EAF6EF` | Success background |
| `--status-warning` | `#835816` | Pending and attention states |
| `--status-warning-soft` | `#FFF5DF` | Warning background |
| `--status-danger` | `#A1353D` | Errors and destructive actions |
| `--status-danger-soft` | `#FFF0F0` | Error background |
| `--status-info` | `#246887` | Informational state |
| `--status-info-soft` | `#EAF5FB` | Information background |
| `--status-neutral` | `#506762` | Inactive and neutral states |
| `--status-neutral-soft` | `#EFF4F2` | Neutral background |
| `--focus-ring` | `#078F87` | Keyboard focus; use a visible 3px ring |

Use semantic tokens for states. Do not convey a status by color alone. Keep body text at readable contrast and reserve turquoise for controls, small highlights, and the logo.

### Dark theme

Dark theme is available in the authenticated workspace through the existing theme preference. The dark canvas is `#0F1D1C`, card surface `#152725`, raised surface `#1B302E`, text `#E6F3F0`, supporting text `#A5BCB7`, and border `#304B47`. Accent is `#38C7B1`, with `#75DFCC` for emphasis. Semantic status colors and surfaces are overridden in `globals.css` so state meaning remains clear. Public landing content follows the same palette when dark theme is selected.

## Typography

- Interface: system sans stack (`Segoe UI`, Tahoma, Arial fallback); Arabic retains its Arabic-capable system stack and natural line height.
- Display and page headings: Georgia, Times New Roman fallback. Use normal or medium weight; do not use heavy display weights.
- Wordmark: title-case Ember in the display serif.
- Scale: 12px metadata, 13–14px controls/body labels, 15–16px body copy, 18–22px section headings, 28–36px page titles, and fluid landing-page display headings.
- Arabic headings use natural letter spacing and line-height. Keep logical properties and text alignment direction-aware.

## Layout and components

- Spacing follows a 4px base: 4, 8, 12, 16, 20, 24, and 32px. Prefer existing page-specific layout constraints over new arbitrary widths.
- Radii: 8px controls, 12px compact cards, 16px primary cards, 22px large authentication surfaces. Use subtle borders before shadows.
- Cards use white surfaces, a quiet border, and `--shadow-card`; avoid nested card borders unless they separate a real workflow.
- Primary buttons use teal fill and white text. Secondary buttons use white/raised fill, a neutral border, and ink text. Disabled controls reduce emphasis and remain legible.
- Inputs and selects have a 40–48px target height, visible labels, clear focus, and inline error text. Preserve native validation and existing form behavior.
- Tables use subtle header fills, quiet row dividers, aligned numeric/time values, and responsive overflow or the existing mobile card treatment.
- Status indicators pair a semantic label with a dot or icon. Keep success, warning, danger, information, and neutral variants distinct.
- Navigation uses a deep forest sidebar, clear active item, readable inactive labels, and the existing accessible mobile drawer.
- Dialogs and drawers keep their current focus handling, Escape behavior, and return-focus behavior.
- Loading, empty, success, and error states keep the existing translated copy and expose meaningful actions where available. Do not introduce invented product claims or sample patient data.

## Responsive and accessible behavior

Use the existing breakpoints and page layouts: wide desktop navigation, compact tablet layouts, and the mobile drawer and stacked content below the current mobile breakpoint. Avoid horizontal page overflow; allow dense tables to scroll or switch to their established mobile cards. Preserve touch targets, visible keyboard focus, semantic headings, labels, accessible names, reduced-motion preferences, and WCAG AA contrast for text. Keep `dir`, logical CSS properties, translated labels, and Arabic typography intact.

## Implementation

Shared tokens live in `src/app/globals.css`. The logo is implemented in `src/app/ember-mark.tsx`; public landing-specific styling remains in `src/app/landing.css`. Extend these shared foundations instead of adding page-specific color values or duplicating common component styles.
