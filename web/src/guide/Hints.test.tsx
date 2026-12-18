// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { queryKeys } from "../api/keys";
import { chime } from "./chime";
import { Hints, settleMs } from "./Hints";
import { hints, whereHint } from "./hints";

const title = (id: string) => hints.find((h) => h.id === id)!.title;

// The controls the screens mark, one set at a time.
function show(controls: string) {
  document.getElementById("app")!.innerHTML = controls;
}
const addButton = '<a aria-label="شاگرد جدید"></a>';
const emptyForm = '<form data-hint="athlete-form"></form>';
const profile = '<a data-hint="new-plan"></a>';
const planRow = '<div data-hint="plan-row"></div>';
const newPlan = '<button data-hint="attendance"></button>';
const sessionChip = '<button data-hint="session"></button>';
const builderEmpty = '<label data-hint="first-movement"></label>';
const builderDirty = '<button data-hint="save"></button>';
const openLine = '<button data-hint="superset" aria-pressed="false"></button>';
const builderSaved = '<button data-hint="saved"></button>';
const home =
  '<header><button data-guide="greeting"></button></header>' +
  '<div data-hint="planned-row"><a href="/plans/p?day=A">A</a></div>';
const dayView = '<button aria-label="اشتراک‌گذاری لینک"></button>';

vi.mock("./chime", async (original) => ({
  ...(await original<typeof import("./chime")>()),
  chime: vi.fn(),
}));

let now = 0;

// Long enough for a frame, which is when the hints look at the screen.
const nextFrame = () => act(() => new Promise<void>((r) => setTimeout(r, 50)));

// Also lets the screen settle, as the hints wait before covering it.
async function frame() {
  await nextFrame();
  now += settleMs;
  await nextFrame();
}

async function mount(plans: unknown[] = [], athletes: unknown[] = []) {
  const client = new QueryClient();
  client.setQueryData(queryKeys.plans("current"), plans);
  client.setQueryData(queryKeys.athletes("all"), { data: athletes });
  render(
    <QueryClientProvider client={client}>
      <Hints coachId="c1" />
    </QueryClientProvider>,
  );
  await frame();
}

async function visit(controls: string) {
  show(controls);
  await frame();
}

const isShown = (id: string) => screen.queryByText(title(id)) !== null;
const tap = async (text: string) => {
  fireEvent.click(screen.getByText(text));
  await frame();
};

beforeEach(() => {
  vi.spyOn(performance, "now").mockImplementation(() => now);
  const app = document.createElement("div");
  app.id = "app";
  document.body.append(app);
});

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
  document.getElementById("app")!.remove();
  localStorage.clear();
});

describe("hints", () => {
  it("follows a new coach from the first athlete to the first session", async () => {
    await mount();
    await visit(addButton);
    expect(isShown("athlete")).toBe(true);
    await visit(emptyForm);
    await visit(profile);
    expect(isShown("new-plan")).toBe(true);
    await visit(newPlan);
    await visit(builderEmpty);
    expect(isShown("movement")).toBe(true);
    await visit(openLine + builderDirty);
    expect(isShown("superset")).toBe(true);
    expect(isShown("save")).toBe(false);
    await tap("باشه");
    expect(isShown("save")).toBe(true);
    await visit(builderSaved);
    await visit(profile + planRow);
    expect(isShown("swipe")).toBe(true);
    await tap("باشه");
    await visit(home);
    expect(isShown("open-day")).toBe(true);
    await visit(dayView);
    expect(isShown("share")).toBe(true);
    await tap("باشه");
    await visit(home + sessionChip);
    expect(isShown("session")).toBe(true);
    await tap("باشه");
    expect(isShown("open-day")).toBe(false);
    await visit(builderEmpty);
    expect(isShown("movement")).toBe(false);
  });

  it("skips adding an athlete for a coach who has one", async () => {
    await mount([], [{ id: "a" }]);
    await visit(addButton);
    expect(isShown("athlete")).toBe(false);
    await visit(profile);
    expect(isShown("new-plan")).toBe(true);
  });

  it("rings once for a hint, however often it comes back", async () => {
    vi.mocked(chime).mockClear();
    await mount();
    await visit(builderEmpty);
    await visit("");
    await visit(builderEmpty);
    expect(chime).toHaveBeenCalledTimes(1);
  });

  it("mutes the chime from the bubble, and remembers it", async () => {
    await mount();
    await visit(builderEmpty);
    const button = () => screen.getByRole("button", { name: "صدای راهنما" });
    fireEvent.click(button());
    expect(button().getAttribute("aria-pressed")).toBe("false");
    cleanup();

    await mount();
    await visit(builderEmpty);
    expect(button().getAttribute("aria-pressed")).toBe("false");
  });

  it("doesn't put a hint up while a finger is on the screen or a row is swiped open", async () => {
    await mount();
    fireEvent.pointerDown(window);
    await visit(builderEmpty);
    expect(isShown("movement")).toBe(false);
    fireEvent.pointerUp(window);
    await visit(builderEmpty + "<div data-open></div>");
    expect(isShown("movement")).toBe(false);
    await visit(builderEmpty);
    expect(isShown("movement")).toBe(true);
  });

  it("closes the superset tip once «+ سوپرست» is tapped", async () => {
    await mount();
    await visit(openLine);
    expect(isShown("superset")).toBe(true);
    await visit(openLine.replace("false", "true"));
    await visit(openLine);
    expect(isShown("superset")).toBe(false);
  });

  it("closes the swipe tip once a row is swiped open", async () => {
    await mount([{ id: "p" }]);
    await visit(planRow);
    expect(isShown("swipe")).toBe(true);
    await visit(planRow + "<div data-open></div>");
    await visit(planRow);
    expect(isShown("swipe")).toBe(false);
  });

  it("lets the coach see a screen before covering it", async () => {
    await mount();
    show(builderEmpty);
    await nextFrame();
    expect(isShown("movement")).toBe(false);
    now += settleMs;
    await nextFrame();
    expect(isShown("movement")).toBe(true);
  });

  it("skips writing a plan for a coach who has one", async () => {
    await mount([{ id: "p" }]);
    await visit(builderEmpty);
    expect(isShown("movement")).toBe(false);
    await visit(dayView);
    expect(isShown("share")).toBe(true);
  });

  it("after «فعلاً نه» says once where the tour is, and nothing else", async () => {
    await mount();
    await visit(builderEmpty);
    await tap("فعلاً نه");
    await visit(home);
    expect(screen.queryByText(whereHint.title)).not.toBeNull();
    await tap("باشه");
    cleanup();

    await mount();
    await visit(builderEmpty);
    expect(isShown("movement")).toBe(false);
    await visit(home);
    expect(screen.queryByText(whereHint.title)).toBeNull();
  });
});
