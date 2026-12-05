import { Link } from "react-router";
import type { Athlete, Measurement } from "../api/types";
import { bmiRange, bmiRanges, bmiReading, healthyWeights, type BmiRange } from "../lib/bmi";
import { formatJalaliShort } from "../lib/jalali";
import { formatValue } from "../lib/measurements";
import { paths } from "../lib/paths";
import { BottomSheet } from "./BottomSheet";
import s from "./BmiCard.module.css";
import { useSheet } from "./useSheet";

// The bar's scale; values outside it sit at its ends.
const scaleLow = 15;
const scaleHigh = 35;
const barTicks = [18.5, 25, 30];

const toneClass = { ok: s.ok, warn: s.warn, high: s.high };
const toneBar = { ok: "var(--okBar)", warn: "var(--warnBar)", high: "var(--highBar)" };

const share = (v: number) =>
  `${(Math.min(Math.max((v - scaleLow) / (scaleHigh - scaleLow), 0.02), 0.98) * 100).toFixed(1)}%`;

export function BmiPill({ range }: { range: BmiRange }) {
  return <span className={`${s.st} ${toneClass[range.tone]}`}>{range.label}</span>;
}

// Low to high from left to right, like any number line, even in the RTL page.
function BmiBar({ value }: { value: number | null }) {
  return (
    <div className={s.bar} aria-hidden>
      <div className={s.segs}>
        {bmiRanges.map((r) => (
          <div
            key={r.label}
            style={{
              flex: Math.min(r.to, scaleHigh) - Math.max(r.from, scaleLow),
              background: value === null ? "var(--line)" : toneBar[r.tone],
            }}
          />
        ))}
      </div>
      {value !== null && (
        <>
          <div className={s.mark} style={{ insetInlineStart: share(value) }} />
          {barTicks.map((t) => (
            <span key={t} className={s.tick} style={{ insetInlineStart: share(t) }}>
              {formatValue(t)}
            </span>
          ))}
        </>
      )}
    </div>
  );
}

type BmiCardProps = {
  athlete: Athlete;
  // Oldest first.
  measurements: Measurement[];
};

// The latest check-in's BMI on top of the measurements tab; it says what's missing instead when it can't.
export function BmiCard({ athlete, measurements }: BmiCardProps) {
  const info = useSheet("bmi-info");
  const latest = measurements.findLast((m) => m.weight !== null);
  if (!latest) return null;

  const edit = paths.editAthlete(athlete.id);
  if (athlete.height === null) {
    return (
      <div className={`${s.card} ${s.empty}`}>
        <div className={s.top}>
          <span className={s.k}>BMI</span>
          <span className={`${s.v} ${s.none}`}>—</span>
          <Link to={edit} className={s.add}>
            افزودن قد
          </Link>
        </div>
        <p className={s.msg}>برای محاسبه BMI قد را وارد کنید</p>
        <p className={s.sub}>با قد، BMI از وزن هر اندازه خودکار حساب می‌شود.</p>
      </div>
    );
  }

  const reading = bmiReading(latest.weight!, athlete.height, athlete.birth_date, latest.date);
  const [low, high] = healthyWeights(athlete.height);
  const source = (
    <p className={s.foot}>
      از وزن <b>{formatValue(latest.weight!)}</b> و قد <b>{formatValue(athlete.height)}</b> ·{" "}
      {formatJalaliShort(latest.date)}
    </p>
  );

  return (
    <div className={s.card}>
      <div className={s.top}>
        <span className={s.k}>BMI</span>
        {reading.range !== null || reading.reason === "underAge" ? (
          <button type="button" className={s.ib} aria-label="BMI چیست؟" onClick={info.show}>
            i
          </button>
        ) : null}
        <span className={s.v}>{formatValue(reading.value)}</span>
        {reading.range && <BmiPill range={reading.range} />}
      </div>
      {reading.range ? (
        <>
          <BmiBar value={reading.value} />
          {source}
          <p className={s.foot}>
            محدوده برای این قد:{" "}
            <b>
              {formatValue(low)} تا {formatValue(high)}
            </b>{" "}
            کیلو
          </p>
        </>
      ) : reading.reason === "underAge" ? (
        <>
          <BmiBar value={null} />
          <p className={s.foot}>زیر ۱۸ سال؛ محدوده‌های بزرگسال برای این سن معتبر نیست</p>
        </>
      ) : (
        <>
          {source}
          <Link to={edit} className={s.ask}>
            برای دیدن وضعیت، تاریخ تولد را وارد کنید
            <span>افزودن ←</span>
          </Link>
        </>
      )}
      <BottomSheet open={info.open} onClose={info.close} title="BMI چیست؟">
        <p className={s.para}>
          شاخص توده بدن: وزن (کیلو) تقسیم بر مجذور قد (متر). از وزن هر اندازه و قد شاگرد خودکار حساب
          می‌شود.
        </p>
        <div className={s.ranges}>
          {bmiRanges.map((r) => {
            const mine = reading.range !== null && bmiRange(reading.value) === r;
            return (
              <div key={r.label} className={mine ? `${s.rg} ${s.me}` : s.rg}>
                <i style={{ background: toneBar[r.tone] }} />
                {r.label}
                {mine && <em>{athlete.first_name}</em>}
                <span>
                  {r.from === 0
                    ? `زیر ${formatValue(r.to)}`
                    : r.to === Infinity
                      ? `${formatValue(r.from)} و بالاتر`
                      : `${formatValue(r.from)} تا ${formatValue(r.to - 0.1)}`}
                </span>
              </div>
            );
          })}
        </div>
        <p className={s.caveat}>
          BMI عضله و چربی را از هم جدا نمی‌کند؛ برای ورزشکاران عضلانی ممکن است بالاتر نشان دهد. کنار
          اندازه کمر و شکم ببینید.
        </p>
      </BottomSheet>
    </div>
  );
}
