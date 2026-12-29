import * as React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { confirmDialog, ConfirmHost, reasonDialog } from "./confirm-dialog";
import { DateField, SelectField } from "./form-fields";

beforeAll(() => {
  // jsdom lacks what Radix uses to place and open menus.
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  Element.prototype.releasePointerCapture = vi.fn();
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

const posted = (name: string) => new FormData(document.querySelector("form")!).get(name);

describe("SelectField", () => {
  it("posts the first option by default, then the chosen one, and resets", async () => {
    const user = userEvent.setup();
    render(
      <form>
        <label>
          Direction
          <SelectField name="direction">
            <option value="credit">Credit</option>
            <option value="debit">Debit</option>
          </SelectField>
        </label>
      </form>,
    );
    expect(posted("direction")).toBe("credit");
    await user.click(screen.getByRole("combobox", { name: /Direction/ }));
    await user.click(await screen.findByRole("option", { name: "Debit" }));
    expect(posted("direction")).toBe("debit");
    fireEvent.reset(document.querySelector("form")!);
    expect(posted("direction")).toBe("credit");
  });

  it("blocks an empty required choice and never offers the prompt as an option", async () => {
    const user = userEvent.setup();
    render(
      <form>
        <SelectField name="city" required aria-label="City">
          <option value="">Choose a city</option>
          {["Lagos", "Accra"].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </SelectField>
      </form>,
    );
    const form = document.querySelector("form")!;
    expect(form.checkValidity()).toBe(false);
    await user.click(screen.getByRole("combobox", { name: "City" }));
    expect((await screen.findAllByRole("option")).map((o) => o.textContent)).toEqual(["Lagos", "Accra"]);
    await user.click(screen.getByRole("option", { name: "Accra" }));
    expect(form.checkValidity()).toBe(true);
    expect(posted("city")).toBe("Accra");
  });

  it("lets a filter go back to all, and reports native-style events", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SelectField value="open" onChange={onChange} aria-label="Status">
        <option value="">All statuses</option>
        <option value="open">Open</option>
      </SelectField>,
    );
    await user.click(screen.getByRole("combobox", { name: "Status" }));
    await user.click(await screen.findByRole("option", { name: "All statuses" }));
    expect(onChange).toHaveBeenCalledWith({ target: { name: "", value: "" } });
  });

  it("does not post an option that is no longer offered", () => {
    const Form = ({ riders }: { riders: string[] }) => (
      <form>
        <SelectField name="assignee" aria-label="Assignee">
          {riders.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </SelectField>
      </form>
    );
    const { rerender } = render(<Form riders={["rider-1"]} />);
    expect(posted("assignee")).toBe("rider-1");
    rerender(<Form riders={["partner-9"]} />);
    expect(posted("assignee")).toBe("partner-9");
  });
});

describe("DateField", () => {
  it("posts the date and is required like a native input", async () => {
    const user = userEvent.setup();
    render(
      <form>
        <DateField name="date" required min="2026-12-10" defaultValue="2026-12-15" />
      </form>,
    );
    expect(posted("date")).toBe("2026-12-15");
    await user.click(screen.getByRole("button", { name: /15/ }));
    await user.click(await screen.findByRole("button", { name: /18 December 2026/ }));
    expect(posted("date")).toBe("2026-12-18");
  });
});

describe("confirmDialog", () => {
  it("resolves with the person's answer", async () => {
    const user = userEvent.setup();
    render(<ConfirmHost />);
    let answer: Promise<unknown>;
    React.act(() => void (answer = confirmDialog({ title: "Delete this address?", confirmLabel: "Delete" })));
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    expect(await answer!).toBe(true);
    React.act(() => void (answer = confirmDialog({ title: "Delete this address?" })));
    await user.click(await screen.findByRole("button", { name: "Go back" }));
    expect(await answer!).toBe(false);
  });

  it("needs a real reason when one is asked for", async () => {
    const user = userEvent.setup();
    render(<ConfirmHost />);
    let answer: Promise<unknown>;
    React.act(() => void (answer = reasonDialog({ title: "Cancel this job?", confirmLabel: "Cancel job" })));
    const submit = await screen.findByRole("button", { name: "Cancel job" });
    expect(submit).toBeDisabled();
    await user.type(screen.getByLabelText("Reason"), "  Rider unwell ");
    await user.click(submit);
    expect(await answer!).toBe("Rider unwell");
  });

  it("answers no when nothing can ask", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await confirmDialog({ title: "Delete?" })).toBe(false);
  });
});
