// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { JalaliDateField } from "./JalaliDateField";

beforeEach(() => {
  // jsdom has no <dialog> methods; opening only needs the attribute.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close ??= vi.fn();
});

afterEach(cleanup);

describe("Jalali date field", () => {
  it("takes a typed year in Persian digits, then a day", () => {
    const onChange = vi.fn();
    render(
      <MemoryRouter>
        <JalaliDateField
          label="تاریخ تولد"
          value={null}
          onChange={onChange}
          onClear={() => {}}
          max="2026-12-05"
          openAt="2001-03-21"
        />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: /انتخاب کنید/ }));
    const year = screen.getByLabelText("سال");

    fireEvent.change(year, { target: { value: "۱۳۷" } });
    expect((year as HTMLInputElement).value).toBe("۱۳۷");
    fireEvent.change(year, { target: { value: "۱۳۷۵" } });
    fireEvent.click(screen.getByRole("button", { name: "اسفند" }));
    fireEvent.click(screen.getByRole("button", { name: "۱۲" }));

    expect(onChange).toHaveBeenCalledWith("1997-03-02");
  });

  it("ignores a year past the last one allowed", () => {
    render(
      <MemoryRouter>
        <JalaliDateField label="تاریخ" value="2026-12-05" onChange={() => {}} max="2026-12-05" />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: /۱۴۰۵/ }));
    const year = screen.getByLabelText("سال");
    fireEvent.change(year, { target: { value: "۱۴۰۹" } });
    fireEvent.blur(year);
    expect((year as HTMLInputElement).value).toBe("۱۴۰۵");
  });
});
