# Frontend Guidance

Apply this file for pages, components, layout, styling, client interactions, forms, and visual behavior.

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
