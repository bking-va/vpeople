import { render, screen } from "@testing-library/react";
import { DashboardWidgetState } from "@/components/dashboard-widget-state";

describe("DashboardWidgetState", () => {
  test("renders the error copy when the widget failed to load", () => {
    render(
      <DashboardWidgetState failed emptyMessage="All caught up!">
        <p>task one</p>
      </DashboardWidgetState>
    );

    expect(
      screen.getByText("Couldn't load this section right now.")
    ).toBeInTheDocument();
    expect(screen.queryByText("task one")).not.toBeInTheDocument();
    expect(screen.queryByText("All caught up!")).not.toBeInTheDocument();
  });

  test("renders the empty copy when there is nothing to show", () => {
    render(
      <DashboardWidgetState failed={false} empty emptyMessage="All caught up!">
        <p>task one</p>
      </DashboardWidgetState>
    );

    expect(screen.getByText("All caught up!")).toBeInTheDocument();
    expect(screen.queryByText("task one")).not.toBeInTheDocument();
  });

  test("renders children when the widget loaded with data", () => {
    render(
      <DashboardWidgetState failed={false} empty={false} emptyMessage="All caught up!">
        <p>task one</p>
      </DashboardWidgetState>
    );

    expect(screen.getByText("task one")).toBeInTheDocument();
    expect(screen.queryByText("All caught up!")).not.toBeInTheDocument();
  });
});
