// The made-up athletes, plans and movements the guide's screens show. Never sent to the API.
import { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "../api/keys";
import type {
  Athlete,
  AttendanceCount,
  Block,
  Coach,
  Day,
  Movement,
  PlanDetail,
  PlanSummary,
} from "../api/types";

const stamp = "2026-09-23T00:00:00Z";
const startDate = "2026-09-23";
const planTitle = "برنامه مهر";
const dayLetters = ["A", "B", "C", "D", "E"];

export const exampleSearch = "لانژ";
export const saraId = "sara";
export const planId = (athleteId: string) => `plan-${athleteId}`;

const coach: Coach = { id: "coach", first_name: "مربی", last_name: "", phone: "" };

const athlete = (id: string, first: string, last: string): Athlete => ({
  id,
  first_name: first,
  last_name: last,
  phone: "09123456789",
  experience_level: null,
  injuries: null,
  goal: null,
  height: null,
  birth_date: null,
  athlete_type: "private",
  created_at: stamp,
  updated_at: stamp,
});

const sara = athlete(saraId, "سارا", "کریمی");
const athletes = [sara, athlete("mahsa", "مهسا", "رضایی"), athlete("negar", "نگار", "احمدی")];

const movement = (id: string, name: string, category: string, own = false): Movement => ({
  id,
  coach_id: own ? coach.id : null,
  name,
  category,
  description: null,
  media_url: null,
  created_at: stamp,
  updated_at: stamp,
});

const lunge = movement("lunge", "لانژ دمبل", "قدرتی", true);
export const ownMovementId = lunge.id;
const movements = [movement("squat", "اسکوات", "قدرتی"), lunge, movement("plank", "پلانک", "شکم")];
const lunges = [lunge, movement("back-lunge", "لانژ عقب", "قدرتی")];

const line = (i: number, name: string, reps: number | null, seconds: number | null): Block => ({
  id: `block-${i}`,
  order_index: i,
  sets: 3,
  rest_seconds: null,
  notes: null,
  movements: [
    {
      id: `block-movement-${i}`,
      movement_id: `movement-${i}`,
      name,
      category: null,
      reps,
      duration_seconds: seconds,
      load_kg: null,
      order_in_block: 0,
    },
  ],
});

const lines = [
  line(0, "اسکوات", 12, null),
  line(1, "پلانک", null, 30),
  line(2, "لانژ دمبل", 12, null),
  line(3, "کیک بک دستگاه", 15, null),
  line(4, "شکم وی", 15, null),
];

const day = (label: string, i: number, blocks: Block[]): Day => ({
  id: `day-${label}`,
  label,
  order_index: i,
  blocks,
});

const detail = (days: Day[]): PlanDetail => ({
  id: planId(saraId),
  athlete_id: saraId,
  title: planTitle,
  note: null,
  start_date: startDate,
  created_at: stamp,
  updated_at: stamp,
  source_plan_id: null,
  source_plan_title: null,
  days,
});

const summary = (athleteId: string): PlanSummary => ({
  id: planId(athleteId),
  athlete_id: athleteId,
  title: planTitle,
  note: null,
  start_date: startDate,
  is_current: true,
  day_labels: dayLetters,
  block_count: lines.length * dayLetters.length,
  created_at: stamp,
  updated_at: stamp,
});

export type Scene = {
  // Home: none yet, one without a plan, or three with plans.
  roster: "empty" | "new" | "planned";
  // The open plan: being written (day A only), or a finished week.
  plan?: "draft" | "week";
};

// A cache that already holds every answer, and never goes stale, so the screens don't call the API.
export function exampleClient({ roster, plan = "week" }: Scene): QueryClient {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, gcTime: Infinity, retry: false } },
  });
  const listed = roster === "empty" ? [] : roster === "new" ? [sara] : athletes;
  const planned = roster === "planned" ? athletes : [];
  const visits: AttendanceCount[] = planned.slice(0, 1).map((a) => ({
    plan_id: planId(a.id),
    athlete_id: a.id,
    visits: 7,
    sessions: 12,
    last_date: null,
  }));
  const id = planId(saraId);

  client.setQueryData(queryKeys.coach(), coach);
  client.setQueryData(queryKeys.athletes("all"), {
    data: listed,
    meta: { total: listed.length, limit: listed.length, offset: 0 },
  });
  client.setQueryData(queryKeys.athletes("detail", saraId), sara);
  client.setQueryData(
    queryKeys.plans("current"),
    planned.map((a) => summary(a.id)),
  );
  client.setQueryData(queryKeys.attendance("current"), visits);
  client.setQueryData(
    queryKeys.plans("detail", id),
    detail(
      plan === "draft"
        ? [day("A", 0, lines.slice(0, 2))]
        : dayLetters.map((label, i) => day(label, i, lines)),
    ),
  );
  client.setQueryData(queryKeys.plans("movement-history", id), []);
  client.setQueryData(queryKeys.attendance("plan", id), {
    tracked: false,
    sessions: 0,
    dates: [],
  });
  client.setQueryData(queryKeys.movements("list", ""), movements);
  client.setQueryData(queryKeys.movements("list", exampleSearch), lunges);
  return client;
}
