import { useCallback, useEffect, useRef, useState } from "react";
import { toPersianDigits } from "../lib/digits";
import { chime } from "./chime";
import { ExampleScreen } from "./ExampleScreen";
import s from "./Guide.module.css";
import { measure, useFrame } from "./spot";
import { Spotlight } from "./Spotlight";
import { steps } from "./steps";

export function Guide({ onClose }: { onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const closed = useRef(false);
  const step = steps[index];
  const last = index === steps.length - 1;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    dialog.focus();
  }, []);

  const spot = useFrame(
    useCallback(() => {
      const el = screenRef.current?.querySelector(step.target);
      return el ? measure(el) : null;
    }, [step]),
  );

  // Each step rings as its bubble appears, once its control is found.
  const lit = spot !== null;
  useEffect(() => {
    if (lit) chime();
  }, [step, lit]);

  // Once: a second tap before it is gone would go back a page too far.
  const close = () => {
    if (closed.current) return;
    closed.current = true;
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      tabIndex={-1}
      className={s.guide}
      aria-label="راهنمای برنامه"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      {/* inert: the screen is a picture of the app, so nothing on it can be tapped or saved. */}
      <div ref={screenRef} inert>
        <ExampleScreen key={index} step={step} />
      </div>
      <Spotlight spot={spot} title={step.title} text={step.text}>
        {/* Skipping jumps to the last step, which shows where to find the guide again. */}
        {last ? (
          <span />
        ) : (
          <button type="button" className={s.skip} onClick={() => setIndex(steps.length - 1)}>
            فعلاً نه
          </button>
        )}
        <span>
          {toPersianDigits(index + 1)} از {toPersianDigits(steps.length)}
        </span>
        <button
          type="button"
          className={s.next}
          onClick={() => (last ? close() : setIndex(index + 1))}
        >
          {last ? "بزن بریم!" : "ادامه"}
        </button>
      </Spotlight>
    </dialog>
  );
}
