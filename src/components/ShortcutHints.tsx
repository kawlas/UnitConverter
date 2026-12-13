import { SHORTCUT_HINTS } from "@/lib/shortcut-hints";

const shown = SHORTCUT_HINTS;

export default function ShortcutHints() {
  return (
    <details className="mx-auto mt-4 max-w-3xl rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-left">
      <summary className="cursor-pointer text-sm font-medium text-slate-200">What do the shortcuts mean?</summary>
      <div className="mt-3 grid gap-2 text-sm text-slate-300 sm:grid-cols-2">
        {shown.map((item) => (
          <p key={item.symbol} className="min-w-0">
            <span className="font-mono font-semibold text-white">{item.symbol}</span>
            <span className="text-slate-400"> = </span>
            <span>{item.label}</span>
            <span className="text-slate-400"> — {item.note}</span>
          </p>
        ))}
      </div>
      <p className="mt-2 text-xs leading-5 text-slate-400">
        Ask for any of them, e.g. “10 kg to pounds” or “5 km in feet”. Values can include fractions and thousands separators.
      </p>
    </details>
  );
}