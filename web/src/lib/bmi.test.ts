import { describe, expect, it } from "vitest";
import { ageOn, bmi, bmiRange, bmiReading, healthyWeights } from "./bmi";

describe("bmi", () => {
  it("is weight over height in metres squared", () => {
    expect(bmi(69.6, 168)).toBeCloseTo(24.66, 2);
  });
});

describe("bmiRange", () => {
  it.each([
    [18.4, "پایین‌تر از محدوده"],
    [18.5, "در محدوده"],
    [24.99, "در محدوده"],
    [25, "کمی بالاتر"],
    [30, "بالاتر از محدوده"],
    [45, "بالاتر از محدوده"],
  ])("puts %s in %s", (value, label) => {
    expect(bmiRange(value).label).toBe(label);
  });
});

describe("ageOn", () => {
  it("counts a birthday on the day itself", () => {
    expect(ageOn("2008-03-02", "2026-03-02")).toBe(18);
  });
  it("is a year less the day before the birthday", () => {
    expect(ageOn("2008-03-02", "2026-03-01")).toBe(17);
  });
});

describe("bmiReading", () => {
  it("has a range for an adult", () => {
    expect(bmiReading(70.4, 160, "1992-01-01", "2026-10-12").range?.label).toBe("کمی بالاتر");
  });
  it("has no range without a birth date", () => {
    expect(bmiReading(70.4, 160, null, "2026-10-12")).toMatchObject({
      range: null,
      reason: "noBirthDate",
    });
  });
  it("uses her age on the check-in's date, not today's", () => {
    // 17 on that check-in, though an adult by now.
    expect(bmiReading(52, 158, "2008-11-01", "2026-10-06")).toMatchObject({
      range: null,
      reason: "underAge",
    });
    expect(bmiReading(52, 158, "2008-11-01", "2026-11-01").range).not.toBeNull();
  });
});

describe("healthyWeights", () => {
  it("is the in-range span in kilos for a height", () => {
    const [low, high] = healthyWeights(168);
    expect(low).toBeCloseTo(52.2, 1);
    expect(high).toBeCloseTo(70.3, 1);
  });
});
