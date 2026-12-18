// The tour of the app, step by step.
import { paths } from "../lib/paths";
import { exampleSearch, ownMovementId, planId, saraId, type Scene } from "./example";
import type { ExampleState } from "./state";

export type Step = {
  title: string;
  text: string;
  path: string;
  state?: ExampleState;
  scene: Scene;
  // The one element of that screen left lit.
  target: string;
};

const plan = planId(saraId);

export const steps: Step[] = [
  {
    title: "سلام مربی! 👋",
    text: "اولین شاگردتون رو از اینجا اضافه کنین.",
    path: paths.home,
    scene: { roster: "empty" },
    target: '[aria-label="شاگرد جدید"]',
  },
  {
    title: "اسم و موبایلش کافیه 📝",
    text: "بقیه اختیاریه؛ بعد «ذخیره» رو بزنین.",
    path: paths.newAthlete("private"),
    scene: { roster: "empty" },
    target: '[data-hint="athlete-fields"]',
  },
  {
    title: "براش برنامه بچینین 📝",
    text: "از روز A شروع می‌شه.",
    path: paths.home,
    scene: { roster: "new" },
    target: `a[href="${paths.newPlan(saraId)}"]`,
  },
  {
    title: "حرکت اضافه کنین ✍️",
    text: "از کتابخونه بردارین، یا با «+ افزودن» بسازین.",
    path: paths.builder(plan),
    state: { exampleSearch },
    scene: { roster: "planned", plan: "draft" },
    target: '[data-guide="adder"]',
  },
  {
    title: "گفت «روز B»؟ 😉",
    text: "بزنین روی B.",
    path: paths.home,
    scene: { roster: "planned" },
    target: `a[href="${paths.dayView(plan, "B")}"]`,
  },
  {
    title: "برنامه رو برای شاگردتون بفرستین 🔗",
    text: "از این دکمه لینکش کپی می‌شه؛ تو واتساپ یا تلگرام براش بفرستین.",
    path: paths.dayView(plan, "B"),
    scene: { roster: "planned" },
    target: '[aria-label="اشتراک‌گذاری لینک"]',
  },
  {
    title: "اشتباه شد؟ 🙂",
    text: "حرکت خودتون رو به سمت چپ بکشین تا ویرایش و حذف بیاد. تو لیست شاگردها و برنامه‌ها هم همین‌طوره.",
    path: paths.movements,
    state: { exampleSwipedId: ownMovementId },
    scene: { roster: "planned" },
    target: "[data-open]",
  },
  {
    title: "پیشرفت شاگرد رو ببینین 💪",
    text: "حضور رو همین‌جا ثبت کنین، اندازه‌ها رو تو صفحه شاگرد.",
    path: paths.home,
    scene: { roster: "planned" },
    target: '[aria-label^="ثبت حضور امروز"]',
  },
  {
    title: "راهنما رو دوباره می‌خواین؟ 💡",
    text: "روی «سلام مربی» بزنین، بعد «راهنمای برنامه».",
    path: paths.home,
    scene: { roster: "planned" },
    target: '[data-guide="greeting"]',
  },
];
