// Helpers shared by the two BMI boards: the WHO adult ranges, the card, the bar and the chart with bands.

const num = (v) => fa(v).replace(".", "٫");
const one = (v) => num(Number(v).toFixed(1));

ICON.auto = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3"/><path d="M18 3v4h-4M6 21v-4h4"/></svg>';
ICON.leaf = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>';

// WHO adult cut-offs. Labels say where she is against the range, never what her body is.
const RANGES = [
  { key: "under", label: "پایین‌تر از محدوده", from: 15, to: 18.5, tone: "warn", bar: "var(--warnBar)", text: "زیر ۱۸٫۵" },
  { key: "ok", label: "در محدوده", from: 18.5, to: 25, tone: "ok", bar: "var(--okBar)", text: "۱۸٫۵ تا ۲۴٫۹" },
  { key: "over", label: "کمی بالاتر", from: 25, to: 30, tone: "warn", bar: "var(--warnBar)", text: "۲۵ تا ۲۹٫۹" },
  { key: "high", label: "بالاتر از محدوده", from: 30, to: 35, tone: "high", bar: "var(--highBar)", text: "۳۰ و بالاتر" },
];
const LO = 15, HI = 35;

const bmiOf = (kg, cm) => kg / (cm / 100) ** 2;
const rangeOf = (bmi) => RANGES.find((r) => bmi < r.to) ?? RANGES.at(-1);
// The healthy weight span for a height, in kilos: what the range means for this athlete.
const kgSpan = (cm) => [18.5 * (cm / 100) ** 2, 24.9 * (cm / 100) ** 2];

const at = (v) => `${(Math.min(Math.max((v - LO) / (HI - LO), 0.02), 0.98) * 100).toFixed(1)}%`;

// gray: under 18, the bar has no colors and no marker.
function bar(bmi, gray) {
  const segs = RANGES.map((r) => `<div style="flex:${r.to - r.from};background:${gray ? "var(--offBar)" : r.bar}"></div>`).join("");
  const ticks = gray ? "" : [18.5, 25, 30].map((t) => `<span class="tick" style="left:${at(t)}">${num(t)}</span>`).join("");
  const mark = gray ? "" : `<div class="mark" style="left:${at(bmi)}"></div>`;
  return `<div class="bar"><div class="segs">${segs}</div>${mark}${ticks}</div>`;
}

function card({ kg, cm, date, gray, noAge }) {
  const bmi = bmiOf(kg, cm);
  const r = rangeOf(bmi);
  const [a, b] = kgSpan(cm);
  const status = gray || noAge ? "" : `<span class="st ${r.tone}">${r.label}</span>`;
  const info = noAge ? "" : `<span class="ib">i</span>`;
  let below;
  if (noAge) {
    below = `<div class="foot">از وزن <b>${one(kg)}</b> و قد <b>${fa(cm)}</b> · ${date}</div>
      <div class="ask">برای دیدن وضعیت، تاریخ تولد را وارد کنید<span class="go2">افزودن ←</span></div>`;
  } else if (gray) {
    below = bar(bmi, true) + `<div class="note">${ICON.leaf}زیر ۱۸ سال؛ محدوده‌های بزرگسال برای این سن معتبر نیست</div>`;
  } else {
    below = bar(bmi) + `<div class="foot">از وزن <b>${one(kg)}</b> و قد <b>${fa(cm)}</b> · ${date}<br>محدوده برای این قد: <b>${one(a)} تا ${one(b)}</b> کیلو</div>`;
  }
  return `<div class="top"><span class="k">BMI</span>${info}<span class="v">${one(bmi)}</span>${status}</div>${below}`;
}

// Oldest check-in on the right, as on concept 8.2. bands: tint the WHO ranges behind the line.
function lineChart(values, labels, { bands, pad = 0.6 } = {}) {
  const W = 334, H = 118, padX = 22, top = 10, bottom = 24;
  const lo = Math.min(...values) - pad, hi = Math.max(...values) + pad;
  const y = (v) => top + (hi - v) / (hi - lo) * (H - top - bottom);
  const base = H - bottom;
  const pts = values.map((v, i) => [W - padX - i * (W - 2 * padX) / (values.length - 1), y(v)]);
  const line = pts.map(([x, yy], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${yy.toFixed(1)}`).join(" ");
  const tint = { warn: "#FFF6D6", ok: "#E8F6EE", high: "#FCEBE4" };
  const bandSvg = !bands ? "" : RANGES.map((r) => {
    const y1 = Math.max(y(Math.min(r.to, hi)), top), y2 = Math.min(y(Math.max(r.from, lo)), base);
    if (y2 <= y1) return "";
    return `<rect x="0" y="${y1}" width="${W}" height="${y2 - y1}" fill="${tint[r.tone]}"/>`;
  }).join("") + [18.5, 25, 30].filter((t) => t > lo && t < hi).map((t) =>
    `<line x1="0" x2="${W}" y1="${y(t)}" y2="${y(t)}" stroke="#D9CBB8" stroke-dasharray="3 3"/><text class="band" x="4" y="${y(t) - 3}">${num(t)}</text>`).join("");
  const grid = bands ? "" : [0, 1, 2].map((k) => `<line x1="0" x2="${W}" y1="${top + k * (base - top) / 2}" y2="${top + k * (base - top) / 2}" stroke="#F7E8EC"/>`).join("");
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
    <defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF0057" stop-opacity="${bands ? 0.1 : 0.22}"/><stop offset="1" stop-color="#FF0057" stop-opacity="0"/></linearGradient></defs>
    ${bandSvg}${grid}
    <path d="${line} L${pts.at(-1)[0]} ${base} L${pts[0][0]} ${base} Z" fill="url(#area)"/>
    <path d="${line}" fill="none" stroke="#FF0057" stroke-width="2.5" stroke-linejoin="round"/>
    ${pts.map(([x, yy], i) => `<circle cx="${x}" cy="${yy}" r="${i === pts.length - 1 ? 5.5 : 3.5}" fill="${i === pts.length - 1 ? "#FF0057" : "#fff"}" stroke="#FF0057" stroke-width="2"/>`).join("")}
    ${pts.map(([x], i) => `<text x="${x}" y="${H - 7}" text-anchor="middle">${labels[i]}</text>`).join("")}
  </svg>`;
}

const METRICS = [["weight", "وزن", "کیلو"], ["chest", "سینه", "سانت"], ["waist", "کمر", "سانت"], ["abdomen", "شکم", "سانت"], ["arm", "بازو", "سانت"], ["thigh", "ران", "سانت"], ["hip", "باسن", "سانت"], ["calf", "ساق", "سانت"]];

// The metric chips; BMI sits second, after weight, and only when there's a height.
const chipRow = (on, withBmi = true) => {
  const keys = METRICS.map(([k, l]) => [k, l]);
  if (withBmi) keys.splice(1, 0, ["bmi", "BMI"]);
  return keys.map(([k, l]) => `<div class="${k === on ? "on" : ""}">${l}</div>`).join("");
};

const head = (name, phone, chips) => `<div class="hdr">
    <div class="rb">${ICON.back}</div>
    <div class="t"><b>${name}</b><span class="s ph">${ICON.phone}${phone}</span></div>
    <div class="rb pink">${ICON.edit}</div>
  </div>
  <div class="info"><div class="chips">${chips}</div></div>`;

const history = (rows) => rows.slice().reverse().map((c) => `<div class="hr"><div class="nm"><b>${c.date}</b>`
  + `<span>${METRICS.filter(([k]) => c[k] != null).map(([k, l]) => `${l} ${num(c[k])}`).join(" · ")}</span></div><span class="go">${ICON.chevL}</span></div>`).join("");
