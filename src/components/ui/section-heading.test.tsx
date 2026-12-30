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
  it("renders an accessible heading with its margin label and description", () => {
    render(
      <SectionHeading
        label="Who we are"
        title="Fast and secure delivery"
        description="By road, air and sea."
        headingId="who"
      />,
    );
    const heading = screen.getByRole("heading", { level: 2 });
    expect(heading).toHaveTextContent("Fast and secure delivery");
    expect(heading).toHaveAttribute("id", "who");
    expect(screen.getByText("Who we are")).toBeInTheDocument();
    expect(screen.getByText("By road, air and sea.")).toBeInTheDocument();
  });
});
