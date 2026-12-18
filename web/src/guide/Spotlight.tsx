import type { ReactNode } from "react";
import s from "./Guide.module.css";
import { SoundButton } from "./SoundButton";
import type { Spot } from "./spot";

// The app's column (Screen), and the bubble's margin in it.
const columnWidth = 480;
const margin = 18;
const arrowSize = 20;

type SpotlightProps = {
  // Null until the target is found, when the whole screen is dimmed.
  spot: Spot | null;
  title: string;
  text: string;
  // The bubble's buttons.
  children: ReactNode;
};

export function Spotlight({ spot, title, text, children }: SpotlightProps) {
  // The bubble goes under a target in the top half of the screen, over one in the bottom half.
  const below = !spot || spot.top + spot.height / 2 < window.innerHeight / 2;
  const column = Math.min(window.innerWidth, columnWidth);
  const bubbleLeft = (window.innerWidth - column) / 2 + margin;
  const arrowLeft = spot
    ? Math.min(
        Math.max(spot.left + spot.width / 2 - bubbleLeft - arrowSize / 2, margin),
        column - 3 * margin - arrowSize,
      )
    : margin;

  return (
    <>
      <div
        className={spot ? s.hole : `${s.hole} ${s.none}`}
        style={
          spot
            ? {
                top: spot.top,
                left: spot.left,
                width: spot.width,
                height: spot.height,
                borderRadius: spot.radius,
              }
            : undefined
        }
      />
      {spot && (
        <div
          key={title}
          className={below ? s.bubble : `${s.bubble} ${s.above}`}
          style={
            below
              ? { top: spot.top + spot.height + margin }
              : { bottom: window.innerHeight - spot.top + margin }
          }
          aria-live="polite"
        >
          <span className={s.arrow} style={{ left: arrowLeft }} />
          <SoundButton />
          <b>{title}</b>
          <p>{text}</p>
          <div className={s.foot}>{children}</div>
        </div>
      )}
    </>
  );
}
