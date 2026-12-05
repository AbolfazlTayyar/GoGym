# 0043 — BMI is derived on the client, with adult ranges and range-relative words

- Status: accepted
- Date: 2026-12-05
- Deciders: Abolfazl Tayyar

## Context and Problem Statement

The coach wants each athlete's BMI next to her measurements, and to see whether it's in the
healthy range. BMI is weight over height squared: the weight is on every check-in and the height
on the athlete. The WHO ranges only hold for adults, so the category also needs her age. Some
range names (چاق, لاغر) can hurt an athlete who sees the coach's screen.

## Decision Drivers

- The coach never types BMI, so it can't disagree with the weight and height it comes from.
- A range is only shown where it's valid.
- The words describe where she is against the range, never what her body is.
- One coach, 20–30 athletes: no machinery the load doesn't need.

## Considered Options

1. Work BMI out in the browser (`web/src/lib/bmi.ts`); store a nullable `athlete.birth_date`
2. Store BMI on each check-in, or return it from the API
3. Ask the coach for an age and store a birth year
4. Add the WHO 2007 BMI-for-age tables for athletes under 18

## Decision Outcome

Chosen option: **1**. BMI is never stored. The category uses the WHO adult cut-offs (18.5, 25, 30),
only when the athlete has a birth date and is 18 or older on the check-in's date. Otherwise the
number shows without a range. The labels are پایین‌تر از محدوده, در محدوده, کمی بالاتر and
بالاتر از محدوده, in soft colors with no alarm red. A note says BMI can't tell muscle from fat.

Option 2 stores a value that goes stale whenever a height is corrected. Option 3 is off by up to
a year, which matters at 18, and the coach preferred a date she enters once. Option 4 needs a
large data table and a gender on the athlete. Every athlete is female for now, so there's no
gender column yet. Option 4 can be added later without a schema change other than that column.

### Consequences

- Good: no BMI column or API field to keep in step with weight and height.
- Good: an old check-in keeps the range for the age she was then.
- Bad: athletes under 18 get the number without a range.
- Bad: the shared plan page or any other client must repeat the calculation if it ever shows BMI.
