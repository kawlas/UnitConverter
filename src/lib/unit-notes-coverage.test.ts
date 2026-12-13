import { describe, expect, it } from "vitest";
import { categories } from "@/lib/conversion-data";
import { getUnitNote } from "./unit-notes";

describe("unit notes", () => {
  it("explains every unit in the catalog", () => {
    const missing = categories.flatMap((category) =>
      category.units
        .filter((unit) => !getUnitNote(category.id, unit.value))
        .map((unit) => `${category.id}:${unit.value}`),
    );

    expect(missing).toEqual([]);
  });
});