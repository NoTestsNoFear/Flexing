# Frontend Guidance

Apply this file for pages, components, layout, styling, client interactions, forms, and visual behavior.

## Design System

**All UI work must follow `DESIGN.md` at the project root.** This is the single source of truth for visual design. Read it before creating or modifying any component.

### Quick reference (see DESIGN.md for full spec)

- **Light-first**: white canvas (`#ffffff`) is the default. Dark sections use midnight blue (`#010120`), never gray-black.
- **Sharp geometry**: `4px` radius for interactive elements (buttons, badges, inputs, tags). `8px` radius for containers (cards, modals, panels). No pills, no generous rounding (except circular avatars and dots).
- **Typography**: tight negative tracking on all body/heading text (`-0.16px` body, `-0.03em` headings). Weight 400–500 only — no bold (600+) or black (900). Mono labels are uppercase with positive letter-spacing (`0.06em`), 11px, weight 500.
- **Shadows**: always dark-blue-tinted `rgba(1, 1, 32, 0.1)` — never generic black.
- **Colors**: brand magenta (`#ef2cc1`) and orange (`#fc4c02`) are for illustrations only, never UI chrome. Soft lavender (`#bdbbff`) for subtle accents. Post types use `--flex-color`, `--roast-color`, `--ask-color` CSS vars.
- **Spacing**: generous section spacing (80–120px vertical between major sections). Base unit 8px.
- **CSS custom properties**: use `var(--radius-sm)`, `var(--radius-md)`, `var(--shadow-sm)`, `var(--shadow-md)`, `var(--shadow-lg)` and the color tokens defined in `globals.css`. Do not hardcode values that have tokens.
- **Mono labels**: use the `.mono-label` CSS class for section labels, tag text, and structural markers.

### Design tokens in use

| Token | Value | Use |
|-------|-------|-----|
| `--radius-sm` | 4px | Buttons, badges, inputs, tags |
| `--radius-md` | 8px | Cards, modals, panels |
| `--shadow-sm` | `0 1px 3px rgba(1,1,32,0.06)` | Subtle card elevation |
| `--shadow-md` | `rgba(1,1,32,0.1) 0px 4px 10px` | Hover states, elevated cards |
| `--shadow-lg` | `rgba(1,1,32,0.12) 0px 10px 30px` | Modals, overlays |
| `--bg-dark` | `#010120` | Dark sections (footer, research) |
| `--soft-lavender` | `#bdbbff` | Soft accent highlights |

## Product Expectations

- Mobile support is mandatory. Build mobile-first and verify the result still works cleanly on larger screens.
- Every new or updated view should work well on both mobile and desktop, not just collapse acceptably.
- Treat responsive behavior as part of the feature, not a polish step.

## Design And Implementation

- Prefer modular, reusable UI components over page-local duplication.
- Keep state and rendering logic clear. Extract helpers or components when the view starts carrying multiple responsibilities.
- Preserve strong typing across props, state, async data, and form models.
- Follow existing design patterns when they already solve the problem well. Introduce new UI patterns deliberately.
- Build with accessibility in mind: semantic structure, keyboard support, clear labels, sufficient contrast, and sensible focus behavior.
- When adding new components, use the existing UI primitives (`Button`, `Card`, `Badge`, `Input`, `Modal`, `Avatar`) rather than building from scratch. They already encode the design system tokens.

## Responsive Bar

- Start with the smallest viewport first, then scale up intentionally.
- Avoid layouts that require horizontal scrolling on common mobile widths.
- Ensure tap targets, spacing, typography, and form controls remain usable on touch devices.
- Make tables, cards, filters, nav, and dense controls adapt gracefully to small screens.
- Check that loading, empty, error, and success states remain usable on mobile as well as desktop.

## Verification

- Test the touched UI at mobile and desktop widths before finishing.
- If a UI change affects user flows or visible behavior, update tests and documentation as needed.
- If you establish a reusable frontend pattern, capture it in code and docs so future agents do not reinvent it.
