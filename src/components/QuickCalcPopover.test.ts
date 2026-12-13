import { describe, expect, it } from "vitest";
import { evaluateQuickCalc, formatQuickCalcResult } from "./QuickCalcPopover";

describe("evaluateQuickCalc", () => {
  it("evaluates simple arithmetic with precedence and parentheses", () => {
    expect(evaluateQuickCalc("12 * (3 + 4)")).toEqual({ value: 84 });
    expect(evaluateQuickCalc("2+3*4")).toEqual({ value: 14 });
    expect(evaluateQuickCalc("10/4")).toEqual({ value: 2.5 });
  });

  it("returns empty result for blank input", () => {
    expect(evaluateQuickCalc("")).toEqual({});
    expect(evaluateQuickCalc("   ")).toEqual({});
  });

  it("rejects division by zero and invalid input with an error, without throwing", () => {
    expect(evaluateQuickCalc("1/0").error).toBeTruthy();
    expect(evaluateQuickCalc("2 +").error).toBeTruthy();
    expect(evaluateQuickCalc("abc").error).toBeTruthy();
  });

  it("formats integers without unnecessary decimals", () => {
    expect(formatQuickCalcResult(84)).toBe("84");
    expect(formatQuickCalcResult(2.5)).toBe("2.5");
  });
});

describe("evaluateQuickCalc hardening (edge cases)", () => {
  // Invariant for every input: never throws, never returns a non-finite value,
  // and always yields exactly one of: value | error message | empty.
  const invalidInputs = [
    "1/0", "0/0", "2+", "*3", "/", "()", "(2+3", "2+3)", "((2+3)",
    "2**3", "2//3", "2(3)", "1e3", "1E3", "abc", "5%2",
  ];

  it.each(invalidInputs)("rejects %j with an error message instead of crashing", (input) => {
    const result = evaluateQuickCalc(input);
    expect(result.value).toBeUndefined();
    expect(result.error).toBeTruthy();
  });

  it("rejects overflow to Infinity (huge literal times 10)", () => {
    const result = evaluateQuickCalc(`${"9".repeat(309)}*10`);
    expect(result.value).toBeUndefined();
    expect(result.error).toBeTruthy();
  });

  it("handles unary minus and nested parentheses", () => {
    expect(evaluateQuickCalc("-5+3")).toEqual({ value: -2 });
    expect(evaluateQuickCalc("--5")).toEqual({ value: 5 });
    expect(evaluateQuickCalc("2*-3")).toEqual({ value: -6 });
    expect(evaluateQuickCalc("-(2+3)")).toEqual({ value: -5 });
    expect(evaluateQuickCalc("((2+3))")).toEqual({ value: 5 });
  });

  it("never returns NaN/Infinity for a corpus of malformed inputs", () => {
    const corpus = [...invalidInputs, "", "   ", ".", "..5", "5..5", "999999999999999999999*999999999999999999999", "+-*/()", "3 + (4 * )"];
    for (const input of corpus) {
      const result = evaluateQuickCalc(input);
      if (result.value !== undefined) expect(Number.isFinite(result.value)).toBe(true);
      if (!input.trim()) expect(result).toEqual({});
      else expect(result.value !== undefined || result.error).toBeTruthy();
    }
  });
});

describe("evaluateQuickCalc requested edge cases (no crash)", () => {
  it("handles division by zero as an error, not a crash", () => {
    expect(() => evaluateQuickCalc("1/0")).not.toThrow();
    expect(evaluateQuickCalc("1/0")).toEqual({ error: "Enter a valid expression, e.g. 12 * (3 + 4)." });
    expect(() => evaluateQuickCalc("0/0")).not.toThrow();
    expect(evaluateQuickCalc("0/0").error).toBeTruthy();
  });

  it("handles empty operands/input without crashing", () => {
    expect(evaluateQuickCalc("")).toEqual({});
    expect(evaluateQuickCalc("   ")).toEqual({});
    for (const input of ["+", "-", "*", "/", "2+", "*3"]) {
      expect(() => evaluateQuickCalc(input)).not.toThrow();
      expect(evaluateQuickCalc(input).error).toBeTruthy();
    }
  });

  it("handles 1e308 / Infinity inputs without crashing", () => {
    for (const input of ["1e308", "9e999", "Infinity", "-Infinity", "+Infinity", "NaN"]) {
      const result = evaluateQuickCalc(input);
      expect(Number.isFinite(result.value as number) || result.value === undefined).toBe(true);
      expect(result.error).toBeTruthy();
    }
    const huge = `${"9".repeat(400)}`;
    expect(() => evaluateQuickCalc(huge)).not.toThrow();
    expect(evaluateQuickCalc(huge).error).toBeTruthy();
  });

  it("handles negative numbers", () => {
    expect(evaluateQuickCalc("-5")).toEqual({ value: -5 });
    expect(evaluateQuickCalc("-5+3")).toEqual({ value: -2 });
    expect(evaluateQuickCalc("3*-2")).toEqual({ value: -6 });
    expect(evaluateQuickCalc("-0")).toEqual({ value: -0 });
  });

  it("handles parentheses and unbalanced parentheses", () => {
    expect(evaluateQuickCalc("(2+3)*4")).toEqual({ value: 20 });
    expect(evaluateQuickCalc("((2+3))")).toEqual({ value: 5 });
    expect(evaluateQuickCalc("-(2+3)")).toEqual({ value: -5 });
    expect(() => evaluateQuickCalc("(2+3")).not.toThrow();
    expect(evaluateQuickCalc("(2+3").error).toBeTruthy();
    expect(evaluateQuickCalc("2+3)").error).toBeTruthy();
  });

  it("handles unary operators", () => {
    expect(evaluateQuickCalc("-5")).toEqual({ value: -5 });
    expect(evaluateQuickCalc("--5")).toEqual({ value: 5 });
    expect(evaluateQuickCalc("+5")).toEqual({ value: 5 });
    expect(evaluateQuickCalc("1+-2")).toEqual({ value: -1 });
  });

  it("handles 1e3 notation input without crashing (rejected as invalid expression)", () => {
    expect(() => evaluateQuickCalc("1e3")).not.toThrow();
    expect(evaluateQuickCalc("1e3").error).toBeTruthy();
    expect(evaluateQuickCalc("2e-3").error).toBeTruthy();
    expect(evaluateQuickCalc("1E3").error).toBeTruthy();
  });
});
