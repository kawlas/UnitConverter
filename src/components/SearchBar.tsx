import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Input } from "./ui/input";
import { Copy, Search, X } from "lucide-react";
import { categories } from "@/lib/conversion-data";
import { buildSmartConversionUrl, parseSmartConversionQuery, type SmartConversionSuccess } from "@/lib/smart-query";
import { trackProductEvent } from "@/lib/analytics";

interface SearchBarProps {
  onSearch?: (searchTerm: string) => void;
  placeholder?: string;
}

const normalize = (value: string) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const SEARCH_RESULTS_ID = "conversion-search-results";
const SMART_CONVERSION_OPTION_ID = "conversion-search-option-smart";
const quickExamples = [
  "10 kg to g",
  "5 ha to m²",
  "7 L/100km to mpg",
] as const;

const searchOptionId = (categoryId: string): string => `conversion-search-option-${categoryId}`;

const formatSmartResult = (value: number): string => {
  const magnitude = Math.abs(value);
  if (magnitude !== 0 && (magnitude < 1e-9 || magnitude >= 1e12)) return value.toExponential(6);
  return new Intl.NumberFormat("en-US", { maximumSignificantDigits: 12 }).format(value);
};

const formatAlternativeResult = (value: number): string =>
  new Intl.NumberFormat("en-US", { maximumSignificantDigits: 6 }).format(value);

const getNextSearchResultIndex = (currentIndex: number, direction: 1 | -1, resultCount: number): number => {
  if (resultCount === 0) return -1;
  if (currentIndex < 0) return direction === 1 ? 0 : resultCount - 1;
  return (currentIndex + direction + resultCount) % resultCount;
};

const SearchBar: React.FC<SearchBarProps> = ({ onSearch, placeholder = "Search categories or units..." }) => {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [copyStatus, setCopyStatus] = useState("");
  const results = useMemo(() => {
    const query = normalize(searchTerm);
    if (!query) return [];
    return categories.filter((category) => normalize([category.title, category.id, ...category.units.flatMap((unit) => [unit.label, unit.symbol, ...unit.aliases])].join(" ")).includes(query));
  }, [searchTerm]);
  const smartConversion = useMemo(() => parseSmartConversionQuery(searchTerm), [searchTerm]);
  const smartResult = smartConversion.status === "success" ? smartConversion : undefined;
  const smartAnswer = smartResult
    ? smartResult.resultDisplay ?? `${formatSmartResult(smartResult.result)} ${smartResult.toSymbol}`
    : "";
  const ambiguity = smartConversion.status === "ambiguous" ? smartConversion : undefined;
  const alternatives = ambiguity?.alternatives ?? [];
  const hasAlternatives = alternatives.length > 1;
  const resultCount = results.length + (smartResult ? 1 : 0);

  const updateSearch = (value: string) => {
    setSearchTerm(value);
    setIsOpen(normalize(value).length > 0);
    setActiveIndex(-1);
    setCopyStatus("");
    onSearch?.(value);
  };

  const closeResults = () => {
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const chooseResult = (categoryId: string) => {
    trackProductEvent("category_search_opened", categoryId);
    updateSearch("");
    navigate(`/${categoryId}`);
  };

  const chooseSmartResult = () => {
    if (!smartResult) return;
    const destination = buildSmartConversionUrl(smartResult);
    trackProductEvent("smart_query_opened", smartResult.categoryId);
    updateSearch("");
    navigate(destination);
  };

  const chooseSmartAlternative = (conversion: SmartConversionSuccess) => {
    trackProductEvent("smart_query_opened", conversion.categoryId);
    updateSearch("");
    navigate(buildSmartConversionUrl(conversion));
  };

  const copySmartResult = async () => {
    if (!smartResult) return;
    const source = smartResult.inputDisplay ?? `${smartResult.value} ${smartResult.fromSymbol}`;
    const answer = `${source} = ${smartAnswer}`;
    try {
      await navigator.clipboard.writeText(answer);
      trackProductEvent("result_copied", smartResult.categoryId);
      setCopyStatus("Answer copied.");
    } catch {
      setCopyStatus("Unable to copy the answer in this browser.");
    }
  };

  useEffect(() => {
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, []);

  const resultsOpen = isOpen && (resultCount > 0 || hasAlternatives);
  const activeSmartResult = Boolean(smartResult && activeIndex === 0);
  const categoryIndex = activeIndex - (smartResult ? 1 : 0);
  const activeResult = resultsOpen && categoryIndex >= 0 ? results[categoryIndex] : undefined;
  const conversionMessage = smartConversion.status === "ambiguous" || smartConversion.status === "invalid"
    ? smartConversion.message
    : undefined;

  return (
    <div
      ref={containerRef}
      className="relative mx-auto w-full max-w-2xl"
      role="search"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) closeResults();
      }}
    >
      <div className="flex min-h-16 items-center rounded-2xl border border-slate-200 bg-white shadow-[0_12px_35px_rgba(15,23,42,0.16)] transition-[border-color,box-shadow] hover:border-slate-300 focus-within:border-indigo-500 focus-within:ring-4 focus-within:ring-indigo-500/40">
        <Search aria-hidden="true" className="ml-4 h-5 w-5 shrink-0 text-slate-600" />
        <Input
          type="text"
          inputMode="search"
          enterKeyHint="search"
          value={searchTerm}
          onChange={(event) => updateSearch(event.target.value)}
          onFocus={() => {
            if (resultCount > 0) setIsOpen(true);
          }}
          onKeyDown={(event) => {
            if ((event.key === "ArrowDown" || event.key === "ArrowUp") && resultCount > 0) {
              event.preventDefault();
              setIsOpen(true);
              setActiveIndex((current) => getNextSearchResultIndex(current, event.key === "ArrowDown" ? 1 : -1, resultCount));
              return;
            }
            if (event.key === "Enter") {
              if (activeSmartResult || (smartResult && activeIndex < 0)) {
                event.preventDefault();
                chooseSmartResult();
                return;
              }
              if (activeResult) {
                event.preventDefault();
                chooseResult(activeResult.id);
                return;
              }
              if (!smartResult && activeIndex < 0 && results.length === 1) {
                event.preventDefault();
                chooseResult(results[0].id);
                return;
              }
            }
            if (event.key === "Escape") {
              if (resultsOpen) closeResults();
              else if (searchTerm) updateSearch("");
            }
          }}
          placeholder={placeholder}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={120}
          aria-label="Search categories, units, or type a conversion"
          role="combobox"
          aria-expanded={resultsOpen}
          aria-controls={resultsOpen ? SEARCH_RESULTS_ID : undefined}
          aria-activedescendant={activeSmartResult
            ? SMART_CONVERSION_OPTION_ID
            : activeResult ? searchOptionId(activeResult.id) : undefined}
          aria-autocomplete="list"
          className="min-h-16 flex-1 border-0 bg-transparent px-3 py-4 text-base font-medium text-slate-950 shadow-none outline-none ring-0 placeholder:font-normal placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-0 sm:text-lg"
        />
        {searchTerm && (
          <button
            type="button"
            onClick={() => updateSearch("")}
            className="mr-1 flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-indigo-600"
            aria-label="Clear search"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        )}
      </div>

      {!searchTerm && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2" aria-label="Example conversions">
          <span className="text-xs font-medium text-slate-400">Try</span>
          {quickExamples.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => updateSearch(example)}
              className="min-h-11 rounded-full border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:border-white/40 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {example}
            </button>
          ))}
        </div>
      )}

      {resultsOpen && (
        <div className="relative z-20 mt-3 w-full rounded-2xl border border-slate-200 bg-white p-2 text-slate-950 shadow-2xl">
          <div id={SEARCH_RESULTS_ID} role="listbox" aria-label="Search results">
            {smartResult && (
              <Link
                id={SMART_CONVERSION_OPTION_ID}
                to={buildSmartConversionUrl(smartResult)}
                role="option"
                tabIndex={-1}
                aria-selected={activeSmartResult}
                onClick={() => {
                  trackProductEvent("smart_query_opened", smartResult.categoryId);
                  closeResults();
                }}
                onMouseEnter={() => setActiveIndex(0)}
                className={`flex min-h-20 cursor-pointer items-center justify-between gap-3 rounded-xl bg-indigo-50 px-3 py-2 text-sm transition-colors hover:bg-indigo-100 sm:min-h-24 sm:gap-4 sm:px-4 sm:py-3 ${activeSmartResult ? "ring-2 ring-indigo-500 text-indigo-700" : ""}`}
              >
                <span className="min-w-0 text-left">
                  <span className="block text-xs font-semibold uppercase tracking-[0.12em] text-indigo-600">Instant answer</span>
                  <span className="mt-1 block truncate font-medium text-slate-700">
                    {smartResult.inputDisplay ?? `${smartResult.value} ${smartResult.fromSymbol}`} to {smartResult.toSymbol}
                  </span>
                </span>
                <span className="max-w-[58%] shrink-0 break-words text-right text-[0.95rem] font-bold tracking-tight text-slate-950 sm:max-w-none sm:text-2xl">
                  {smartAnswer}
                </span>
              </Link>
            )}
            {results.map((category, index) => (
              <Link
                id={searchOptionId(category.id)}
                key={category.id}
                to={`/${category.id}`}
                role="option"
                tabIndex={-1}
                aria-selected={activeIndex === index + (smartResult ? 1 : 0)}
                onClick={() => {
                  trackProductEvent("category_search_opened", category.id);
                  closeResults();
                }}
                onMouseEnter={() => setActiveIndex(index + (smartResult ? 1 : 0))}
                className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-slate-50 ${activeIndex === index + (smartResult ? 1 : 0) ? "bg-indigo-50 text-indigo-700" : ""}`}
              >
                <span className="font-medium text-slate-900">{category.title}</span>
                <span className="text-right text-xs text-slate-500">{category.units.map((unit) => unit.symbol).join(", ")}</span>
              </Link>
            ))}
          </div>
          {hasAlternatives && (
            <div
              role="group"
              aria-label="Ambiguous conversion"
              aria-live="polite"
              className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3"
            >
              <p className="text-sm font-semibold text-amber-950">{ambiguity?.message}</p>
              <div className="mt-2 grid gap-2">
                {alternatives.map((alternative) => (
                  <button
                    key={`${alternative.from}-${alternative.to}`}
                    type="button"
                    onClick={() => chooseSmartAlternative(alternative)}
                    className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border border-amber-300 bg-white px-3 py-2 text-left text-sm transition-colors hover:border-amber-400 hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
                  >
                    <span className="min-w-0">
                      <span className="font-medium text-slate-800">
                        {alternative.inputDisplay ?? `${alternative.value} ${alternative.fromSymbol}`}
                      </span>
                      <span className="ml-2 text-xs text-slate-500">{alternative.fromLabel}</span>
                    </span>
                    <span className="shrink-0 font-bold text-slate-950">
                      {formatAlternativeResult(alternative.result)} {alternative.toSymbol}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {smartResult && (
            <div className="mt-2 flex items-center justify-end gap-3 border-t border-slate-200 px-2 pt-2">
              <p className="hidden min-w-0 text-xs leading-5 text-slate-500 sm:block">Copy the answer now or press Enter for the full calculator.</p>
              <button
                type="button"
                onClick={copySmartResult}
                aria-label="Copy instant answer"
                className="flex min-h-11 w-full shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 sm:w-auto"
              >
                <Copy aria-hidden="true" className="mr-2 h-4 w-4" />
                {copyStatus === "Answer copied." ? "Copied" : "Copy answer"}
              </button>
              <span role="status" aria-label="Copy status" aria-live="polite" className="sr-only">{copyStatus}</span>
            </div>
          )}
        </div>
      )}
      {isOpen && conversionMessage && !hasAlternatives && results.length === 0 && (
        <p role="status" className="relative z-20 mt-2 w-full rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950 shadow-lg">
          {conversionMessage} <span className="font-medium">Try “5 ft to cm”.</span>
        </p>
      )}
      {isOpen && searchTerm.trim() && results.length === 0 && (
        !conversionMessage && !hasAlternatives && (<p className="sr-only" role="status">No conversion categories found.</p>)
      )}
    </div>
  );
};

export default SearchBar;
export { getNextSearchResultIndex, searchOptionId };
