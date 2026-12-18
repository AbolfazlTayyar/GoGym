import { useLocation } from "react-router";

// The open guide is history state, like a sheet, so the phone's back button closes it.
export const guideState = { guide: true };

export const isGuideState = (state: unknown) =>
  (state as { guide?: boolean } | null)?.guide === true;

// What a screen starts with when the guide shows it: things a coach would otherwise type or swipe.
export type ExampleState = { exampleSearch?: string; exampleSwipedId?: string };

export function useExampleState(): ExampleState {
  return (useLocation().state as ExampleState | null) ?? {};
}
