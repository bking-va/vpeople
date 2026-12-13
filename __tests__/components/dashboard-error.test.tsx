import { fireEvent, render, screen } from "@testing-library/react";
import DashboardError from "@/app/(dashboard)/error";

describe("dashboard error boundary", () => {
  test("shows a friendly message and can retry without leaking error details", () => {
    const reset = jest.fn();
    const error = Object.assign(new Error('column "track" does not exist'), {
      digest: "abc123",
    });

    render(<DashboardError error={error} reset={reset} />);

    expect(
      screen.getByRole("heading", { name: /something went wrong/i })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/this page couldn't load/i)
    ).toBeInTheDocument();
    expect(screen.queryByText(/track/i)).not.toBeInTheDocument();
    expect(screen.queryByText("abc123")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(reset).toHaveBeenCalledTimes(1);
  });
});
