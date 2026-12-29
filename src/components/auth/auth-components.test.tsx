import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

import { FormStatus } from "./form-status";
import { PasswordInput } from "./password-input";
import { ResendButton } from "./resend-button";
import { StrengthMeter } from "./strength-meter";

describe("PasswordInput", () => {
  it("toggles visibility with an accessible button", () => {
    render(<PasswordInput id="pw" aria-label="Password" defaultValue="secret" />);
    const input = screen.getByLabelText("Password");
    expect(input).toHaveAttribute("type", "password");
    const toggle = screen.getByRole("button", { name: "Show password" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(toggle);
    expect(input).toHaveAttribute("type", "text");
    expect(screen.getByRole("button", { name: "Hide password" })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("StrengthMeter", () => {
  it("shows guidance when empty and a label when typed", () => {
    const { rerender } = render(<StrengthMeter password="" />);
    expect(screen.getByText(/Use 10\+ characters/)).toBeInTheDocument();
    rerender(<StrengthMeter password="password123" />);
    expect(screen.getByText(/not strong enough yet/)).toBeInTheDocument();
    rerender(<StrengthMeter password="Harbour-Lantern-42!" />);
    expect(screen.getByText(/Strength: Strong/)).toBeInTheDocument();
  });
  it("marks down personal words from context", () => {
    render(<StrengthMeter password="Okafor-Lantern-42!" context={["ada@example.com", "Ada Okafor"]} />);
    expect(screen.getByText(/not strong enough yet/)).toBeInTheDocument();
  });
});

describe("FormStatus", () => {
  it("announces errors as alerts and others as status", () => {
    const { rerender } = render(<FormStatus tone="error">Bad</FormStatus>);
    expect(screen.getByRole("alert")).toHaveTextContent("Bad");
    rerender(<FormStatus tone="success">Good</FormStatus>);
    expect(screen.getByRole("status")).toHaveTextContent("Good");
  });
  it("keeps an empty live region when there's nothing to say", () => {
    render(<FormStatus tone="error" />);
    expect(screen.getByRole("alert")).toBeEmptyDOMElement();
  });
});

describe("ResendButton", () => {
  it("cools down after a successful resend and calls back with the result", async () => {
    vi.useFakeTimers();
    const onResend = vi.fn().mockResolvedValue({ status: "ok", message: "Sent" });
    const onResult = vi.fn();
    render(<ResendButton label="Resend code" onResend={onResend} onResult={onResult} cooldownSeconds={3} />);
    const button = screen.getByRole("button", { name: /Resend code/ });
    await act(async () => {
      fireEvent.click(button);
    });
    expect(onResend).toHaveBeenCalledTimes(1);
    expect(onResult).toHaveBeenCalledWith({ status: "ok", message: "Sent" });
    expect(button).toBeDisabled();
    expect(button).toHaveTextContent("0:03");
    await act(async () => {
      vi.advanceTimersByTime(3100);
    });
    expect(button).not.toBeDisabled();
    vi.useRealTimers();
  });
  it("starts disabled when a code was just sent", () => {
    render(<ResendButton label="Resend" startCoolingDown onResend={vi.fn()} />);
    expect(screen.getByRole("button", { name: /Resend/ })).toBeDisabled();
  });
});
