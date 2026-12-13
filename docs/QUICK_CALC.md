# Quick Calc popover

Available on the home page hero (`QuickCalcPopover`, mounted in `HomePage` under the search bar).

- Trigger: **Quick Calc** button (`aria-haspopup="dialog"`, `aria-expanded`, `aria-controls`).
- Panel: non-modal `role="dialog"` — no overlay, no focus trap, page context remains usable.
- Input: labelled text field; result updates live into an `aria-live="polite"` status region.
- Keyboard: focus moves to the input on open; **Escape** closes and returns focus to the trigger.
- Evaluation reuses the existing safe arithmetic parser (`evaluateExpression` in
  `src/lib/calculator-parser.ts`); conversion logic and other pages are untouched.
- Unsupported/invalid expressions (incl. division by zero) show an inline error hint instead of throwing.
