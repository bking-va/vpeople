"use client"

import * as React from "react"
import {
  type Column,
  type ColumnDef,
  type ColumnFiltersState,
  type RowData,
  type SortingState,
  type VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table"
import { ArrowUpDown } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

declare module "@tanstack/react-table" {
  interface ColumnMeta<TData extends RowData, TValue> {
    headerClassName?: string
    cellClassName?: string
    hideOnMobile?: boolean
    cardLabel?: string
    cardHidden?: boolean
    cardPrimary?: boolean
  }
}

export type DataTableDensity = "compact" | "comfortable"

export interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[]
  data: TData[]
  className?: string
  /** Off by default so existing unsorted lists keep their server/source order. */
  enableSorting?: boolean
  /** Off by default so existing unfiltered lists do not gain a search box. */
  enableFiltering?: boolean
  filterPlaceholder?: string
  filterColumn?: string
  emptyMessage?: string
  density?: DataTableDensity
  getRowId?: (originalRow: TData, index: number) => string
  /** Card/list rows below the md breakpoint. Default on for tables with 3+ leaf columns. */
  mobileCards?: boolean
  /** Stick the first column when the table scrolls horizontally. */
  stickyFirstColumn?: boolean
}

const densityCellClass: Record<DataTableDensity, string> = {
  compact: "",
  comfortable: "px-4 py-3",
}

const densityHeadClass: Record<DataTableDensity, string> = {
  compact: "",
  comfortable: "h-auto px-4 py-3 text-foreground",
}

function useMdUp() {
  const [mdUp, setMdUp] = React.useState(true)
  React.useEffect(() => {
    if (typeof window.matchMedia !== "function") return
    const media = window.matchMedia("(min-width: 768px)")
    const update = () => setMdUp(media.matches)
    update()
    media.addEventListener("change", update)
    return () => media.removeEventListener("change", update)
  }, [])
  return mdUp
}

function leafColumns<TData, TValue>(
  columns: ColumnDef<TData, TValue>[]
): ColumnDef<TData, TValue>[] {
  const leaves: ColumnDef<TData, TValue>[] = []
  for (const column of columns) {
    if ("columns" in column && column.columns) {
      leaves.push(...leafColumns(column.columns as ColumnDef<TData, TValue>[]))
    } else {
      leaves.push(column)
    }
  }
  return leaves
}

function columnId<TData, TValue>(
  column: ColumnDef<TData, TValue>,
  index: number
) {
  return (
    column.id ??
    ("accessorKey" in column ? String(column.accessorKey) : `col-${index}`)
  )
}

function columnLabel<TData, TValue>(column: ColumnDef<TData, TValue>, index: number) {
  if (column.meta?.cardLabel) return column.meta.cardLabel
  if (typeof column.header === "string") return column.header
  return columnId(column, index)
}

export function DataTableColumnHeader<TData, TValue>({
  column,
  title,
}: {
  column: Column<TData, TValue>
  title: string
}) {
  if (!column.getCanSort()) {
    return <span>{title}</span>
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      className="-ml-3 h-8"
      onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
    >
      {title}
      <ArrowUpDown className="h-4 w-4" />
    </Button>
  )
}

export function DataTable<TData, TValue>({
  columns,
  data,
  className,
  enableSorting = false,
  enableFiltering = false,
  filterPlaceholder = "Filter...",
  filterColumn,
  emptyMessage = "No results.",
  density = "compact",
  getRowId,
  mobileCards,
  stickyFirstColumn = true,
}: DataTableProps<TData, TValue>) {
  const mdUp = useMdUp()
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    []
  )
  const [globalFilter, setGlobalFilter] = React.useState("")
  const leaves = React.useMemo(() => leafColumns(columns), [columns])
  const useCards =
    (mobileCards ?? leaves.length > 2) && !mdUp

  const columnVisibility = React.useMemo<VisibilityState>(() => {
    if (mdUp) return {}
    const visibility: VisibilityState = {}
    leaves.forEach((column, index) => {
      if (column.meta?.hideOnMobile) {
        visibility[columnId(column, index)] = false
      }
    })
    return visibility
  }, [leaves, mdUp])

  const table = useReactTable({
    data,
    columns,
    getRowId,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: enableSorting ? getSortedRowModel() : undefined,
    getFilteredRowModel: enableFiltering ? getFilteredRowModel() : undefined,
    onSortingChange: enableSorting ? setSorting : undefined,
    onColumnFiltersChange: enableFiltering ? setColumnFilters : undefined,
    onGlobalFilterChange: enableFiltering ? setGlobalFilter : undefined,
    enableSorting,
    state: {
      sorting: enableSorting ? sorting : [],
      columnFilters: enableFiltering ? columnFilters : [],
      globalFilter: enableFiltering ? globalFilter : undefined,
      columnVisibility,
    },
  })

  const showToolbar = enableFiltering
  const filterValue = filterColumn
    ? ((table.getColumn(filterColumn)?.getFilterValue() as string) ?? "")
    : globalFilter

  const toolbar = showToolbar ? (
    <Input
      placeholder={filterPlaceholder}
      value={filterValue}
      onChange={(event) => {
        if (filterColumn) {
          table.getColumn(filterColumn)?.setFilterValue(event.target.value)
        } else {
          setGlobalFilter(event.target.value)
        }
      }}
      aria-label={filterPlaceholder}
      className="max-w-sm"
    />
  ) : null

  if (useCards) {
    const rows = table.getRowModel().rows
    return (
      <div className={cn("space-y-4", className)}>
        {toolbar}
        {rows.length ? (
          <ul className="space-y-3">
            {rows.map((row) => {
              const cells = row.getAllCells().filter((cell) => {
                const def = cell.column.columnDef
                return !def.meta?.cardHidden
              })
              const primary = cells.find(
                (cell) => cell.column.columnDef.meta?.cardPrimary
              )
              const rest = cells.filter((cell) => cell !== primary)
              return (
                <li
                  key={row.id}
                  className="space-y-2 rounded-lg border bg-card p-4"
                >
                  {primary ? (
                    <div className="font-medium">
                      {flexRender(
                        primary.column.columnDef.cell,
                        primary.getContext()
                      )}
                    </div>
                  ) : null}
                  {rest.map((cell, index) => (
                    <div key={cell.id} className="min-w-0 space-y-0.5 text-sm">
                      <span className="text-xs text-muted-foreground">
                        {columnLabel(cell.column.columnDef, index)}
                      </span>
                      <div className="break-all">
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </div>
                    </div>
                  ))}
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {emptyMessage}
          </p>
        )}
      </div>
    )
  }

  return (
    <div className={cn("space-y-4", className)}>
      {toolbar}
      <div className="rounded-md border">
        <Table
          className={
            stickyFirstColumn
              ? "[&_td:first-child]:sticky [&_td:first-child]:left-0 [&_td:first-child]:z-10 [&_td:first-child]:bg-background [&_th:first-child]:sticky [&_th:first-child]:left-0 [&_th:first-child]:z-10 [&_th:first-child]:bg-muted"
              : undefined
          }
        >
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className="hover:bg-transparent">
                {headerGroup.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    colSpan={header.colSpan}
                    className={cn(
                      densityHeadClass[density],
                      header.column.columnDef.meta?.headerClassName,
                      header.column.columnDef.meta?.hideOnMobile &&
                        "hidden md:table-cell"
                    )}
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={cn(
                        densityCellClass[density],
                        cell.column.columnDef.meta?.cellClassName,
                        cell.column.columnDef.meta?.hideOnMobile &&
                          "hidden md:table-cell"
                      )}
                    >
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow className="hover:bg-transparent">
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center text-muted-foreground"
                >
                  {emptyMessage}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
