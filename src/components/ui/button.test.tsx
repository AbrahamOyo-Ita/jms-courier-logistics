import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { Button } from "./button";

describe("Button", () => {
  it("asChild keeps variant classes and the arrow on the child link", () => {
    render(
      <Button asChild variant="white" arrow>
        <a href="/ship">Send a Package</a>
      </Button>,
    );
    const link = screen.getByRole("link", { name: "Send a Package" });
    expect(link).toHaveClass("bg-white", "rounded-full");
    expect(link.querySelector("svg")).not.toBeNull();
    expect(link).toHaveAttribute("href", "/ship");
  });

  it("loading disables the button and marks it busy", () => {
    render(<Button loading>Save</Button>);
    const btn = screen.getByRole("button", { name: "Save" });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute("aria-busy", "true");
  });

  it("renders gold variant", () => {
    render(<Button variant="gold">Get a Quote</Button>);
    expect(screen.getByRole("button")).toHaveClass("bg-gold-500", "text-navy-950");
  });
});
