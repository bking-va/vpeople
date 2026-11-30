import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CandidateMatchPanel } from "@/components/candidate-match-panel";

jest.mock("next/link", () => {
  return ({
    children,
    href,
  }: {
    children: React.ReactNode;
    href: string;
  }) => <a href={href}>{children}</a>;
});

describe("CandidateMatchPanel errors", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  test("shows a real error when the match API returns a non-JSON body", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
      text: async () => "",
    }) as unknown as typeof fetch;

    render(<CandidateMatchPanel mode="ad-hoc" defaultRoleQuery="Senior TypeScript engineer" />);
    fireEvent.click(screen.getByRole("button", { name: /find candidates/i }));

    await waitFor(() => {
      expect(screen.getByText("Matching failed")).toBeTruthy();
    });
    expect(screen.queryByText(/unexpected end of json/i)).toBeNull();
  });

  test("shows a real error when the match API returns JSON null", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
      text: async () => "null",
    }) as unknown as typeof fetch;

    render(<CandidateMatchPanel mode="ad-hoc" defaultRoleQuery="Senior TypeScript engineer" />);
    fireEvent.click(screen.getByRole("button", { name: /find candidates/i }));

    await waitFor(() => {
      expect(screen.getByText("null")).toBeTruthy();
    });
    expect(screen.queryByText(/cannot read properties/i)).toBeNull();
  });

  test("shows the raw body when the match API returns non-JSON text", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 502,
      text: async () => "<html>bad gateway</html>",
    }) as unknown as typeof fetch;

    render(<CandidateMatchPanel mode="ad-hoc" defaultRoleQuery="Senior TypeScript engineer" />);
    fireEvent.click(screen.getByRole("button", { name: /find candidates/i }));

    await waitFor(() => {
      expect(screen.getByText("<html>bad gateway</html>")).toBeTruthy();
    });
  });
});
