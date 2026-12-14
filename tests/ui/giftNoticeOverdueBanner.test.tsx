import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NoticeOverdueBanner } from "@/app/admin/gifts/GiftsTable";

describe("admin/gifts overdue gift note banner", () => {
  it("shows the count when gift notes are overdue", () => {
    render(<NoticeOverdueBanner count={2} />);
    const el = screen.getByTestId("gift-notice-overdue");
    expect(el.getAttribute("data-count")).toBe("2");
    expect(el.textContent).toMatch(/2 gift notes are overdue/);
  });

  it("says none overdue at zero, and renders nothing when the count is unknown", () => {
    const { unmount } = render(<NoticeOverdueBanner count={0} />);
    expect(screen.getByTestId("gift-notice-overdue").textContent).toMatch(/none overdue/);
    unmount();
    const { container } = render(<NoticeOverdueBanner count={null} />);
    expect(container.textContent).toBe("");
  });
});
