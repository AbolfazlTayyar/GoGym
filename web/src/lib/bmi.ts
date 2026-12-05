// BMI is derived on the client from a check-in's weight and the athlete's height, never stored (docs/adr/0043).

export type BmiTone = "warn" | "ok" | "high";

// WHO adult cut-offs. Labels say where she is against the range, never what her body is.
export const bmiRanges: { label: string; from: number; to: number; tone: BmiTone }[] = [
  { label: "پایین‌تر از محدوده", from: 0, to: 18.5, tone: "warn" },
  { label: "در محدوده", from: 18.5, to: 25, tone: "ok" },
  { label: "کمی بالاتر", from: 25, to: 30, tone: "warn" },
  { label: "بالاتر از محدوده", from: 30, to: Infinity, tone: "high" },
];
export type BmiRange = (typeof bmiRanges)[number];

// The adult ranges hold from 18. Younger athletes need the WHO age-and-sex tables, which also need a
// gender on the athlete; every athlete is female for now, so neither is built yet.
export const adultAge = 18;

export function bmi(weightKg: number, heightCm: number): number {
  return weightKg / (heightCm / 100) ** 2;
}

export function bmiRange(value: number): BmiRange {
  return bmiRanges.find((r) => value < r.to) ?? bmiRanges[bmiRanges.length - 1];
}

// Whole years on a given day; both are ISO dates, so month-day pairs compare as strings.
export function ageOn(birthDate: string, on: string): number {
  const years = Number(on.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return on.slice(5) < birthDate.slice(5) ? years - 1 : years;
}

// Whether the adult ranges apply on a day; without a birth date we can't tell.
export function isAdultOn(birthDate: string | null, on: string): boolean {
  return birthDate !== null && ageOn(birthDate, on) >= adultAge;
}

// Why a reading has no range: without a birth date we can't tell she's an adult.
export type BmiReading =
  | { value: number; range: BmiRange }
  | { value: number; range: null; reason: "noBirthDate" | "underAge" };

// The reading on a check-in's date, so an old check-in keeps the age she had then.
export function bmiReading(
  weightKg: number,
  heightCm: number,
  birthDate: string | null,
  on: string,
): BmiReading {
  const value = bmi(weightKg, heightCm);
  if (birthDate === null) return { value, range: null, reason: "noBirthDate" };
  if (!isAdultOn(birthDate, on)) return { value, range: null, reason: "underAge" };
  return { value, range: bmiRange(value) };
}

// The weights that are in range for a height, in kilos.
export function healthyWeights(heightCm: number): [number, number] {
  const m2 = (heightCm / 100) ** 2;
  return [18.5 * m2, 24.9 * m2];
}
