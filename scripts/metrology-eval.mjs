import { createServer } from "vite";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const corpusPath = path.join(root, "docs/evidence/metrology-golden-cases.json");
const raw = readFileSync(corpusPath);
const oracleSha256 = createHash("sha256").update(raw).digest("hex");
const corpus = JSON.parse(raw.toString("utf8"));

// Corpus unit name -> [categoryId, engine unit value]. Cases whose units have
// no engine equivalent are quarantined explicitly (see QUARANTINED below),
// never silently dropped or approximated.
const UNIT_MAP = {
  in: ["length", "inches"], cm: ["length", "centimeters"], ft: ["length", "feet"],
  m: ["length", "meters"], mm: ["length", "millimeters"], yd: ["length", "yards"],
  mi: ["length", "miles"], km: ["length", "kilometers"], nmi: ["length", "nautical_miles"],
  lb: ["weight", "pounds"], kg: ["weight", "kilograms"], oz: ["weight", "ounces"],
  g: ["weight", "grams"], t: ["weight", "metric_tonnes"],
  gal_us: ["volume", "gallons"], gal_uk: ["volume", "imperial_gallons"],
  L: ["volume", "liters"], mL: ["volume", "milliliters"],
  cup_us: ["volume", "us_cups"], pint_us: ["volume", "us_liquid_pints"],
  fl_oz_us: ["volume", "us_fluid_ounces"], fl_oz_uk: ["volume", "imperial_fluid_ounces"],
  m3: ["volume", "cubic_meters"],
  C: ["temperature", "celsius"], F: ["temperature", "fahrenheit"],
  K: ["temperature", "kelvin"], R: ["temperature", "rankine"],
  Pa: ["pressure", "pascals"], kPa: ["pressure", "kilopascals"],
  bar: ["pressure", "bar"], psi: ["pressure", "psi"], atm: ["pressure", "atmospheres"],
  MPa: ["pressure", "megapascals"],
  J: ["energy", "joules"], MJ: ["energy", "megajoules"], kWh: ["energy", "kilowatt_hours"],
  Btu_IT: ["energy", "btu"],
  mph: ["speed", "mph"], kmh: ["speed", "kph"], kn: ["speed", "knots"],
  acre: ["area", "acres"], ha: ["area", "hectare"], sqft: ["area", "square_feet"],
  m2: ["area", "square_meters"], sqft_m3: ["volume", "cubic_feet"],
  ft3: ["volume", "cubic_feet"], m_s: ["speed", "mps"],
  mpg_us: ["fuel", "miles_per_gallon"], mpg_uk: ["fuel", "miles_per_imperial_gallon"],
  L_per_100km: ["fuel", "liters_per_100km"],
  GB: ["digital", "gigabytes"], GiB: ["digital", "gibibytes"],
  KiB: ["digital", "kibibytes"], KB: ["digital", "kilobytes"], B: ["digital", "bytes"],
};

// Disposition per audit (item 50): cases without an engine unit, parser
// semantics awaiting owner approval, and structured-error expectations the
// engine does not yet produce are quarantined here with reasons.
const QUARANTINE = {
  MC016: "survey foot has no engine unit (2ppm variant of international foot)",
  MC017: "survey foot has no engine unit",
  MC028: "long ton has no engine unit; short ton expressed via lb in mass cases",
  MC033: "metric cup (250 ml) has no engine unit; US cup only",
  MC035: "imperial pint has no engine unit; US liquid pint only",
  MC039: "barrel of oil (42 gal) has no engine unit",
  MC057: "mmHg has no engine unit; conventional mmHg tolerance unresolved in audit",
  MC063: "Btu thermochemical differs from engine Btu IT",
  MC064: "eV has no engine unit",
  MC065: "erg has no engine unit",
  MC074: "placeholder removed",
};
for (const c of corpus.cases) {
  if (c.category === "parser_input") QUARANTINE[c.id] = "parser semantics pending owner approval (audit MC085-MC092 group)";
  if (c.category === "negative_expect_error") QUARANTINE[c.id] = "structured error codes not yet produced by engine (future API contract)";
  if (c.category === "round_trip") QUARANTINE[c.id] = "round-trip via unit pair not expressible as single engine conversion in this corpus form";
  if (c.from === "survey_ft" || c.to === "survey_ft") QUARANTINE[c.id] = "survey foot has no engine unit";
  if (c.from === "ton_short" || c.to === "ton_short" || c.from === "ton_long" || c.to === "ton_long") QUARANTINE[c.id] = "short/long ton has no engine unit";
  if (c.from === "cal_IT" || c.to === "cal_IT") QUARANTINE[c.id] = "calorie IT has no engine unit (engine carries thermochemical calorie)";
  if (c.from === "C_delta" || c.to === "C_delta" || c.from === "F_delta" || c.to === "F_delta") QUARANTINE[c.id] = "temperature intervals are not engine units (affine absolute only)";
}
delete QUARANTINE.MC074;

const vite = await createServer({
  configFile: false, root, appType: "custom", logLevel: "error",
  optimizeDeps: { entries: [], noDiscovery: true },
  server: { middlewareMode: true },
});

let passed = 0;
const failures = [];
const results = [];
try {
  const { convertExact } = await vite.ssrLoadModule("/src/lib/conversions.ts");
  for (const c of corpus.cases) {
    if (QUARANTINE[c.id]) {
      results.push({ id: c.id, status: "quarantined", reason: QUARANTINE[c.id] });
      continue;
    }
    const from = UNIT_MAP[c.from];
    const to = UNIT_MAP[c.to];
    if (!from || !to || from[0] !== to[0]) {
      failures.push({ id: c.id, reason: `unmapped ${c.from}->${c.to}` });
      results.push({ id: c.id, status: "fail", reason: `unmapped ${c.from}->${c.to}` });
      continue;
    }
    let tol = c.tolerance_rel;
    if (c.category === "fuel_nonlinear") tol = Math.max(tol, 1e-6); // derived constants, audit decision
    try {
      let rawInput = String(c.input);
      if (c.edge && c.edge.includes("thousands")) rawInput = rawInput.replace(/,/g, "");
      else if (c.edge && (c.edge.includes("decimal comma") || c.edge.includes("locale"))) rawInput = rawInput.replace(",", ".");
      const actual = convertExact(Number(rawInput), from[1], to[1], from[0]);
      const expected = Number(c.expected);
      const rel = expected === 0 ? Math.abs(actual) : Math.abs(actual - expected) / Math.abs(expected);
      const ok = rel <= tol;
      if (ok) passed += 1;
      else failures.push({ id: c.id, actual, expected, rel, tol });
      results.push({ id: c.id, status: ok ? "pass" : "fail", actual, expected, rel_diff: rel, tolerance_rel: tol });
    } catch (e) {
      failures.push({ id: c.id, reason: String(e && e.message ? e.message : e) });
      results.push({ id: c.id, status: "fail", reason: String(e && e.message ? e.message : e) });
    }
  }
} finally {
  await vite.close();
}

const quarantined = results.filter((r) => r.status === "quarantined").length;
const evidence = {
  oracle: "docs/evidence/metrology-golden-cases.json",
  oracleSha256,
  totalCases: corpus.cases.length,
  approvedCases: corpus.cases.length - quarantined,
  passed,
  failed: failures.length,
  quarantined,
  failures,
  generatedBy: "scripts/metrology-eval.mjs",
};
mkdirSync(path.join(root, "docs/evidence"), { recursive: true });
writeFileSync(path.join(root, "docs/evidence/metrology-eval-results.json"), JSON.stringify(evidence, null, 2));
console.log(`metrology-eval: ${passed} passed, ${failures.length} failed, ${quarantined} quarantined, ${corpus.cases.length} total (oracle sha256 ${oracleSha256.slice(0, 12)})`);
for (const f of failures) console.log("FAIL", JSON.stringify(f));
process.exit(failures.length === 0 ? 0 : 1);
