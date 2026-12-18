// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChangePasswordSheet } from "./ChangePasswordSheet";

const fetchMock = vi.fn();
const onChanged = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  // jsdom has no modal dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
});

afterEach(() => {
  cleanup();
  fetchMock.mockReset();
  onChanged.mockReset();
  vi.unstubAllGlobals();
});

function fill(current: string, password: string, repeat: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ChangePasswordSheet open onClose={() => {}} onChanged={onChanged} />
    </QueryClientProvider>,
  );
  const type = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label, { selector: "input" }), { target: { value } });
  type("رمز فعلی", current);
  type("رمز جدید", password);
  type("تکرار رمز جدید", repeat);
  fireEvent.click(screen.getByRole("button", { name: "ذخیره", hidden: true }));
}

describe("change password", () => {
  it("sends nothing when the repeat differs", () => {
    fill("old-password", "new-password", "new-passwrod");

    expect(screen.getByText("با رمز جدید یکی نیست.")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows a wrong current password on its field", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: false,
          data: null,
          error: {
            code: "validation_failed",
            message: "invalid request",
            fields: { current_password: "is incorrect" },
          },
        }),
        { status: 400 },
      ),
    );
    fill("wrong-password", "new-password", "new-password");

    expect(await screen.findByText("درست نیست.")).toBeTruthy();
    expect(onChanged).not.toHaveBeenCalled();
  });
});
