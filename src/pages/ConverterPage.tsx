import { useEffect } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Info,
} from "lucide-react";
import { Helmet } from "react-helmet-async";
import { Link, useParams } from "react-router-dom";
import { categories, getCategory, getUnit } from "@/lib/conversion-data";
import { convertExact } from "@/lib/conversions";
import { getCategoryPairPages, getPairPage, pairPagePath } from "@/lib/pair-pages";
import ConversionSection from "@/components/ConversionSection";
import BMICalculator from "@/components/BMICalculator";
import CookingCalculator from "@/components/CookingCalculator";
import HeightCalculator from "@/components/HeightCalculator";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import AdSlot from "@/components/AdSlot";
import MethodologySection from "@/components/MethodologySection";
import { getMethodology } from "@/lib/methodology";

const HOME_TITLE = "Q Converter — Free Online Unit Converter";
const NOT_FOUND_TITLE = "Page not found — Q Converter";
const SITE_ORIGIN = "https://qconverter.netlify.app";
const SOCIAL_IMAGE_URL = `${SITE_ORIGIN}/og-q-converter.png`;

const metaDescription = (description: string): string => {
  const suffix = " Free converter with precise, shareable results.";
  const combined = `${description}${suffix}`;
  if (combined.length <= 155) return combined;
  const shortened = combined.slice(0, 152);
  return `${shortened.slice(0, shortened.lastIndexOf(" "))}…`;
};

export default function ConverterPage() {
  const { categoryId, pairId } = useParams();
  const category = getCategory(categoryId);
  const pair = getPairPage(categoryId, pairId);
  const missingPage = !category || Boolean(pairId && !pair);
  const toolName = pair?.title ?? (category
    ? `${category.title} ${category.converter === "calculator" ? "Calculator" : "Converter"}`
    : "");
  const pageTitle = missingPage
    ? NOT_FOUND_TITLE
    : pair
      ? `${toolName} — Q Converter`
      : category
        ? `${toolName} — Free Online Q Converter`
        : HOME_TITLE;

  useEffect(() => {
    // Keep the browser title populated even when Helmet is applied after hydration.
    document.title = pageTitle;
  }, [pageTitle]);

  if (!category || missingPage) {
    return (
      <>
        <Helmet>
          <title>{NOT_FOUND_TITLE}</title>
          <meta name="robots" content="noindex, follow" />
        </Helmet>
        <div className="min-h-screen bg-[var(--canvas)]">
          <Navbar />
          <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
            <Link
              to={category ? `/${category.id}` : "/"}
              className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-indigo-600 hover:text-indigo-800"
            >
              <ArrowLeft aria-hidden="true" className="h-4 w-4" /> {category
                ? `Back to ${category.title.toLowerCase()} conversions`
                : "Back to all conversions"}
            </Link>
            <h1 className="mt-8 text-3xl font-semibold tracking-tight text-slate-950">
              Conversion page not found
            </h1>
            <p className="mt-3 text-slate-600">
              Choose a supported conversion category or curated pair from the navigation.
            </p>
          </main>
          <Footer />
        </div>
      </>
    );
  }

  const fromUnit = pair ? getUnit(category, pair.fromUnit)! : undefined;
  const toUnit = pair ? getUnit(category, pair.toUnit)! : undefined;
  const canonicalPath = pair ? pairPagePath(pair) : `/${category.id}`;
  const canonicalUrl = `${SITE_ORIGIN}${canonicalPath}`;
  const pageDescription = pair?.description ?? metaDescription(category.description);
  const heroDescription = pair?.intro ?? category.description;
  const methodology = getMethodology(category.id);
  const categoryPairs = getCategoryPairPages(category.id);
  const relatedPairs = categoryPairs.filter(({ id }) => id !== pair?.id);
  const examples = pair
    ? pair.examples.map((input) => ({ input, from: pair.fromUnit, to: pair.toUnit }))
    : category.examples;
  const firstExample = category.converter === "calculator" ? undefined : category.examples[0];
  const firstFromUnit = firstExample ? getUnit(category, firstExample.from) : undefined;
  const firstToUnit = firstExample ? getUnit(category, firstExample.to) : undefined;
  const calculatorAnswers: Record<string, string> = {
    bmi: "Calculate BMI from height and weight.",
    "grams-to-cups": "Convert grams to US cups by ingredient.",
    height: "Convert centimeters to feet and inches.",
  };
  const exampleAnswer = category.converter === "calculator"
    ? calculatorAnswers[category.id] ?? `Convert between ${category.title.toLowerCase()} units instantly.`
    : firstFromUnit && firstToUnit && firstExample
      ? `1 ${firstFromUnit.symbol} = ${convertExact(1, firstExample.from, firstExample.to, category.id).toLocaleString("en-US", { maximumSignificantDigits: 12 })} ${firstToUnit.symbol}.`
      : `Convert between ${category.title.toLowerCase()} units instantly.`;
  const answerFirst = pair && fromUnit && toUnit
    ? `1 ${fromUnit.symbol} = ${convertExact(1, pair.fromUnit, pair.toUnit, pair.categoryId).toLocaleString("en-US", { maximumSignificantDigits: 12 })} ${toUnit.symbol}.`
    : exampleAnswer;
  const activeFormula = pair?.formula ?? category.formula;
  const activeFaq = pair && fromUnit && toUnit
    ? [
        {
          question: `How do I convert ${fromUnit.label.toLowerCase()} to ${toUnit.label.toLowerCase()}?`,
          answer: `Use ${pair.formula}. Enter a value in the calculator to keep full numeric precision until the result is formatted.`,
        },
        {
          question: `What is 1 ${fromUnit.symbol} in ${toUnit.symbol}?`,
          answer: `1 ${fromUnit.symbol} equals ${convertExact(1, pair.fromUnit, pair.toUnit, pair.categoryId).toLocaleString("en-US", { maximumSignificantDigits: 12 })} ${toUnit.symbol}.`,
        },
        {
          question: "Are the displayed results rounded?",
          answer: "The conversion uses the sourced catalog definitions and retains full JavaScript number precision until display formatting is applied.",
        },
      ]
    : category.faq;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: toolName,
    applicationCategory: "UtilitiesApplication",
    description: pageDescription,
    url: canonicalUrl,
  };
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: SITE_ORIGIN,
      },
      pair
        ? { "@type": "ListItem", position: 2, name: `${category.title} Converter`, item: `${SITE_ORIGIN}/${category.id}` }
        : { "@type": "ListItem", position: 2, name: toolName },
      ...(pair ? [{ "@type": "ListItem", position: 3, name: toolName, item: canonicalUrl }] : []),
    ],
  };
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: activeFaq.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };

  return (
    <>
      <Helmet>
        <title>{pageTitle}</title>
        <meta
          name="description"
          content={pageDescription}
        />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={toolName} />
        <meta property="og:description" content={pageDescription} />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:image" content={SOCIAL_IMAGE_URL} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content="Q Converter — Every measurement, made clear." />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={toolName} />
        <meta name="twitter:description" content={pageDescription} />
        <meta name="twitter:image" content={SOCIAL_IMAGE_URL} />
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
        <script type="application/ld+json">{JSON.stringify(breadcrumb)}</script>
        <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>
      </Helmet>

      <div className="min-h-screen bg-[var(--canvas)] text-[var(--ink)]">
        <Navbar />
        <main className="mx-auto max-w-4xl px-4 py-2 sm:px-6 sm:py-5 lg:py-6">
          <div>
            <header className="mb-2 sm:mb-4">
              <nav aria-label="Breadcrumb">
                <ol className="flex min-h-11 flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-600 sm:text-sm">
                  <li>
                    <Link
                      to={pair ? `/${category.id}` : "/"}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-md transition-colors duration-150 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                    >
                      <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
                      {pair ? `All ${category.title} conversions` : "Converters"}
                    </Link>
                  </li>
                  <li aria-hidden="true" className="text-slate-300">/</li>
                  <li aria-current="page" className="min-w-0 truncate text-slate-700">
                    {pair && fromUnit && toUnit
                      ? `${fromUnit.label} to ${toUnit.label}`
                      : category.title}
                  </li>
                </ol>
              </nav>
              <h1 className="text-2xl font-bold leading-[1.05] tracking-[-0.035em] text-slate-950 sm:mt-1 sm:text-4xl">
                {toolName}
              </h1>
            </header>

            <div className="flex flex-wrap items-center gap-2">
              <p className="max-w-3xl text-sm font-semibold leading-4 text-slate-950 sm:text-base sm:leading-6" data-testid="answer-first">
                {answerFirst}
                <span className="sr-only"> {heroDescription}</span>
              </p>
              <span className="hidden shrink-0 items-center rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 sm:inline-flex">
                {pair ? "Curated reference" : "Sourced factors"}
              </span>
            </div>

            {category.id === "bmi" || category.id === "grams-to-cups" || category.id === "height" ? (
              <section
                className="overflow-hidden rounded-[1.5rem] border border-slate-200 bg-white p-4 shadow-[0_18px_50px_rgba(11,16,32,0.08)] sm:p-6"
                aria-labelledby="converter-heading"
              >
                <h2 id="converter-heading" className="sr-only">
                  {category.id === "bmi"
                    ? `Calculate ${category.title}`
                    : category.id === "height"
                      ? "Convert height"
                      : "Convert cooking measurements"}
                </h2>
                {category.id === "bmi" ? (
                  <BMICalculator title={category.title} />
                ) : category.id === "height" ? (
                  <HeightCalculator />
                ) : (
                  <CookingCalculator />
                )}
              </section>
            ) : (
              <ConversionSection
                title={category.title}
                units={category.units}
                categoryId={category.id}
                initialFromUnit={pair?.fromUnit}
                initialToUnit={pair?.toUnit}
              />
            )}

            <AdSlot placement="converter-after-answer" />

            <div className="mt-5 grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
              <section
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_4px_18px_rgba(15,23,42,0.04)] sm:p-6"
                aria-labelledby="formula-heading"
              >
                <div className="flex items-center gap-2">
                  <Info
                    aria-hidden="true"
                    className="h-4 w-4 text-indigo-600"
                  />
                  <h2
                    id="formula-heading"
                    className="text-sm font-semibold uppercase tracking-[0.12em] text-slate-700"
                  >
                    Formula
                  </h2>
                </div>
                <p className="mt-4 rounded-xl bg-slate-50 p-4 font-mono text-xs leading-6 text-slate-700 sm:text-sm">
                  {activeFormula}
                </p>
                <p className="mt-3 text-sm leading-6 text-slate-500">
                  Calculations use the central unit catalog and preserve
                  precision until the result is formatted.
                </p>
              </section>
              {category.converter !== "calculator" && (
                <section
                  className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_4px_18px_rgba(15,23,42,0.04)] sm:p-6"
                  aria-labelledby="examples-heading"
                >
                  <div className="flex items-center justify-between gap-3">
                    <h2
                      id="examples-heading"
                      className="text-sm font-semibold uppercase tracking-[0.12em] text-slate-700"
                    >
                      {pair ? "Reference conversions" : "Common conversions"}
                    </h2>
                    <ArrowUpRight
                      aria-hidden="true"
                      className="h-4 w-4 text-slate-600"
                    />
                  </div>
                  {pair && (
                    <p className="mt-2 text-xs leading-5 text-slate-500">
                      Fixed reference values use en-US formatting and up to 12 significant digits.
                    </p>
                  )}
                  <div className="mt-4 min-w-0 max-w-full overflow-x-auto">
                    <table className="w-full table-fixed text-left text-sm sm:min-w-[420px]">
                      <caption className="sr-only">
                        {pair && fromUnit && toUnit
                          ? `${fromUnit.label} to ${toUnit.label} example conversions`
                          : `Example ${category.title} conversions`}
                      </caption>
                      <thead>
                        <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-600">
                          <th scope="col" className="pb-3 pr-3 font-medium">
                            Input
                          </th>
                          <th scope="col" className="pb-3 pr-3 font-medium">
                            From
                          </th>
                          <th scope="col" className="pb-3 pr-3 font-medium">
                            To
                          </th>
                          <th scope="col" className="pb-3 font-medium">
                            Result
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {examples.map((example) => {
                          const from = category.units.find(
                            (unit) => unit.value === example.from,
                          );
                          const to = category.units.find(
                            (unit) => unit.value === example.to,
                          );
                          const result = convertExact(
                            example.input,
                            example.from,
                            example.to,
                            category.id,
                          );
                          return (
                            <tr
                              key={`${example.input}-${example.from}-${example.to}`}
                              className="border-b border-slate-100 last:border-0"
                            >
                              <td className="break-words py-3 pr-3 text-slate-700">
                                {example.input}
                              </td>
                              <td className="break-words py-3 pr-3 text-slate-500">
                                {from?.label}
                              </td>
                              <td className="break-words py-3 pr-3 text-slate-500">
                                {to?.label}
                              </td>
                              <td className="break-words py-3 font-semibold text-slate-950">
                                {result.toLocaleString("en-US", { maximumSignificantDigits: 12 })}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </div>

            {relatedPairs.length > 0 && (
              <section
                className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_4px_18px_rgba(15,23,42,0.04)] sm:mt-8 sm:p-6"
                aria-labelledby="related-pairs-heading"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h2 id="related-pairs-heading" className="text-xl font-semibold tracking-tight text-slate-950">
                      {pair ? `Related ${category.title.toLowerCase()} conversions` : `Common ${category.title.toLowerCase()} conversions`}
                    </h2>
                    <p className="mt-1 text-sm leading-6 text-slate-600">
                      Curated references with worked examples, formulas and the full interactive converter.
                    </p>
                  </div>
                  {pair && (
                    <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-indigo-700 hover:text-indigo-900" to={`/${category.id}`}>
                      View all {category.title.toLowerCase()} units
                    </Link>
                  )}
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {relatedPairs.map((relatedPair) => (
                    <Link
                      key={relatedPair.id}
                      to={pairPagePath(relatedPair)}
                      className="group flex min-h-11 items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-800 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                    >
                      {relatedPair.title.replace(" Converter", "")}
                      <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-600 transition-colors group-hover:text-indigo-700" />
                    </Link>
                  ))}
                </div>
              </section>
            )}

            <section
              className="mt-8 border-t border-slate-200 pt-6 sm:mt-10 sm:pt-8"
              aria-labelledby="faq-heading"
            >
              <h2
                id="faq-heading"
                className="text-2xl font-semibold tracking-tight text-slate-950"
              >
                Frequently asked questions
              </h2>
              <div className="mt-4 grid gap-3">
                {activeFaq.map((item) => (
                  <details
                    key={item.question}
                    className="rounded-2xl border border-slate-200 bg-white px-5 py-4"
                  >
                    <summary className="cursor-pointer pr-5 font-medium text-slate-900">
                      {item.question}
                    </summary>
                    <p className="mt-3 text-sm leading-6 text-slate-500">
                      {item.answer}
                    </p>
                  </details>
                ))}
              </div>
            </section>
            <MethodologySection categoryId={category.id} sources={methodology} />
          </div>
        </main>

        <Footer />
      </div>
    </>
  );
}

export { categories };
