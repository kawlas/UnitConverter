import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputPath = path.join(root, "docs/evidence/conversion-correctness.json");

const vite = await createServer({
  configFile: false,
  root,
  appType: "custom",
  logLevel: "error",
  optimizeDeps: { entries: [], noDiscovery: true },
  server: { middlewareMode: true },
});

try {
  const [
    { convertExact },
    { calculateAdultBmi },
    { convertCookingMeasurement },
    { getMethodology, methodologySources },
  ] = await Promise.all([
    vite.ssrLoadModule("/src/lib/conversions.ts"),
    vite.ssrLoadModule("/src/lib/bmi.ts"),
    vite.ssrLoadModule("/src/lib/cooking-conversions.ts"),
    vite.ssrLoadModule("/src/lib/methodology.ts"),
  ]);

  const tolerances = {
    [methodologySources.bipm.id]: 1e-12,
    [methodologySources.nist.id]: 1e-12,
    [methodologySources.iec.id]: 1e-9,
    [methodologySources.cdc.id]: 0.05,
    [methodologySources.kingArthur.id]: 1e-12,
  };

  const cases = [
    {
      id: "bipm-inch-to-metre",
      sourceId: methodologySources.bipm.id,
      categoryId: "length",
      operation: "unit",
      value: 1,
      from: "inches",
      to: "meters",
      expected: 0.0254,
    },
    {
      id: "bipm-celsius-to-fahrenheit",
      sourceId: methodologySources.bipm.id,
      categoryId: "temperature",
      operation: "unit",
      value: 0,
      from: "celsius",
      to: "fahrenheit",
      expected: 32,
    },
    {
      id: "nist-us-gallon-to-litre",
      sourceId: methodologySources.nist.id,
      categoryId: "volume",
      operation: "unit",
      value: 1,
      from: "gallons",
      to: "liters",
      expected: 3.785411784,
    },
    {
      id: "nist-imperial-gallon-to-litre",
      sourceId: methodologySources.nist.id,
      categoryId: "volume",
      operation: "unit",
      value: 1,
      from: "imperial_gallons",
      to: "liters",
      expected: 4.54609,
    },
    {
      id: "iec-kibibyte-to-bits",
      sourceId: methodologySources.iec.id,
      categoryId: "digital",
      operation: "unit",
      value: 1,
      from: "kibibytes",
      to: "bits",
      expected: 8192,
    },
    {
      id: "iec-megabyte-to-bytes",
      sourceId: methodologySources.iec.id,
      categoryId: "digital",
      operation: "unit",
      value: 1,
      from: "megabytes",
      to: "bytes",
      expected: 1_000_000,
    },
    {
      id: "cdc-adult-bmi-metric",
      sourceId: methodologySources.cdc.id,
      categoryId: "bmi",
      operation: "bmi",
      height: "170",
      weight: "70",
      heightUnit: "cm",
      weightUnit: "kg",
      expected: 24.2,
      expectedCategory: "Healthy Weight",
    },
    {
      id: "king-arthur-flour-grams-to-cups",
      sourceId: methodologySources.kingArthur.id,
      categoryId: "grams-to-cups",
      operation: "cooking",
      value: 120,
      direction: "grams-to-cups",
      ingredientId: "all-purpose-flour",
      expected: 1,
    },
    {
      id: "king-arthur-brown-sugar-cups-to-grams",
      sourceId: methodologySources.kingArthur.id,
      categoryId: "grams-to-cups",
      operation: "cooking",
      value: 1.5,
      direction: "cups-to-grams",
      ingredientId: "packed-brown-sugar",
      expected: 319.5,
    },
  ];

  const results = cases.map((testCase) => {
    const tolerance = tolerances[testCase.sourceId];
    let actual;
    let actualCategory;
    let error;

    try {
      const sourceApplies = getMethodology(testCase.categoryId)
        .some(({ id }) => id === testCase.sourceId);
      if (!sourceApplies) {
        throw new Error(`Reference ${testCase.sourceId} is not registered for ${testCase.categoryId}.`);
      }

      if (testCase.operation === "unit") {
        actual = convertExact(testCase.value, testCase.from, testCase.to, testCase.categoryId);
      } else if (testCase.operation === "bmi") {
        const result = calculateAdultBmi(
          testCase.height,
          testCase.weight,
          testCase.heightUnit,
          testCase.weightUnit,
        );
        if (result.status !== "ready") {
          throw new Error(`BMI evaluation returned ${result.status}.`);
        }
        actual = result.bmi;
        actualCategory = result.category;
      } else {
        actual = convertCookingMeasurement(
          testCase.value,
          testCase.direction,
          testCase.ingredientId,
        );
      }
    } catch (caught) {
      error = caught instanceof Error ? caught.message : String(caught);
    }

    const absoluteError = Number.isFinite(actual)
      ? Math.abs(actual - testCase.expected)
      : null;
    const passed = !error &&
      tolerance !== undefined &&
      absoluteError !== null &&
      absoluteError <= tolerance &&
      (!testCase.expectedCategory || actualCategory === testCase.expectedCategory);

    return {
      id: testCase.id,
      sourceId: testCase.sourceId,
      categoryId: testCase.categoryId,
      operation: testCase.operation,
      expected: testCase.expected,
      ...(testCase.expectedCategory ? { expectedCategory: testCase.expectedCategory } : {}),
      actual: Number.isFinite(actual) ? actual : null,
      ...(actualCategory ? { actualCategory } : {}),
      absoluteError,
      tolerance,
      result: passed ? "pass" : "fail",
      ...(error ? { error } : {}),
    };
  });

  const passCount = results.filter(({ result }) => result === "pass").length;
  const failCount = results.length - passCount;
  const gitSha = execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: root,
    encoding: "utf8",
  }).trim();
  const workingTreeDiff = execFileSync("git", ["diff", "--binary", "HEAD"], {
    cwd: root,
    encoding: null,
  });
  const workingTreeDirty = execFileSync("git", ["status", "--porcelain"], {
    cwd: root,
    encoding: "utf8",
  }).trim().length > 0;
  const artifact = {
    command: "npm run eval:conversions",
    gitSha,
    workingTreeDirty,
    trackedDiffSha256: createHash("sha256").update(workingTreeDiff).digest("hex"),
    generatedAt: new Date().toISOString(),
    caseCount: results.length,
    passCount,
    failCount,
    result: failCount === 0 ? "pass" : "fail",
    tolerances,
    cases: results,
  };

  mkdirSync(path.dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(artifact, null, 2)}\n`);
  console.log(`Conversion correctness: ${passCount}/${results.length} passed; ${failCount} failed.`);
  console.log(`Evidence: ${path.relative(root, outputPath)} (SHA ${gitSha})`);
  if (failCount > 0) process.exitCode = 1;
} finally {
  await vite.close();
}
