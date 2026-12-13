import type { UnitConversionResult } from "@/lib/conversions";
import { Button } from "./ui/button";

interface AllUnitsComparisonProps {
  categoryId: string;
  title: string;
  results: readonly UnitConversionResult[];
  sourceUnit: string;
  targetUnit: string;
  precision: number;
  locale: string;
  onSelectTarget: (unit: string) => void;
  editValues?: Record<string, string>;
  onEditUnit?: (unit: string, value: string) => void;
  onEditBlur?: (unit: string) => void;
  onUnitInfo?: (unit: string, trigger: HTMLElement) => void;
}

export const formatComparisonValue = (
  value: number,
  locale: string,
  precision: number,
): string => {
  const roundsToZero = value !== 0 && Math.abs(value) < 0.5 * 10 ** -precision;
  const isVeryLarge = Math.abs(value) >= 1e12;
  return new Intl.NumberFormat(locale, roundsToZero || isVeryLarge
    ? { notation: "scientific", maximumSignificantDigits: Math.max(3, precision + 1) }
    : { maximumFractionDigits: precision }).format(value);
};

export default function AllUnitsComparison({
  categoryId,
  title,
  results,
  sourceUnit,
  targetUnit,
  precision,
  locale,
  onSelectTarget,
  editValues,
  onEditUnit,
  onEditBlur,
  onUnitInfo,
}: AllUnitsComparisonProps) {
  const headingId = `${categoryId}-all-units-heading`;

  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/80 p-4 sm:p-5" aria-labelledby={headingId}>
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
        <div>
          <h3 id={headingId} className="text-base font-semibold text-slate-950">Compare all {title.toLowerCase()} units</h3>
          <p className="mt-1 text-sm leading-6 text-slate-600">
          {onEditUnit
            ? "Type in any row to make it the source; every other row updates immediately. Select a row as the main target."
            : "One input, every supported equivalent. Select any row as the main target."}
        </p>
        </div>
        <span className="text-xs font-medium text-slate-600">{results.length} units</span>
      </div>

      {results.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-5 text-sm text-slate-600">
          Enter a valid value above to compare all units.
        </p>
      ) : (
        <div className="mt-4 w-full min-w-0 max-w-full overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[17rem] table-fixed text-left text-sm sm:min-w-[440px]">
            <caption className="sr-only">Equivalent {title.toLowerCase()} values in every supported unit</caption>
            <thead className="bg-slate-100 text-xs uppercase tracking-[0.08em] text-slate-600">
              <tr>
                <th scope="col" className="w-[40%] px-2 py-3 font-semibold sm:px-4">Unit</th>
                <th scope="col" className="w-[34%] px-2 py-3 text-right font-semibold sm:px-4">Value</th>
                <th scope="col" className="w-[26%] px-2 py-3 text-right font-semibold sm:px-4"><span className="sr-only">Target action</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {results.map(({ unit, value }) => {
                const isSource = unit.value === sourceUnit;
                const isTarget = unit.value === targetUnit;
                const stateLabel = isSource && isTarget ? "Source and target" : isSource ? "Source" : isTarget ? "Selected" : "";
                const compactStateLabel = isSource && isTarget ? "Both" : isTarget ? "Target" : stateLabel;
                return (
                  <tr key={unit.value} className={isTarget ? "bg-indigo-50/80" : undefined}>
                    <th scope="row" className="px-2 py-3 font-medium text-slate-800 sm:px-4">
                      <span>{unit.label}</span>{" "}
                      <span className="ml-1 font-normal text-slate-600 sm:ml-2">{unit.symbol}</span>
                      {onUnitInfo && (
                        <button
                          type="button"
                          onClick={(event) => onUnitInfo(unit.value, event.currentTarget)}
                          aria-label={`What is ${unit.label}?`}
                          className="ml-1 inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                        >
                          ?
                        </button>
                      )}
                    </th>
                    <td className="px-2 py-3 text-right font-mono tabular-nums text-slate-950 sm:px-4">
                      {onEditUnit ? (
                        <input
                          type="text"
                          inputMode="text"
                          value={editValues?.[unit.value] ?? formatComparisonValue(value, locale, precision)}
                          onChange={(event) => onEditUnit(unit.value, event.target.value)}
                          onBlur={() => onEditBlur?.(unit.value)}
                          onFocus={(event) => event.currentTarget.select()}
                          aria-label={`${unit.label} value`}
                          className="h-11 w-full min-w-0 rounded-md border border-transparent bg-transparent px-1 text-right text-sm font-mono tabular-nums text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
                        />
                      ) : (
                        formatComparisonValue(value, locale, precision)
                      )}
                    </td>
                    <td className="px-2 py-2 text-right sm:px-4">
                      {stateLabel ? (
                        <span className="inline-flex min-h-11 items-center text-xs font-semibold text-indigo-700">
                          <span className="sm:hidden">{compactStateLabel}</span>
                          <span className="hidden sm:inline">{stateLabel}</span>
                        </span>
                      ) : (
                        <Button type="button" variant="ghost" size="sm" className="min-h-11 px-3 text-indigo-700" onClick={() => onSelectTarget(unit.value)} aria-label={`Use ${unit.label} as target`}>
                          Use
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
