import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { SectionHeading, highlightPhrases } from "./section-heading";

describe("highlightPhrases", () => {
  it("splits on highlighted phrases", () => {
    expect(highlightPhrases("Delivered on time and without damage.", ["on time", "without damage"])).toEqual([
      { text: "Delivered ", highlighted: false },
      { text: "on time", highlighted: true },
      { text: " and ", highlighted: false },
      { text: "without damage", highlighted: true },
      { text: ".", highlighted: false },
    ]);
  });
  it("escapes regex characters", () => {
    expect(highlightPhrases("Price (₦) shown", ["(₦)"])[1]).toEqual({ text: "(₦)", highlighted: true });
  });
  it("returns the whole string when nothing to highlight", () => {
    expect(highlightPhrases("Hello", [])).toEqual([{ text: "Hello", highlighted: false }]);
  });
});

describe("SectionHeading", () => {
  it("renders an accessible heading with highlighted words", () => {
    render(<SectionHeading eyebrow="Who we are" title="Fast and secure delivery" highlight={["secure"]} />);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Fast and secure delivery");
    expect(screen.getByText("secure")).toHaveClass("text-highlight");
    expect(screen.getByText("Who we are")).toBeInTheDocument();
  });
});
