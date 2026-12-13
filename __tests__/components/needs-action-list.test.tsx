import { fireEvent, render, screen } from "@testing-library/react";
import { NeedsActionList } from "@/components/needs-action-list";
import type { NeedsActionItem } from "@/lib/needs-action";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: jest.fn() }),
}));

jest.mock("next/link", () => {
  return ({
    children,
    href,
  }: {
    children: React.ReactNode;
    href: string;
  }) => <a href={href}>{children}</a>;
});

const items: NeedsActionItem[] = [
  {
    id: "open-1",
    kind: "stale_applicant",
    title: "Stale candidate",
    subtitle: "New for 3 days",
    href: "/hiring/candidates/1",
    action: "open",
  },
  {
    id: "approve-1",
    kind: "approval",
    title: "Time off request",
    subtitle: "Ada Lovelace",
    href: "/approvals",
    action: "approve",
    requestId: 9,
    stepOrder: 1,
  },
];

describe("NeedsActionList", () => {
  test("renders the empty copy when the queue is empty", () => {
    render(<NeedsActionList items={[]} />);
    expect(
      screen.getByText("Nothing needs action right now.")
    ).toBeInTheDocument();
  });

  test("keeps Open and Approve actions", () => {
    render(<NeedsActionList items={items} />);
    expect(screen.getByRole("link", { name: "Open" })).toHaveAttribute(
      "href",
      "/hiring/candidates/1"
    );
    expect(screen.getByRole("button", { name: "Approve" })).toBeInTheDocument();
    expect(screen.getByText("Stale candidate")).toBeInTheDocument();
  });
});
