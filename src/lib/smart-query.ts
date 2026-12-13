import { categories, defaultUnits, type CategoryDefinition, type UnitDefinition } from "./conversion-data";
import { ConversionError, convertExact } from "./conversions";
import { isFractionLike, parseLocaleQuantity, VULGAR_FRACTION_CHARACTERS } from "./number-input";
import { formatFeetInches } from "./height";

interface UnitCandidate {
  readonly category: CategoryDefinition;
  readonly unit: UnitDefinition;
}

export interface SmartConversionSuccess {
  readonly status: "success";
  readonly categoryId: string;
  readonly categoryTitle: string;
  readonly from: string;
  readonly fromLabel: string;
  readonly fromSymbol: string;
  readonly to: string;
  readonly toLabel: string;
  readonly toSymbol: string;
  readonly value: number;
  readonly result: number;
  readonly inputDisplay?: string;
  readonly resultDisplay?: string;
  readonly destination?: string;
}

export type SmartConversionQuery = SmartConversionSuccess | {
  readonly status: "ambiguous" | "invalid";
  readonly message: string;
  readonly alternatives?: readonly SmartConversionSuccess[];
} | {
  readonly status: "no-match";
};

const singularWords: Readonly<Record<string, string>> = {
  calories: "calorie",
  feet: "foot",
  inches: "inch",
};

const exactSymbolAliases: Readonly<Record<string, readonly string[]>> = {
  bits: ["b"],
  celsius: ["C"],
  fahrenheit: ["F"],
  kilocalories: ["Cal"],
};

const singularizePhrase = (value: string): string => value
  .split(" ")
  .map((word) => singularWords[word] ?? (word.endsWith("s") && !word.endsWith("ss") ? word.slice(0, -1) : word))
  .join(" ");

const normalizeUnitText = (value: string, preserveCase = false): string => {
  const normalized = value
    .normalize("NFKC")
    .trim()
    .replace(/[.?!]+$/g, "")
    .replace(/\s*\/\s*/g, "/")
    .replace(/\s+/g, " ");
  return preserveCase
    ? normalized
    : normalized.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("en-US");
};

const searchableNames = (unit: UnitDefinition): readonly string[] => {
  const label = unit.label.replace(/\s*\([^)]*\)\s*$/, "");
  const values = [
    unit.value.replace(/_/g, " "),
    label,
    ...unit.aliases,
  ].flatMap((value) => [value, singularizePhrase(value)]);
  return [...new Set(values.map((value) => normalizeUnitText(value)).filter(Boolean))];
};

const symbolNames = (unit: UnitDefinition): readonly string[] => [
  unit.symbol,
  unit.symbol.startsWith("°") ? unit.symbol.slice(1) : "",
  ...(exactSymbolAliases[unit.value] ?? []),
].map((value) => normalizeUnitText(value, true)).filter(Boolean);

const unitCandidates: readonly UnitCandidate[] = categories
  .filter((category) => category.converter !== "calculator")
  .flatMap((category) => category.units.map((unit) => ({ category, unit })));

const ambiguousUnitShortcuts = new Map<string, readonly string[]>([
  ["oz", ["ounces", "us_fluid_ounces"]],
  ["gal", ["gallons", "imperial_gallons"]],
  ["gallon", ["gallons", "imperial_gallons"]],
  ["cup", ["us_cups", "metric_cups"]],
]);

const resolveUnit = (rawUnit: string): readonly UnitCandidate[] => {
  const folded = normalizeUnitText(rawUnit);
  const shortcut = ambiguousUnitShortcuts.get(folded);
  if (shortcut) {
    return unitCandidates.filter(({ unit }) => shortcut.includes(unit.value));
  }

  const exact = normalizeUnitText(rawUnit, true);
  const exactSymbols = unitCandidates.filter(({ unit }) => symbolNames(unit).includes(exact));
  if (exactSymbols.length > 0) return exactSymbols;

  return unitCandidates.filter(({ unit }) =>
    symbolNames(unit).some((symbol) => normalizeUnitText(symbol) === folded) || searchableNames(unit).includes(folded)
  );
};

interface UnitPhraseMatch {
  readonly index: number;
  readonly phrase: string;
  readonly candidates: readonly UnitCandidate[];
}

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const unitPhraseEntries = new Map<string, UnitCandidate[]>();
for (const candidate of unitCandidates) {
  const phrases = new Set([...searchableNames(candidate.unit), ...symbolNames(candidate.unit)]);
  for (const phrase of phrases) {
    if (!phrase) continue;
    const existing = unitPhraseEntries.get(phrase) ?? [];
    existing.push(candidate);
    unitPhraseEntries.set(phrase, existing);
  }
}
const unitPhrases = [...unitPhraseEntries.keys()].sort((left, right) => right.length - left.length);
const unitPhrasePattern = new RegExp(
  `(?<![\\p{L}\\p{N}_])(?:${unitPhrases.map(escapeRegExp).join("|")})(?![\\p{L}\\p{N}_])`,
  "giu",
);

const findUnitMatches = (text: string): UnitPhraseMatch[] => {
  const matches: UnitPhraseMatch[] = [];
  unitPhrasePattern.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = unitPhrasePattern.exec(text)) !== null) {
    matches.push({
      index: match.index,
      phrase: match[0],
      candidates: unitPhraseEntries.get(match[0].toLowerCase()) ?? [],
    });
    if (match.index === unitPhrasePattern.lastIndex) unitPhrasePattern.lastIndex += 1;
  }
  return matches;
};

const polishUnitAliases: Readonly<Record<string, string>> = {
  "metry kwadratowe": "square meters",
  "kilometry kwadratowe": "square kilometers",
  "centymetry kwadratowe": "square centimeters",
  "milimetry kwadratowe": "square millimeters",
  kilometr: "kilometers",
  kilometrów: "kilometers",
  kilometry: "kilometers",
  metr: "meters",
  metrów: "meters",
  metry: "meters",
  centymetr: "centimeters",
  centymetrów: "centimeters",
  centymetry: "centimeters",
  milimetr: "millimeters",
  milimetrów: "millimeters",
  milimetry: "millimeters",
  stopa: "feet",
  stopy: "feet",
  "stóp": "feet",
  stop: "feet",
  stopnie: "degrees",
  stopni: "degrees",
  stopień: "degrees",
  funt: "pounds",
  funty: "pounds",
  funtów: "pounds",
  kilogram: "kilograms",
  kilogramy: "kilograms",
  kilogramów: "kilograms",
  gram: "grams",
  gramy: "grams",
  gramów: "grams",
  litr: "liters",
  litry: "liters",
  litrów: "liters",
  godzina: "hours",
  godziny: "hours",
  godzin: "hours",
  minuta: "minutes",
  minuty: "minutes",
  minut: "minutes",
  sekunda: "seconds",
  sekundy: "seconds",
  sekund: "seconds",
  cale: "inches",
  mili: "miles",
};

const polishAliasPattern = new RegExp(
  `(?<![a-ząćęłńóśźż])(${Object.keys(polishUnitAliases).sort((left, right) => right.length - left.length).join("|")})(?![a-ząćęłńóśźż])`,
  "gi",
);

const normalizePolishUnits = (text: string): string => text.replace(
  polishAliasPattern,
  (match) => polishUnitAliases[match.toLowerCase()] ?? match,
);

const freeformNumberPattern = /[+-]?(?:(?:\d+\s+\d+\s*\/\s*\d+)|(?:\d+(?:[.,]\d*)?(?:[eE][+-]?\d+)?|(?:[.,]\d+)(?:[eE][+-]?\d+)?))/g;

const parseFreeformValue = (text: string): { value: number } | { error: string } => {
  const trimmed = text.trim();
  if (!trimmed) return { value: 1 };
  if (looksLikeGroupedThousands(trimmed)) {
    return { error: "Use digits without thousands separators, for example 1000. Use a comma only as a decimal separator, for example 2,5." };
  }
  const simplePattern = /^[+-]?(?:\d+(?:[.,]\d*)?(?:[eE][+-]?\d+)?|(?:[.,]\d+)(?:[eE][+-]?\d+)?)$/;
  if (simplePattern.test(trimmed)) {
    const value = Number(trimmed.replace(",", "."));
    if (!Number.isFinite(value)) return { error: "Enter a finite numeric value." };
    return { value };
  }
  if (isFractionLike(trimmed)) {
    const value = parseLocaleQuantity(trimmed, "en-US");
    if (value !== undefined && Number.isFinite(value)) return { value };
  }
  return { error: "Enter a valid number or fraction." };
};

const defaultTargetUnit = (category: CategoryDefinition, fromValue: string): UnitDefinition | undefined => {
  const defaults = defaultUnits(category);
  const preferred = defaults.from === fromValue ? defaults.to : defaults.from;
  return category.units.find((unit) => unit.value === preferred) ??
    category.units.find((unit) => unit.value !== fromValue) ??
    category.units[0];
};

const buildSmartSuccess = (
  value: number,
  from: UnitCandidate,
  to: UnitCandidate,
  inputDisplay?: string,
): SmartConversionQuery => {
  if (!serializeShareableValue(value)) {
    return { status: "invalid", message: "That number is outside the supported shareable input range." };
  }
  try {
    return {
      status: "success",
      categoryId: from.category.id,
      categoryTitle: from.category.title,
      from: from.unit.value,
      fromLabel: from.unit.label,
      fromSymbol: from.unit.symbol,
      to: to.unit.value,
      toLabel: to.unit.label,
      toSymbol: to.unit.symbol,
      value,
      result: convertExact(value, from.unit.value, to.unit.value, from.category.id),
      inputDisplay,
    };
  } catch (error) {
    return {
      status: "invalid",
      message: error instanceof ConversionError ? error.message : "This conversion could not be completed.",
    };
  }
};

const buildSingleUnitAlternatives = (
  candidates: readonly UnitCandidate[],
  value: number,
): SmartConversionSuccess[] => {
  const categoryIds = [...new Set(candidates.map((candidate) => candidate.category.id))];
  for (const categoryId of categoryIds) {
    const inCategory = candidates.filter((candidate) => candidate.category.id === categoryId);
    if (inCategory.length < 2) continue;
    const category = inCategory[0].category;
    const sourceValues = new Set(inCategory.map((candidate) => candidate.unit.value));
    const orderedTargets = [
      defaultTargetUnit(category, inCategory[0].unit.value),
      ...category.units.filter((unit) => !sourceValues.has(unit.value)),
    ];
    for (const targetUnit of orderedTargets) {
      if (!targetUnit) continue;
      const target: UnitCandidate = { category, unit: targetUnit };
      const alternatives = inCategory.flatMap((candidate) => {
        const result = buildSmartSuccess(value, candidate, target);
        return result.status === "success" ? [result] : [];
      });
      if (alternatives.length > 1 && new Set(alternatives.map((alternative) => alternative.result)).size === alternatives.length) {
        return alternatives;
      }
    }
  }
  return candidates.flatMap((candidate) => {
    const target = defaultTargetUnit(candidate.category, candidate.unit.value);
    if (!target) return [];
    const result = buildSmartSuccess(value, candidate, { category: candidate.category, unit: target });
    return result.status === "success" ? [result] : [];
  });
};

const parseFreeformQuery = (query: string): SmartConversionQuery | undefined => {
  const text = query.trim().replace(/\?+$/, "").trim();
  if (!text) return undefined;

  const howManyMatch = text.match(
    /^(?:how\s+many|ile)\s+(.+?)\s+(?:in|into|do|w)\s+(.+?)(?:\s+(?:is|jest))?$/i,
  );
  if (howManyMatch) {
    const target = howManyMatch[1].replace(/\s+(?:are|is|je)$/i, "").trim();
    const source = howManyMatch[2].trim();
    const sourceWithOne = /^(?:a|an)\s+/i.test(source) ? `1 ${source}` : source;
    return parseSmartConversionQuery(`${sourceWithOne} to ${target}`);
  }

  const howManyDirect = text.match(/^(?:how\s+many|ile)\s+(.+?)\s+(?:are|is|je)\s+(.+)$/i);
  if (howManyDirect) {
    const target = howManyDirect[1].trim();
    const source = howManyDirect[2].trim();
    const sourceWithOne = /^(?:a|an)\s+/i.test(source) ? `1 ${source}` : source;
    return parseSmartConversionQuery(`${sourceWithOne} to ${target}`);
  }

  const matches = findUnitMatches(text);
  if (matches.length === 0) return undefined;
  const meaningful = matches.filter(
    (match, index) => !(match.phrase.toLowerCase() === "in" && index > 0 && index < matches.length - 1),
  );
  if (meaningful.length === 0) return undefined;

  const resolvedMeaningful = meaningful.map((match) => {
    const exact = resolveUnit(match.phrase);
    return { ...match, candidates: exact.length > 0 ? exact : match.candidates };
  });
  const first = resolvedMeaningful[0];
  const last = resolvedMeaningful[resolvedMeaningful.length - 1];
  const value = parseFreeformValue(text.slice(0, first.index));
  if ("error" in value) return { status: "invalid", message: value.error };

  const between = text.slice(first.index + first.phrase.length, last.index);
  const extraNumbers = [...between.matchAll(new RegExp(freeformNumberPattern.source, "g"))];
  if (extraNumbers.length > 0) {
    return { status: "invalid", message: "Please enter one value at a time." };
  }

  if (meaningful.length === 1) {
    if (first.candidates.length > 1) {
      const alternatives = buildSingleUnitAlternatives(first.candidates, value.value);
      if (alternatives.length > 1) {
        return {
          status: "ambiguous",
          message: "This unit has more than one valid interpretation. Choose the one you mean.",
          alternatives,
        };
      }
      if (alternatives.length === 1) return alternatives[0];
    }
    const candidate = first.candidates[0];
    if (!candidate) return { status: "invalid", message: "We couldn't match the unit." };
    const to = defaultTargetUnit(candidate.category, candidate.unit.value);
    if (!to) return { status: "invalid", message: "No default target unit is available for this category." };
    return buildSmartSuccess(value.value, candidate, { category: candidate.category, unit: to });
  }

  const from = first.candidates.length === 1 ? first.candidates[0] : undefined;
  const to = last.candidates.length === 1 ? last.candidates[0] : undefined;
  if (!from || !to) {
    return {
      status: "ambiguous",
      message: "That unit abbreviation is ambiguous. Check its capitalization or use the full unit name.",
    };
  }
  if (from.category.id !== to.category.id) {
    return { status: "invalid", message: "Choose source and target units from the same category." };
  }
  return buildSmartSuccess(value.value, from, to);
};

const localizedUnitAmbiguity = (rawUnit: string): string | undefined => {
  const unit = normalizeUnitText(rawUnit);
  if (unit === "pfund") {
    return "German “Pfund” commonly means 500 g. Use lb or “englische Pfund” for international pounds.";
  }
  if (unit === "livre" || unit === "livres") {
    return "French “livre” can mean 500 g. Use lb or “livres anglaises” for international pounds.";
  }
  return undefined;
};

const fractionToken = `(?:(?:\\d+\\s+)?\\d+\\s*[\\/⁄]\\s*\\d+|(?:\\d+\\s*)?[${VULGAR_FRACTION_CHARACTERS}])`;
const decimalToken = `(?:(?:\\d+(?:[.,]\\d*)?)|(?:[.,]\\d+))(?:e[+-]?\\d+)?`;
const queryCommand = "(?:convert|przelicz|zamień|zamien|rechne|berechne|wandle|convertir|convertis|convertissez)";
const queryConnector = "(?:to|in|into|as|na|w|zu|en|vers|=>|->|=|ile\\s+to)";
const queryPattern = new RegExp(`^(?:${queryCommand}\\s+|(?:ile\\s+(?:to|jest))\\s+)?([+-]?(?:${fractionToken}|${decimalToken}))\\s*(.+?)\\s+${queryConnector}\\s+(.+?)\\s*\\??$`, "i");
const compoundFeetInchesPattern = new RegExp(
  `^(?:${queryCommand}\\s+|(?:ile\\s+(?:to|jest))\\s+)?(${decimalToken})\\s*(?:ft|feet|foot|['′])\\s*(${decimalToken})\\s*(?:in|inches|inch|["″])?\\s+${queryConnector}\\s+(.+?)\\s*\\??$`,
  "i",
);
const metricHeightPattern = new RegExp(
  `^(?:${queryCommand}\\s+|(?:ile\\s+(?:to|jest))\\s+)?(${decimalToken})\\s*(cm|centimeters?|centimetres?|m|meters?|metres?)\\s+${queryConnector}\\s+(?:feet|foot|ft)\\s*(?:and|\\+|plus)\\s*(?:inches|inch|in)\\s*\\??$`,
  "i",
);

const looksLikeGroupedThousands = (value: string): boolean =>
  /^[+-]?[1-9]\d{0,2}[.,]\d{3}$/.test(value);

const serializeShareableValue = (value: number): string | undefined => {
  const text = String(value);
  if (!/[eE]/.test(text)) return text;

  const [coefficient, rawExponent] = text.toLowerCase().split("e");
  const sign = coefficient.startsWith("-") ? "-" : "";
  const unsigned = coefficient.replace(/^[+-]/, "");
  const decimalIndex = (unsigned.includes(".") ? unsigned.indexOf(".") : unsigned.length) + Number(rawExponent);
  const digits = unsigned.replace(".", "");
  const expanded = decimalIndex <= 0
    ? `${sign}0.${"0".repeat(-decimalIndex)}${digits}`
    : decimalIndex >= digits.length
      ? `${sign}${digits}${"0".repeat(decimalIndex - digits.length)}`
      : `${sign}${digits.slice(0, decimalIndex)}.${digits.slice(decimalIndex)}`;
  return expanded.length <= 120 ? expanded : undefined;
};

export const parseSmartConversionQuery = (input: string): SmartConversionQuery => {
  const query = normalizePolishUnits(input.trim());
  const metricHeightMatch = query.trim().match(metricHeightPattern);
  if (metricHeightMatch) {
    const inputValue = Number(metricHeightMatch[1].replace(",", "."));
    if (!Number.isFinite(inputValue) || inputValue < 0) {
      return { status: "invalid", message: "Enter zero or a positive height." };
    }
    const sourceUnit = normalizeUnitText(metricHeightMatch[2]);
    const centimeters = sourceUnit.startsWith("m") && sourceUnit !== "millimeters"
      ? inputValue * 100
      : inputValue;
    const cmValue = serializeShareableValue(centimeters);
    if (!cmValue) return { status: "invalid", message: "That height is outside the supported shareable input range." };
    return {
      status: "success",
      categoryId: "height",
      categoryTitle: "Height",
      from: "centimeters",
      fromLabel: "Centimeters",
      fromSymbol: "cm",
      to: "feet_inches",
      toLabel: "Feet and inches",
      toSymbol: "ft + in",
      value: centimeters,
      result: centimeters / 2.54,
      inputDisplay: `${metricHeightMatch[1]} ${metricHeightMatch[2]}`,
      resultDisplay: formatFeetInches(centimeters, 2),
      destination: `/height?direction=cm-to-feet-inches&cm=${encodeURIComponent(cmValue)}&precision=2`,
    };
  }

  const compoundMatch = query.trim().match(compoundFeetInchesPattern);
  if (compoundMatch) {
    const feet = Number(compoundMatch[1].replace(",", "."));
    const inches = Number(compoundMatch[2].replace(",", "."));
    if (!Number.isFinite(feet) || !Number.isFinite(inches) || feet < 0 || inches < 0 || inches >= 12) {
      return { status: "invalid", message: "Use a positive height with inches from 0 to less than 12." };
    }
    const parsed = parseSmartConversionQuery(`${feet * 12 + inches} inches to ${compoundMatch[3]}`);
    return parsed.status === "success"
      ? { ...parsed, inputDisplay: `${compoundMatch[1]} ft ${compoundMatch[2]} in` }
      : parsed;
  }

  const match = query.trim().match(queryPattern);
  if (!match) {
    const freeform = parseFreeformQuery(query);
    return freeform ?? { status: "no-match" };
  }

  if (looksLikeGroupedThousands(match[1])) {
    return {
      status: "invalid",
      message: "Use digits without thousands separators, for example 1000. Use a comma only as a decimal separator, for example 2,5.",
    };
  }

  const value = isFractionLike(match[1])
    ? parseLocaleQuantity(match[1], "en-US")
    : Number(match[1].replace(",", "."));
  if (value === undefined || !Number.isFinite(value)) {
    return {
      status: "invalid",
      message: isFractionLike(match[1])
        ? "Enter a valid fraction with a non-zero denominator."
        : "Enter a finite numeric value.",
    };
  }
  if (!serializeShareableValue(value)) {
    return { status: "invalid", message: "That number is outside the supported shareable input range." };
  }

  const localizedAmbiguity = localizedUnitAmbiguity(match[2]) ?? localizedUnitAmbiguity(match[3]);
  if (localizedAmbiguity) return { status: "ambiguous", message: localizedAmbiguity };

  const fromCandidates = resolveUnit(match[2]);
  const toCandidates = resolveUnit(match[3]);
  if (fromCandidates.length === 0) {
    return { status: "invalid", message: `We couldn't match the source unit “${match[2]}”.` };
  }
  if (toCandidates.length === 0) {
    return { status: "invalid", message: `We couldn't match the target unit “${match[3]}”.` };
  }

  const compatiblePairs = fromCandidates.flatMap((from) => toCandidates
    .filter((to) => to.category.id === from.category.id)
    .map((to) => ({ from, to })));

  if (compatiblePairs.length === 0) {
    return { status: "invalid", message: "Choose source and target units from the same category." };
  }

  const alternatives = compatiblePairs.length > 1
    ? compatiblePairs
        .map(({ from, to }) => buildSmartSuccess(value, from, to))
        .filter((alternative): alternative is SmartConversionSuccess => alternative.status === "success")
    : [];

  if (alternatives.length > 1) {
    return {
      status: "ambiguous",
      message: "This unit has more than one valid interpretation. Choose the one you mean.",
      alternatives,
    };
  }
  if (alternatives.length === 1) return alternatives[0];

  const [{ from, to }] = compatiblePairs;
  return buildSmartSuccess(value, from, to);
};

export const buildSmartConversionUrl = (conversion: SmartConversionSuccess): string => {
  if (conversion.destination) return conversion.destination;
  const value = serializeShareableValue(conversion.value);
  if (!value) throw new Error("Smart conversion value is not shareable.");
  const params = new URLSearchParams({
    from: conversion.from,
    to: conversion.to,
    value,
  });
  return `/${conversion.categoryId}?${params.toString()}`;
};
