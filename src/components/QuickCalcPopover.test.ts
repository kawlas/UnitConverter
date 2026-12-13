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
