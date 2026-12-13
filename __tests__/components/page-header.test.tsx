import { render, screen } from "@testing-library/react";
import { PageHeader } from "@/components/page-header";

describe("PageHeader", () => {
  it("keeps the primary action visible and puts extras in More", () => {
    render(
      <PageHeader
        title="Time Off"
        description="Manage requests"
        actions={[
          { label: "Request Time Off", href: "/time-off/request", primary: true },
          { label: "Who's Out", href: "/time-off/calendar" },
          { label: "Holidays", href: "/time-off/holidays" },
        ]}
      />
    );

    expect(
      screen.getByRole("heading", { name: "Time Off" })
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: "Request Time Off" }).length
    ).toBeGreaterThan(0);
    expect(
      screen.getByRole("button", { name: "More actions" })
    ).toBeInTheDocument();
  });
});
