import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LEGAL_DOCS } from "@/content/legal";
import { PlaceholderValuesProvider } from "@/components/marketing/placeholder-values";
import { LegalPage } from "./legal-page";

const show = (values: Record<string, string>) =>
  render(
    <PlaceholderValuesProvider values={values}>
      <LegalPage doc={LEGAL_DOCS.terms} />
    </PlaceholderValuesProvider>,
  );

describe("legal pages", () => {
  it("say they are not final until staff record the lawyer's review", () => {
    const { unmount } = show({});
    expect(screen.getByText("This page is not final yet")).toBeTruthy();
    unmount();
    show({ "[PLACEHOLDER: legal review required]": "Reviewed by the JMS lawyer" });
    expect(screen.queryByText("This page is not final yet")).toBeNull();
    expect(screen.getByText("Reviewed by the JMS lawyer")).toBeTruthy();
  });
});
