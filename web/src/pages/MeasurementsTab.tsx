import { useState } from "react";
import { useSearchParams } from "react-router";
import type { Athlete, Measurement } from "../api/types";
import { BmiCard } from "../components/BmiCard";
import { ChipRow } from "../components/ChipRow";
import { EmptyState } from "../components/EmptyState";
import { ChevLIcon } from "../components/icons";
import { SwipeRow } from "../components/SwipeRow";
import { TrendChart } from "../components/TrendChart";
import { formatJalali } from "../lib/jalali";
import { bmi, bmiRanges, isAdultOn } from "../lib/bmi";
import { formatValue, metrics, series, type Metric } from "../lib/measurements";
import s from "./ProfilePage.module.css";

const metricParam = "metric";
const bmiChip = "bmi";

const bandFill = { ok: "var(--okBand)", warn: "var(--warnBand)", high: "var(--highBand)" };
const bmiBands = bmiRanges.map((r) => ({ from: r.from, to: r.to, fill: bandFill[r.tone] }));

type MeasurementsTabProps = {
  athlete: Athlete;
  // Oldest first, as the API returns them.
  measurements: Measurement[];
  onOpen: (m: Measurement) => void;
  onDelete: (m: Measurement) => void;
};

// One measurement at a time as a trend, then every check-in newest first.
export function MeasurementsTab({ athlete, measurements, onOpen, onDelete }: MeasurementsTabProps) {
  const [params, setParams] = useSearchParams();
  const [swipedId, setSwipedId] = useState<string | null>(null);
  const height = athlete.height;
  // BMI is a chip only when there's a height to work it out from.
  const showBmi = height !== null && params.get(metricParam) === bmiChip;
  const metric = metrics.find((m) => m.key === params.get(metricParam)) ?? metrics[0];

  if (measurements.length === 0) {
    return <EmptyState title="هنوز اندازه‌ای ثبت نشده" text="با + ثبت اندازه اولین را ثبت کنید." />;
  }

  return (
    <>
      <BmiCard athlete={athlete} measurements={measurements} />
      <ChipRow<Metric | typeof bmiChip>
        // BMI sits right after weight, the value it comes from.
        options={metrics.flatMap((m) => {
          const chip = { value: m.key, label: m.label };
          return m.key === "weight" && height !== null
            ? [chip, { value: bmiChip, label: "BMI" }]
            : [chip];
        })}
        value={showBmi ? bmiChip : metric.key}
        onChange={(key) =>
          setParams(
            (prev) => {
              const next = new URLSearchParams(prev);
              next.set(metricParam, key);
              return next;
            },
            { replace: true },
          )
        }
      />
      {showBmi ? (
        <BmiTrend athlete={athlete} heightCm={height} measurements={measurements} />
      ) : (
        <TrendChart data={series(measurements, metric.key)} unit={metric.unit} />
      )}
      <div className={s.lbl}>تاریخچه</div>
      <div className={s.hist}>
        {[...measurements].reverse().map((m) => (
          <SwipeRow
            key={m.id}
            className={s.hrow}
            open={swipedId === m.id}
            onOpenChange={(o) => setSwipedId(o ? m.id : null)}
            onEdit={() => {
              setSwipedId(null);
              onOpen(m);
            }}
            onDelete={() => {
              setSwipedId(null);
              onDelete(m);
            }}
          >
            <button type="button" className={s.hr} onClick={() => onOpen(m)}>
              <div className={s.nm}>
                <b>{formatJalali(m.date)}</b>
                <span>
                  {metrics
                    .filter(({ key }) => m[key] !== null)
                    .map(({ key, label }) => `${label} ${formatValue(m[key]!)}`)
                    .join(" · ")}
                </span>
              </div>
              <span className={s.go}>
                <ChevLIcon />
              </span>
            </button>
          </SwipeRow>
        ))}
      </div>
    </>
  );
}

// Bands follow her age at the latest check-in: an adult now gets them across the whole chart.
function BmiTrend({
  athlete,
  heightCm,
  measurements,
}: {
  athlete: Athlete;
  heightCm: number;
  measurements: Measurement[];
}) {
  const data = series(measurements, "weight").map((d) => ({
    date: d.date,
    value: bmi(d.value, heightCm),
  }));
  const latest = data.at(-1);
  const adult = latest !== undefined && isAdultOn(athlete.birth_date, latest.date);
  return <TrendChart data={data} unit="BMI" bands={adult ? bmiBands : undefined} />;
}
