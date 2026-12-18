// The hints that follow the coach's own work, as drawn in docs/design/boards/onboarding-guide.
export type Hint = {
  id: string;
  title: string;
  text: string;
  // Present only on the screen, and in the state, the hint is about.
  target: string;
  // Its appearing means the coach has done this; an information tip has none and closes with «باشه».
  doneWhen?: string;
  // Closes with «باشه» although doing it closes it too.
  tip?: boolean;
  // Waits for this one to be done first.
  after?: string;
};

const saved = '[data-hint="saved"]';
const supersetButton = '[data-hint="superset"]';
const shareButton = '[aria-label="اشتراک‌گذاری لینک"]';

const athleteForm = '[data-hint="athlete-form"]';
const newPlanButton = '[data-hint="new-plan"]';

export const hints: Hint[] = [
  {
    id: "athlete",
    title: "اولین شاگردتون 👋",
    text: "از دکمه + اضافه‌اش کنین.",
    target: '[aria-label="شاگرد جدید"]',
    doneWhen: athleteForm,
  },
  {
    id: "new-plan",
    title: "نوبت برنامه‌ست 📋",
    text: "از این دکمه براش برنامه بچینین.",
    target: newPlanButton,
    // Only the new plan form has the attendance switch.
    doneWhen: '[data-hint="attendance"]',
  },
  {
    id: "movement",
    title: "اولین حرکت ✍️",
    text: "اسمش رو بنویسین؛ از لیست بردارین یا «+ افزودن» بزنین.",
    target: '[data-hint="first-movement"]',
    doneWhen: saved,
  },
  {
    id: "superset",
    title: "دو حرکت پشت هم؟ 🔁",
    text: "برای سوپرست، «+ سوپرست» رو بزنین و حرکت دوم رو انتخاب کنین.",
    target: supersetButton,
    // Tapped, or saved without it: either way they're past this.
    doneWhen: `${supersetButton}[aria-pressed="true"], ${saved}`,
    tip: true,
  },
  {
    id: "save",
    title: "ذخیره یادتون نره 💾",
    text: "تعداد و ست‌ها که درست شد، بزنین.",
    target: '[data-hint="save"]',
    doneWhen: saved,
  },
  {
    id: "swipe",
    title: "اشتباه شد؟ 🙂",
    text: "ردیف برنامه رو به سمت چپ بکشین تا ویرایش و حذف بیاد. توی لیست شاگردها و حرکت‌ها هم همین‌طوره.",
    target: '[data-hint="plan-row"]',
    // A row swiped open: they've got it.
    doneWhen: "[data-open]",
    tip: true,
    after: "save",
  },
  {
    id: "open-day",
    title: "برنامه آماده‌ست! 🎉",
    text: "روی A بزنین و ببینینش.",
    target: '[data-hint="planned-row"] a[href$="?day=A"]',
    doneWhen: shareButton,
    after: "save",
  },
  {
    id: "share",
    title: "برنامه رو برای شاگردتون بفرستین 🔗",
    text: "از این دکمه لینکش کپی می‌شه؛ تو واتساپ یا تلگرام براش بفرستین.",
    target: shareButton,
    after: "save",
  },
  {
    id: "session",
    title: "امروز تمرین داشت؟ ✅",
    text: "اینجا بزنین تا این جلسه ثبت بشه.",
    target: '[data-hint="session"]',
    after: "open-day",
  },
];

// The one hint left after «فعلاً نه»: where the tour is.
export const whereHint: Hint = {
  id: "where",
  title: "راهنما رو دوباره می‌خواین؟ 💡",
  text: "روی «سلام مربی» بزنین، بعد «راهنمای برنامه».",
  target: '[data-guide="greeting"]',
};

// A coach who already has an athlete, or a plan, has done these.
export const athleteAdded = ["athlete"];
export const planWritten = [
  ...athleteAdded,
  "new-plan",
  "movement",
  "superset",
  "save",
  "open-day",
];
