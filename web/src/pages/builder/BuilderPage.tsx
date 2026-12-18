import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useReducer, useRef, useState } from "react";
import { useBlocker, useParams, useSearchParams } from "react-router";
import { getAthlete } from "../../api/athletes";
import { ApiError } from "../../api/client";
import { queryKeys } from "../../api/keys";
import { addDay, deleteDay, getMovementHistory, getPlan, saveDay } from "../../api/plans";
import type { Athlete, Day, PlanDetail } from "../../api/types";
import { BigButton } from "../../components/BigButton";
import { BlockLine, DayHeading } from "../../components/BlockLine";
import { ConfirmSheet } from "../../components/ConfirmSheet";
import { DayPills } from "../../components/DayPills";
import pills from "../../components/DayPills.module.css";
import { EmptyState } from "../../components/EmptyState";
import { Header, HeaderTitle, PillButton, RoundButton } from "../../components/Header";
import { BackIcon, PlusIcon, TrashIcon } from "../../components/icons";
import { Screen } from "../../components/Screen";
import { useSheet } from "../../components/useSheet";
import { useExampleState } from "../../guide/state";
import { lineParam, paths } from "../../lib/paths";
import { useGoBack } from "../../lib/useGoBack";
import { useVisualViewportStyle } from "../../lib/useVisualViewport";
import { Adder } from "./Adder";
import { movementHints } from "./hints";
import s from "./Builder.module.css";
import { draftReducer, fromDay, newKey, toBody } from "./draft";
import { OpenLine } from "./OpenLine";

const dayParam = "day";
const dayLetters = "ABCDEFG";
const savedNoticeMs = 2000;
// The open line's own top margin, so a line scrolled to the top isn't flush with the sheet's rounded edge.
const openLineGap = 8;

// The next day "+" adds: the first slot whose letter and order_index are both free.
function nextDay(days: Day[]): { label: string; orderIndex: number } | null {
  for (let i = 0; i < dayLetters.length; i++) {
    if (!days.some((d) => d.order_index === i || d.label === dayLetters[i])) {
      return { label: dayLetters[i], orderIndex: i };
    }
  }
  return null;
}

// The API keys a save's errors by position, "[2].movements[1].movement_id"; this groups them by line.
function lineErrors(err: unknown): Map<number, string> {
  const byLine = new Map<number, string>();
  if (!(err instanceof ApiError)) return byLine;
  for (const [key, message] of Object.entries(err.fields)) {
    const match = /^\[(\d+)\]/.exec(key);
    if (!match) continue;
    const i = Number(match[1]);
    byLine.set(i, byLine.has(i) ? `${byLine.get(i)} ${message}` : message);
  }
  return byLine;
}

export function BuilderPage() {
  const { planId = "" } = useParams();
  const [params] = useSearchParams();
  const plan = useQuery({
    queryKey: queryKeys.plans("detail", planId),
    queryFn: () => getPlan(planId),
  });
  const athleteId = plan.data?.athlete_id ?? "";
  const athlete = useQuery({
    queryKey: queryKeys.athletes("detail", athleteId),
    queryFn: () => getAthlete(athleteId),
    enabled: athleteId !== "",
  });

  const failed = plan.error ?? athlete.error;
  if (failed) {
    return (
      <Screen>
        <EmptyState
          title={failed.message}
          action={<BigButton to={paths.home}>بازگشت به شاگردها</BigButton>}
        />
      </Screen>
    );
  }
  if (!plan.data || !athlete.data) return <Screen>{null}</Screen>;

  const day = plan.data.days.find((d) => d.label === params.get(dayParam)) ?? plan.data.days[0];
  // Keyed by day: switching days starts a fresh draft from that day's saved lines.
  return (
    <BuilderScreen key={day?.id ?? "no-day"} plan={plan.data} athlete={athlete.data} day={day} />
  );
}

type BuilderScreenProps = { plan: PlanDetail; athlete: Athlete; day: Day | undefined };

function BuilderScreen({ plan, athlete, day }: BuilderScreenProps) {
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const goBack = useGoBack(paths.dayView(plan.id, day?.label));
  const viewport = useVisualViewportStyle();
  const example = useExampleState();
  const deleteDaySheet = useSheet("delete-day");

  const [baseline, setBaseline] = useState(day);
  const [draft, dispatch] = useReducer(draftReducer, day, (d) => (d ? fromDay(d) : []));
  // A line tapped in the day view arrives open; an id that isn't on this day is ignored.
  const [openKey, setOpenKey] = useState(() => {
    const line = params.get(lineParam);
    return draft.some((b) => b.key === line) ? line : null;
  });
  const [joinKey, setJoinKey] = useState<string | null>(null);
  const [pending, setPending] = useState<{ label: string } | "add" | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  // Changing it brings the open line to the top of the sheet.
  const [revealKey, setRevealKey] = useState(openKey);
  const sheetRef = useRef<HTMLDivElement>(null);
  const openLineRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const dirty =
    baseline !== undefined &&
    JSON.stringify(toBody(draft)) !== JSON.stringify(toBody(fromDay(baseline)));

  // One request for the whole builder, not one per chip; a failure only leaves the chips without hints.
  const history = useQuery({
    queryKey: queryKeys.plans("movement-history", plan.id),
    queryFn: () => getMovementHistory(plan.id),
  });
  const hints = movementHints(
    history.data ?? [],
    plan.days.filter((d) => d.id !== day?.id),
    draft,
  );

  const detailKey = queryKeys.plans("detail", plan.id);
  const setDays = (days: (prev: Day[]) => Day[]) =>
    queryClient.setQueryData<PlanDetail>(detailKey, (p) => p && { ...p, days: days(p.days) });
  // Summaries (sizes, letters) on home and the profile follow the plan's days.
  const refreshSummaries = () =>
    queryClient.invalidateQueries({
      predicate: (q) => q.queryKey[0] === "plans" && q.queryKey[1] !== "detail",
    });

  const save = useMutation({
    mutationFn: () => saveDay(day!.id, toBody(draft)),
    onSuccess: (saved) => {
      setBaseline(saved);
      dispatch({ type: "load", day: saved });
      setOpenKey(null);
      setJoinKey(null);
      setDays((days) => days.map((d) => (d.id === saved.id ? saved : d)));
      refreshSummaries();
      setSavedNotice(true);
    },
  });
  const errors = lineErrors(save.error);
  const saveFailed = save.isError && errors.size === 0;

  useEffect(() => {
    if (!savedNotice) return;
    const timer = setTimeout(() => setSavedNotice(false), savedNoticeMs);
    return () => clearTimeout(timer);
  }, [savedNotice]);

  const add = useMutation({
    mutationFn: (next: { label: string; orderIndex: number }) =>
      addDay(plan.id, next.label, next.orderIndex),
    onSuccess: (created) => {
      setDays((days) => [...days, created].sort((a, b) => a.order_index - b.order_index));
      refreshSummaries();
      setParams({ [dayParam]: created.label }, { replace: true });
    },
  });

  const removeDay = useMutation({
    mutationFn: () => deleteDay(day!.id),
    onSuccess: () => {
      const rest = plan.days.filter((d) => d.id !== day!.id);
      setDays(() => rest);
      refreshSummaries();
      // Replacing the sheet's entry: back mustn't return to a day that is gone.
      setParams(rest[0] ? { [dayParam]: rest[0].label } : {}, { replace: true });
    },
  });

  // Back, the bottom bar or any link out of the builder asks first while the draft has changes.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && currentLocation.pathname !== nextLocation.pathname,
  );
  // Closing the tab or reloading too; the browser shows its own question.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // A picked movement's line, or the one the day view opened, comes to the top of the sheet, so its reps can be
  // set right away. Top, not bottom: the keyboard is still closing, and the sheet growing afterward leaves a
  // top-aligned line in place.
  useEffect(() => {
    const sheet = sheetRef.current;
    const line = openLineRef.current;
    if (!revealKey || !sheet || !line) return;
    const offset = line.getBoundingClientRect().top - sheet.getBoundingClientRect().top;
    sheet.scrollTo({ top: sheet.scrollTop + offset - openLineGap, behavior: "smooth" });
  }, [revealKey]);

  // A field typed in the sheet (a weight) keeps its row at the sheet's top while the keyboard shrinks the
  // sheet under it, frame by frame; otherwise the sheet keeps its scroll and the row ends up below its edge.
  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    let row: Element | null = null;
    const pin = () => {
      if (!row) return;
      const offset = row.getBoundingClientRect().top - sheet.getBoundingClientRect().top;
      sheet.scrollTop += offset - openLineGap;
    };
    const onFocusIn = (e: FocusEvent) => {
      row = e.target instanceof HTMLInputElement ? e.target.closest(`.${s.nums}`) : null;
      pin();
    };
    const onFocusOut = () => {
      row = null;
    };
    const resized = new ResizeObserver(pin);
    resized.observe(sheet);
    sheet.addEventListener("focusin", onFocusIn);
    sheet.addEventListener("focusout", onFocusOut);
    return () => {
      resized.disconnect();
      sheet.removeEventListener("focusin", onFocusIn);
      sheet.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  const switchDay = (label: string) => {
    if (label === day?.label) return;
    if (dirty) setPending({ label });
    else setParams({ [dayParam]: label }, { replace: true });
  };
  const next = nextDay(plan.days);
  const addNextDay = () => {
    if (!next) return;
    if (dirty) setPending("add");
    else add.mutate(next);
  };
  const discardAndGo = () => {
    const target = pending;
    setPending(null);
    if (target === "add") {
      if (next) add.mutate(next);
    } else if (target) {
      setParams({ [dayParam]: target.label }, { replace: true });
    }
  };

  const onPick = (movement: { id: string; name: string }) => {
    const movementKey = newKey();
    setRevealKey(movementKey);
    if (joinKey) {
      dispatch({ type: "join", blockKey: joinKey, movementKey, movement });
      setOpenKey(joinKey);
      setJoinKey(null);
      return;
    }
    const blockKey = newKey();
    dispatch({ type: "add", blockKey, movementKey, movement });
    setOpenKey(blockKey);
  };

  const subtitle = `${athlete.first_name} ${athlete.last_name}${
    plan.source_plan_title ? ` · کپی از ${plan.source_plan_title}` : ""
  }`;

  return (
    <Screen style={viewport}>
      <Header>
        <RoundButton label="بازگشت" onClick={() => goBack()}>
          <BackIcon />
        </RoundButton>
        <HeaderTitle title={plan.title} subtitle={subtitle} />
      </Header>
      <DayPills
        labels={plan.days.map((d) => d.label)}
        current={day?.label ?? null}
        onSelect={switchDay}
        trailing={
          next && (
            <button
              type="button"
              className={pills.add}
              aria-label={`افزودن روز ${next.label}`}
              onClick={addNextDay}
              disabled={add.isPending}
            >
              <PlusIcon />
            </button>
          )
        }
      />
      <div ref={sheetRef} className={s.sheet}>
        {!day ? (
          <p className={s.note}>این برنامه هنوز روزی ندارد؛ با + یک روز بسازید.</p>
        ) : (
          <>
            <div className={s.dhRow}>
              <DayHeading label={day.label} lines={draft.length} />
              <button
                type="button"
                className={s.dayDel}
                aria-label={`حذف روز ${day.label}`}
                onClick={deleteDaySheet.show}
              >
                <TrashIcon />
              </button>
            </div>
            {saveFailed && (
              <p className={s.banner} role="alert">
                ذخیره نشد: {save.error.message} تغییرات شما هنوز اینجاست.
              </p>
            )}
            {draft.length === 0 && (
              <p className={s.note}>حرکت را پایین جستجو کنید تا به این روز اضافه شود.</p>
            )}
            {draft.map((block, i) =>
              block.key === openKey ? (
                <OpenLine
                  ref={openLineRef}
                  key={block.key}
                  index={i}
                  block={block}
                  isFirst={i === 0}
                  isLast={i === draft.length - 1}
                  joining={joinKey === block.key}
                  dispatch={dispatch}
                  onClose={() => setOpenKey(null)}
                  onJoin={() => {
                    setJoinKey(joinKey === block.key ? null : block.key);
                    searchRef.current?.focus({ preventScroll: true });
                  }}
                  error={errors.get(i)}
                />
              ) : (
                <div
                  key={block.key}
                  role="button"
                  tabIndex={0}
                  className={s.line}
                  onClick={() => setOpenKey(block.key)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") setOpenKey(block.key);
                  }}
                >
                  <BlockLine index={i} block={block} />
                  {errors.has(i) && <span className={s.lineError}>{errors.get(i)}</span>}
                </div>
              ),
            )}
          </>
        )}
      </div>
      {day && (
        <Adder
          inputRef={searchRef}
          joining={joinKey !== null}
          onPick={onPick}
          hints={hints}
          initialText={example.exampleSearch}
          hint={draft.length === 0 ? "first-movement" : undefined}
          action={
            <PillButton
              onClick={() => save.mutate()}
              disabled={save.isPending}
              hint={savedNotice ? "saved" : dirty && draft.length > 0 ? "save" : undefined}
            >
              {savedNotice ? "ذخیره شد ✓" : "ذخیره"}
            </PillButton>
          }
        />
      )}

      {day && (
        <ConfirmSheet
          open={deleteDaySheet.open}
          onClose={deleteDaySheet.close}
          title={`حذف روز ${day.label}؟`}
          text="همه حرکت‌های این روز پاک می‌شوند. روزهای دیگر سر جایشان می‌مانند."
          confirmLabel="حذف روز"
          onConfirm={() => removeDay.mutate()}
          pending={removeDay.isPending}
          error={removeDay.isError ? removeDay.error.message : null}
        />
      )}
      <ConfirmSheet
        open={pending !== null || blocker.state === "blocked"}
        onClose={() => (blocker.state === "blocked" ? blocker.reset() : setPending(null))}
        title={`تغییرات روز ${day?.label ?? ""} ذخیره نشده‌اند`}
        text="اگر ادامه دهید، تغییراتی که دادید از بین می‌روند. برای نگه داشتنشان اول ذخیره کنید."
        confirmLabel="ادامه بدون ذخیره"
        onConfirm={() => (blocker.state === "blocked" ? blocker.proceed() : discardAndGo())}
      />
    </Screen>
  );
}
