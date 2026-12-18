import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { listAthletes } from "../api/athletes";
import { queryKeys } from "../api/keys";
import { getCurrentPlans } from "../api/plans";
import { chime } from "./chime";
import s from "./Guide.module.css";
import { athleteAdded, hints, planWritten, whereHint, type Hint } from "./hints";
import { loadProgress, saveProgress, type Progress } from "./progress";
import { measure, useFrame, type Spot } from "./spot";
import { Spotlight } from "./Spotlight";

// The coach gets this long to look at a screen before a hint covers it.
export const settleMs = 1000;

export function Hints({ coachId }: { coachId: string }) {
  const [stored] = useState(() => loadProgress(coachId));
  const [progress, setProgress] = useState<Progress | null>(
    stored === "unavailable" ? null : stored,
  );
  // Only a coach's first visit asks, to skip what they have already done.
  const plans = useQuery({
    queryKey: queryKeys.plans("current"),
    queryFn: getCurrentPlans,
    enabled: stored === null,
  });
  const athletes = useQuery({
    queryKey: queryKeys.athletes("all"),
    queryFn: () => listAthletes({ type: "all" }),
    enabled: stored === null,
  });
  if (progress === null && stored === null && plans.data && athletes.data) {
    const added = athletes.data.data.length > 0 ? athleteAdded : [];
    setProgress({ done: plans.data.length > 0 ? planWritten : added, off: false });
  }

  useEffect(() => {
    if (progress) saveProgress(coachId, progress);
  }, [coachId, progress]);

  return progress && <Current progress={progress} onChange={setProgress} />;
}

type CurrentProps = { progress: Progress; onChange: (next: Progress) => void };

// The first hint whose control is on screen now.
function Current({ progress, onChange }: CurrentProps) {
  const { done, off } = progress;
  const waited = useRef<{ id: string; since: number; shown?: boolean } | null>(null);
  const touch = useTouch();

  const found = useFrame(
    useCallback(() => {
      const waiting = (off ? [whereHint] : hints).filter(
        (h) => !done.includes(h.id) && (!h.after || done.includes(h.after)),
      );
      const finished = waiting.filter((h) => h.doneWhen && document.querySelector(h.doneWhen));
      // Out of the way while the coach types, or has a row swiped open: it would cover what
      // they are doing.
      const busy =
        document.activeElement?.matches("input, textarea") ||
        document.querySelector("[data-open]") !== null;
      let shown: { hint: Hint; spot: Spot } | null = null;
      for (const hint of busy ? [] : waiting) {
        const el = finished.includes(hint) ? null : document.querySelector(hint.target);
        if (!el) continue;
        if (waited.current?.id !== hint.id) {
          waited.current = { id: hint.id, since: performance.now() };
        }
        // «فعلاً نه» was just tapped, so its answer comes at once.
        // A hint not yet up also waits until the coach leaves the screen alone.
        const { since, shown: up } = waited.current;
        const { held, at } = touch.current;
        const idle = !held && performance.now() - Math.max(since, at) >= settleMs;
        if (hint !== whereHint && !up && !idle) break;
        waited.current.shown = true;
        const spot = measure(el);
        shown = { hint, spot };
        break;
      }
      // Typing, a swiped row, or its control leaving the screen, starts the wait over.
      const id = waited.current?.id;
      if (busy || !waiting.some((h) => h.id === id && document.querySelector(h.target))) {
        waited.current = null;
      }
      return { shown, finished: finished.map((h) => h.id) };
    }, [done, off, touch]),
  );

  useEffect(() => {
    const finished = found?.finished.filter((id) => !done.includes(id)) ?? [];
    if (finished.length > 0) onChange({ off, done: [...done, ...finished] });
  }, [found, done, off, onChange]);

  const shown = found?.shown;
  // Once a hint: it comes and goes as the coach types, which shouldn't ring again.
  const rung = useRef(new Set<string>());
  const shownId = shown?.hint.id;
  useEffect(() => {
    if (!shownId || rung.current.has(shownId)) return;
    rung.current.add(shownId);
    chime();
  }, [shownId]);

  // The saved progress moves a frame before the next look at the screen.
  if (!shown || done.includes(shown.hint.id)) return null;
  const { hint, spot } = shown;
  return (
    <div className={s.hints} data-lit={hint.id}>
      <Spotlight spot={spot} title={hint.title} text={hint.text}>
        {hint === whereHint ? (
          <span />
        ) : (
          <button type="button" className={s.skip} onClick={() => onChange({ done, off: true })}>
            فعلاً نه
          </button>
        )}
        {(!hint.doneWhen || hint.tip) && (
          <button
            type="button"
            className={s.next}
            onClick={() => onChange({ off, done: [...done, hint.id] })}
          >
            باشه
          </button>
        )}
      </Spotlight>
    </div>
  );
}

// Whether a finger is on the screen, and when it last did something there.
function useTouch() {
  const touch = useRef({ held: false, at: 0 });
  useEffect(() => {
    const events = {
      pointerdown: true,
      pointerup: false,
      // The browser takes a finger over to scroll; the scroll events follow.
      pointercancel: false,
      scroll: false,
    };
    const listeners = Object.entries(events).map(([type, held]) => {
      const listener = () => {
        touch.current = { held, at: performance.now() };
      };
      window.addEventListener(type, listener, true);
      return () => window.removeEventListener(type, listener, true);
    });
    return () => listeners.forEach((remove) => remove());
  }, []);
  return touch;
}
