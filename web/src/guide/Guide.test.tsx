// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GuideRoot } from "./GuideRoot";
import { guideState, isGuideState } from "./state";
import { steps } from "./steps";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  // jsdom has no layout, modal dialogs or scrolling.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLElement.prototype.scrollTo ??= () => {};
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

describe("guide", () => {
  it("lights an element on every step without calling the API, then goes back", async () => {
    const router = createMemoryRouter([{ path: "/", element: null }]);
    await router.navigate("/", { state: guideState });
    render(<GuideRoot router={router} />);

    for (const [i, step] of steps.entries()) {
      expect(await screen.findByText(step.title)).toBeTruthy();
      expect(document.querySelector(step.target), step.title).toBeTruthy();
      const last = i === steps.length - 1;
      await act(async () => {
        fireEvent.click(screen.getByText(last ? "بزن بریم!" : "ادامه", { selector: "button" }));
      });
    }

    expect(screen.queryByText(steps[0].title)).toBeNull();
    expect(isGuideState(router.state.location.state)).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows where to find the guide again when it is skipped", async () => {
    const router = createMemoryRouter([{ path: "/", element: null }]);
    await router.navigate("/", { state: guideState });
    render(<GuideRoot router={router} />);

    fireEvent.click(await screen.findByText("فعلاً نه"));

    expect(await screen.findByText(steps[steps.length - 1].title)).toBeTruthy();
    expect(screen.queryByText("فعلاً نه")).toBeNull();
  });
});
