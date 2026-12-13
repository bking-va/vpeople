import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CommandPalette } from "@/components/command-palette";

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}
global.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver;

const push = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

describe("CommandPalette", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    push.mockReset();
  });

  test("lists server search hits grouped by type and opens the selected href", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [
          {
            type: "person",
            id: "person-1",
            title: "Ada Lovelace",
            subtitle: "Engineer",
            href: "/people/1",
          },
          {
            type: "page",
            id: "page-org-chart",
            title: "Org chart",
            subtitle: null,
            href: "/org-chart",
          },
        ],
      }),
    }) as unknown as typeof fetch;

    render(<CommandPalette open onOpenChange={jest.fn()} />);

    await waitFor(() => {
      expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
    });
    expect(screen.getByText("People")).toBeInTheDocument();
    expect(screen.getByText("Go to")).toBeInTheDocument();
    expect(screen.getByText("Org chart")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Ada Lovelace"));
    expect(push).toHaveBeenCalledWith("/people/1");
  });

  test("keeps server-side search: typing does not hide unmatched groups locally", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [
          {
            type: "person",
            id: "person-1",
            title: "Ada Lovelace",
            subtitle: "Engineer",
            href: "/people/1",
          },
        ],
      }),
    }) as unknown as typeof fetch;

    render(<CommandPalette open onOpenChange={jest.fn()} />);
    await waitFor(() => expect(screen.getByText("Ada Lovelace")).toBeInTheDocument());

    fireEvent.change(screen.getByPlaceholderText(/search people/i), {
      target: { value: "zzzz" },
    });

    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
  });
});
