import { useState } from "react";
import { toLatinDigits, toPersianDigits } from "../lib/digits";
import {
  formatJalali,
  isoToJalali,
  jalaliMonthLength,
  jalaliMonthNames,
  jalaliToISO,
  jalaliWeekdayIndex,
  jalaliWeekdayNames,
  todayISO,
  type JalaliDate,
} from "../lib/jalali";
import { BottomSheet } from "./BottomSheet";
import f from "./Field.module.css";
import { CalendarIcon } from "./icons";
import s from "./JalaliDateField.module.css";
import { useSheet } from "./useSheet";

type JalaliDateFieldProps = {
  label: string;
  // ISO date (YYYY-MM-DD); null only for an optional field, which then shows a placeholder.
  value: string | null;
  onChange: (iso: string) => void;
  error?: string;
  // The last ISO date that can be picked; later days are disabled.
  max?: string;
  // Marks the field optional and adds «پاک کردن» to the picker while it has a value.
  onClear?: () => void;
  // Where an empty field's picker opens, such as a likely birth year rather than today.
  openAt?: string;
};

export function JalaliDateField({
  label,
  value,
  onChange,
  error,
  max,
  onClear,
  openAt,
}: JalaliDateFieldProps) {
  const sheet = useSheet(`date:${label}`);

  return (
    <div className={f.fl}>
      <span className={f.label}>
        {label} {onClear && <i className={f.optional}>· اختیاری</i>}
      </span>
      <button type="button" className={error ? `${f.in} ${f.invalid}` : f.in} onClick={sheet.show}>
        {value === null ? (
          <span className={s.placeholder}>انتخاب کنید</span>
        ) : (
          <span>{formatJalali(value)}</span>
        )}
        <CalendarIcon />
      </button>
      {error && <span className={f.error}>{error}</span>}
      <BottomSheet open={sheet.open} onClose={sheet.close} title={label}>
        <Picker
          initial={isoToJalali(value ?? openAt ?? todayISO())}
          picked={value !== null}
          max={max}
          onPick={(iso) => {
            onChange(iso);
            sheet.close();
          }}
        />
        {onClear && value !== null && (
          <button
            type="button"
            className={s.clear}
            onClick={() => {
              onClear();
              sheet.close();
            }}
          >
            پاک کردن
          </button>
        )}
      </BottomSheet>
    </div>
  );
}

const yearsBack = 120;
const yearsAhead = 5;

// Year and month change in place; tapping a day picks the date and closes the sheet.
function Picker({
  initial,
  picked,
  max,
  onPick,
}: {
  initial: JalaliDate;
  // False when initial is only where an empty field opens, not a chosen day.
  picked: boolean;
  max?: string;
  onPick: (iso: string) => void;
}) {
  const [jy, setYear] = useState(initial.jy);
  const [jm, setMonth] = useState(initial.jm);
  const length = jalaliMonthLength(jy, jm);
  const isPicked = (jd: number) =>
    picked && jy === initial.jy && jm === initial.jm && jd === initial.jd;
  // What she's typing in the year, until it's a whole year in range; null shows jy.
  const [yearText, setYearText] = useState<string | null>(null);
  const lastYear = max ? isoToJalali(max).jy : Math.max(jy, initial.jy) + yearsAhead;
  const firstYear = lastYear - yearsBack;
  const firstWeekday = jalaliWeekdayIndex(jalaliToISO({ jy, jm, jd: 1 }));

  return (
    <>
      <div className={s.year}>
        <button
          type="button"
          className={s.step}
          aria-label="سال بعد"
          disabled={jy >= lastYear}
          onClick={() => {
            setYearText(null);
            setYear(jy + 1);
          }}
        >
          +
        </button>
        {/* Typed for a year far off, such as a birth year; the steppers are for a year or two. */}
        <input
          className={s.yearInput}
          aria-label="سال"
          inputMode="numeric"
          maxLength={4}
          value={yearText ?? toPersianDigits(jy)}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const text = e.target.value;
            setYearText(text);
            const year = Number(toLatinDigits(text));
            if (/^\d{4}$/.test(toLatinDigits(text)) && year >= firstYear && year <= lastYear) {
              setYear(year);
            }
          }}
          onBlur={() => setYearText(null)}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
        />
        <button
          type="button"
          className={s.step}
          aria-label="سال قبل"
          disabled={jy <= firstYear}
          onClick={() => {
            setYearText(null);
            setYear(jy - 1);
          }}
        >
          −
        </button>
      </div>
      <div className={s.months}>
        {jalaliMonthNames.map((name, i) => (
          <button
            key={name}
            type="button"
            className={jm === i + 1 ? s.on : undefined}
            onClick={() => setMonth(i + 1)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className={s.weekdays}>
        {jalaliWeekdayNames.map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>
      <div className={s.days}>
        {Array.from({ length }, (_, i) => i + 1).map((jd) => {
          const iso = jalaliToISO({ jy, jm, jd });
          return (
            <button
              key={jd}
              type="button"
              className={isPicked(jd) ? s.on : undefined}
              style={jd === 1 ? { gridColumnStart: firstWeekday + 1 } : undefined}
              // ISO dates compare as strings.
              disabled={max !== undefined && iso > max}
              onClick={() => onPick(iso)}
            >
              {toPersianDigits(jd)}
            </button>
          );
        })}
      </div>
    </>
  );
}
