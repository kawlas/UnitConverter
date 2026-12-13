import { describe, expect, it } from "vitest";
import { parseSmartConversionQuery, buildSmartConversionUrl } from "./smart-query";
import { convertAllExact, convert } from "./conversions";

describe("edge cases: smart query parser", () => {
  it.each([
    ["1 cal to J", "energy", "calories", "joules", 1, 4.184],
    ["1 Cal to J", "energy", "kilocalories", "joules", 1, 4184],
    ["1 kcal to J", "energy", "kilocalories", "joules", 1, 4184],
  ])("Cal/cal/kcal distinctness: %s", (query, categoryId, from, to, value, result) => {
    const q = parseSmartConversionQuery(query);
    if (q.status !== "success") throw new Error(`expected success for ${query}`);
    expect(q.categoryId).toBe(categoryId);
    expect(q.from).toBe(from);
    expect(q.to).toBe(to);
    expect(q.value).toBe(value);
    expect(q.result).toBeCloseTo(result);
  });

  it("digital case-sensitive symbols: KB ambiguous, kB=kilobytes, kb=kilobits", () => {
    const p = parseSmartConversionQuery("1 KB to B");
    if (p.status !== "ambiguous") throw new Error("expected ambiguous");
    expect(p.alternatives.map((a) => `${a.from}->${a.to}`)).toEqual([
      "kilobits->bytes",
      "kilobytes->bytes",
    ]);
    expect(p.alternatives.map((a) => a.result)).toEqual([125, 1000]);

    expect(parseSmartConversionQuery("1 kB to byte")).toMatchObject({ status: "success", from: "kilobytes" });
    expect(parseSmartConversionQuery("1 kb to bit")).toMatchObject({ status: "success", from: "kilobits" });
  });

  it("single ambiguous abbreviation offers both interpretations", () => {
    const p = parseSmartConversionQuery("1 KB");
    if (p.status !== "ambiguous") throw new Error("expected ambiguous");
    expect(p.alternatives?.map((a) => `${a.from}->${a.to}`)).toEqual([
      "kilobits->bits",
      "kilobytes->bits",
    ]);
    expect(p.alternatives?.map((a) => a.result)).toEqual([1000, 8000]);
  });

  it("P0 everyday ambiguity exposes US/UK, US/metric and mass/volume readings", () => {
    const gallon = parseSmartConversionQuery("1 gallon");
    if (gallon.status !== "ambiguous") throw new Error("expected gallon ambiguity");
    expect(gallon.alternatives?.map((a) => `${a.from}->${a.to}`)).toEqual([
      "gallons->liters",
      "imperial_gallons->liters",
    ]);
    expect(gallon.alternatives?.map((a) => a.result)).toEqual([3.785411784, 4.54609]);

    const cup = parseSmartConversionQuery("1 cup");
    if (cup.status !== "ambiguous") throw new Error("expected cup ambiguity");
    expect(cup.alternatives?.map((a) => `${a.from}->${a.to}`)).toEqual([
      "us_cups->liters",
      "metric_cups->liters",
    ]);
    expect(cup.alternatives?.map((a) => a.result)).toEqual([0.2365882365, 0.25]);

    const ounce = parseSmartConversionQuery("1 oz");
    if (ounce.status !== "ambiguous") throw new Error("expected ounce ambiguity");
    expect(ounce.alternatives?.map((a) => a.from).sort()).toEqual(["ounces", "us_fluid_ounces"]);

    expect(parseSmartConversionQuery("1 oz to ml")).toMatchObject({
      status: "success",
      from: "us_fluid_ounces",
    });
    expect(parseSmartConversionQuery("1 fl oz to ml")).toMatchObject({
      status: "success",
      from: "us_fluid_ounces",
    });
    expect(parseSmartConversionQuery("1 oz to g")).toMatchObject({ status: "success", from: "ounces" });

    expect(parseSmartConversionQuery("1 US gallon to liters")).toMatchObject({
      status: "success",
      from: "gallons",
    });
    expect(parseSmartConversionQuery("1 imperial gallon to liters")).toMatchObject({
      status: "success",
      from: "imperial_gallons",
    });
    expect(parseSmartConversionQuery("1 US cup to ml")).toMatchObject({
      status: "success",
      from: "us_cups",
    });
    expect(parseSmartConversionQuery("1 metric cup to ml")).toMatchObject({
      status: "success",
      from: "metric_cups",
    });
  });

  it("scientific notation outside the shareable range is rejected", () => {
    expect(parseSmartConversionQuery("1e120 meters to cm").status).toBe("invalid");
    expect(parseSmartConversionQuery("1e200 meters to cm").status).toBe("invalid");
    expect(parseSmartConversionQuery("1e-150 m to cm").status).toBe("invalid");
  });

  it("malformed fractions rejected, valid vulgar fractions accepted", () => {
    expect(parseSmartConversionQuery("1/0 m to cm").status).toBe("invalid");
    expect(parseSmartConversionQuery("1/2 inch to cm").status).toBe("success");
    for (const f of [
      "¼", "½", "¾", "⅐", "⅑", "⅒", "⅓", "⅔", "⅕", "⅖", "⅗", "⅘", "⅙", "⅚", "⅛", "⅜", "⅝", "⅞",
    ]) {
      expect(parseSmartConversionQuery(`${f} inch to cm`).status).toBe("success");
    }
  });

  it("whitespace trimming", () => {
    const q = parseSmartConversionQuery("  5   ft  to  cm  ");
    if (q.status !== "success") throw new Error("expected success");
    expect(q.value).toBe(5);
    expect(parseSmartConversionQuery("\t\n  5 \t ft \t to \t cm \t\n").status).toBe("success");
  });

  it("compound height rejection (inches >= 12)", () => {
    expect(parseSmartConversionQuery("5 ft 12 in to cm").status).toBe("invalid");
    expect(parseSmartConversionQuery("5 ft 11 in to cm").status).toBe("success");
  });

  it("special height intent opens /height", () => {
    const q = parseSmartConversionQuery("180 cm in feet and inches");
    if (q.status !== "success") throw new Error("expected success");
    expect(buildSmartConversionUrl(q)).toBe(
      "/height?direction=cm-to-feet-inches&cm=180&precision=2",
    );
  });

  it("localized Polish queries", () => {
    expect(parseSmartConversionQuery("ile to 10 kg na gramy").status).toBe("success");
    expect(parseSmartConversionQuery("zamień 5ha na metry kwadratowe").status).toBe("success");
  });

  it("freeform 'how many' queries", () => {
    expect(parseSmartConversionQuery("how many feet are in 3 meters").status).toBe("success");
    expect(parseSmartConversionQuery("48 inches to cm").status).toBe("success");
    expect(parseSmartConversionQuery("1/2 inches to cm").status).toBe("success");
  });

  it("legacy rounded API still works", () => {
    expect(convert(1 / 3, "kilometers", "meters", "length")).toBe(333.333333);
    expect(() => convert(2, "are", "watts", "area")).toThrow();
  });

  it("convertAllExact returns every catalog unit in catalog order", () => {
    const results = convertAllExact(1, "centimeters", "length");
    expect(results.map(({ unit }) => unit.value)).toEqual([
      "meters",
      "feet",
      "centimeters",
      "millimeters",
      "inches",
      "yards",
      "kilometers",
      "miles",
      "nautical_miles",
      "astronomical_units",
      "light_years",
      "parsecs",
    ]);
    expect(results.find(({ unit }) => unit.value === "centimeters")?.value).toBe(1);
    expect(results.find(({ unit }) => unit.value === "kilometers")?.value).toBeCloseTo(1e-5);
  });
});
