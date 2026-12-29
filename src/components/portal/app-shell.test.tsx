import { act, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { NotificationBell } from "./app-shell";
import { TooltipProvider } from "@/components/ui/tooltip";

vi.mock("next/navigation", () => ({ usePathname: () => "/app", useRouter: () => ({ push: vi.fn() }) }));

it("shows a working bell at once and adds the badge when the count arrives", async () => {
  let resolve!: (n: number) => void;
  const unread = new Promise<number>((r) => (resolve = r));
  await act(async () => {
    render(
      <TooltipProvider>
        <NotificationBell portal="app" unread={unread} />
      </TooltipProvider>,
    );
  });
  expect(screen.getByRole("link", { name: "Notifications" }).getAttribute("href")).toBe("/app/notifications");

  await act(async () => resolve(120));
  expect(screen.getByRole("link", { name: "Notifications, 120 unread" }).textContent).toContain("99+");
});
