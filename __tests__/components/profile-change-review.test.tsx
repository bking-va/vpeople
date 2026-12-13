import { render, screen } from "@testing-library/react";
import { ProfileChangeReviewPanel } from "@/components/profile-change-review";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: jest.fn() }),
}));

describe("ProfileChangeReviewPanel", () => {
  test("shows proposed vs current values before approve or reject", () => {
    render(
      <ProfileChangeReviewPanel
        requests={[
          {
            id: 7,
            fieldGroup: "preferred_name",
            payload: { preferredName: "Tessa" },
            previousValues: { preferredName: "Tess" },
          },
        ]}
      />
    );
    expect(screen.getByText("Preferred name")).toBeInTheDocument();
    expect(screen.getByText("Tess")).toBeInTheDocument();
    expect(screen.getByText("Tessa")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Approve" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reject" })).toBeInTheDocument();
  });
});
