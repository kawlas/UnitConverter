import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Calculator } from "lucide-react";
import { evaluateExpression } from "@/lib/calculator-parser";

export interface QuickCalcResult {
  value?: number;
  error?: string;
}

/** Pure helper (unit-testable without DOM): evaluates a simple arithmetic expression. */
export function evaluateQuickCalc(expression: string): QuickCalcResult {
  const trimmed = expression.trim();
  if (!trimmed) return {};
  try {
    const value = evaluateExpression(trimmed);
    if (!Number.isFinite(value)) return { error: "Result is not a finite number." };
    return { value };
  } catch {
    return { error: "Enter a valid expression, e.g. 12 * (3 + 4)." };
  }
}

export function formatQuickCalcResult(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Number(value.toPrecision(12)));
}

/**
 * Non-modal Quick Calc popover. Does not block page context: no overlay,
 * no focus trap. Escape closes and returns focus to the trigger button.
 */
export default function QuickCalcPopover() {
  const [open, setOpen] = useState(false);
  const [expression, setExpression] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelId = useId();
  const resultId = useId();

  const result = useMemo(() => evaluateQuickCalc(expression), [expression]);

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  return (
    <div className="relative mt-4 inline-block text-left">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/30 bg-white/10 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <Calculator aria-hidden="true" className="h-4 w-4" />
        Quick Calc
      </button>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label="Quick Calc"
          className="absolute left-1/2 top-full z-30 mt-3 w-[min(20rem,calc(100vw-2rem))] -translate-x-1/2 rounded-2xl bg-white p-4 text-slate-900 shadow-2xl ring-1 ring-slate-200 sm:left-0 sm:translate-x-0"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.stopPropagation();
              close();
            }
          }}
        >
          <label htmlFor={`${panelId}-input`} className="block text-sm font-medium text-slate-700">
            Expression
          </label>
          <input
            ref={inputRef}
            id={`${panelId}-input`}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            spellCheck={false}
            value={expression}
            onChange={(event) => setExpression(event.target.value)}
            placeholder="e.g. 12 * (3 + 4)"
            aria-describedby={resultId}
            className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          />
          <p id={resultId} role="status" aria-live="polite" className="mt-3 min-h-6 text-sm text-slate-700">
            {result.value !== undefined
              ? `= ${formatQuickCalcResult(result.value)}`
              : result.error ?? "Type an expression. Press Escape to close."}
          </p>
          <button
            type="button"
            onClick={() => setExpression("")}
            className="mt-1 inline-flex min-h-11 items-center text-xs font-medium text-slate-500 underline underline-offset-2 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-indigo-600"
          >
            Clear
          </button>
        </div>
      )}
    </div>
  );
}
