import { fireEvent, render, screen } from "@testing-library/react"
import type { ColumnDef } from "@tanstack/react-table"
import {
  DataTable,
  DataTableColumnHeader,
} from "@/components/ui/data-table"

type Row = { id: string; name: string; title: string }

const rows: Row[] = [
  { id: "2", name: "Jordan Lee", title: "Engineer" },
  { id: "1", name: "Ada Lovelace", title: "Mathematician" },
]

const columns: ColumnDef<Row>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Name" />
    ),
  },
  { accessorKey: "title", header: "Title" },
]

describe("DataTable", () => {

  it("renders headers and source-order rows when sorting is off", () => {
    render(<DataTable columns={columns} data={rows} getRowId={(row) => row.id} />)

    expect(screen.getByText("Name")).toBeInTheDocument()
    expect(screen.getByText("Title")).toBeInTheDocument()
    const names = screen.getAllByRole("cell").map((cell) => cell.textContent)
    expect(names.join(" ")).toMatch(/Jordan Lee.*Engineer.*Ada Lovelace.*Mathematician/)
    expect(screen.queryByRole("button", { name: /name/i })).not.toBeInTheDocument()
    expect(screen.queryByPlaceholderText("Filter...")).not.toBeInTheDocument()
  })

  it("shows the empty message when there are no rows", () => {
    render(
      <DataTable columns={columns} data={[]} emptyMessage="Nothing here." />
    )
    expect(screen.getByText("Nothing here.")).toBeInTheDocument()
  })

  it("sorts when enableSorting is on", () => {
    render(
      <DataTable
        columns={columns}
        data={rows}
        enableSorting
        getRowId={(row) => row.id}
      />
    )

    fireEvent.click(screen.getByRole("button", { name: /name/i }))
    const firstPass = screen.getAllByRole("cell").map((cell) => cell.textContent)
    expect(firstPass[0]).toBe("Ada Lovelace")

    fireEvent.click(screen.getByRole("button", { name: /name/i }))
    const secondPass = screen.getAllByRole("cell").map((cell) => cell.textContent)
    expect(secondPass[0]).toBe("Jordan Lee")
  })

  it("applies colSpan on grouped headers", () => {
    const grouped: ColumnDef<Row>[] = [
      {
        header: "Person",
        columns: [
          { accessorKey: "name", header: "Name" },
          { accessorKey: "title", header: "Title" },
        ],
      },
    ]
    render(
      <DataTable columns={grouped} data={rows} getRowId={(row) => row.id} />
    )
    expect(screen.getByText("Person").closest("th")).toHaveAttribute(
      "colspan",
      "2"
    )
  })

  it("renders labeled cards when the viewport is below md", async () => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: (query: string) => ({
        matches: query.includes("min-width: 768px") ? false : true,
        media: query,
        addEventListener: (_: string, cb: () => void) => cb(),
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }),
    })

    try {
      const { findByRole } = render(
        <DataTable
          columns={columns}
          data={rows}
          mobileCards
          getRowId={(row) => row.id}
        />
      )

      expect(await findByRole("list")).toBeInTheDocument()
      expect(screen.queryByRole("table")).not.toBeInTheDocument()
      expect(screen.getByText("Jordan Lee")).toBeInTheDocument()
      expect(screen.getByText("Engineer")).toBeInTheDocument()
    } finally {
      Object.defineProperty(window, "matchMedia", {
        writable: true,
        configurable: true,
        value: undefined,
      })
    }
  })

  it("filters when enableFiltering is on", () => {
    render(
      <DataTable
        columns={columns}
        data={rows}
        enableFiltering
        filterColumn="name"
        filterPlaceholder="Filter names"
        getRowId={(row) => row.id}
      />
    )

    fireEvent.change(screen.getByLabelText("Filter names"), {
      target: { value: "ada" },
    })
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument()
    expect(screen.queryByText("Jordan Lee")).not.toBeInTheDocument()
  })
})
