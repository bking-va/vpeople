"use client";

import { useMemo, type ReactNode } from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/ui/data-table";
import { FxRatesFootnote, PayAmount } from "@/components/pay-amount";
import type { FxRateMap } from "@/lib/fx";
import type { PayGroupRow } from "@/lib/reports/standard";

type TwoColumnRow = {
  id: string;
  label: string;
  value?: string;
  valueNode?: ReactNode;
  href?: string;
};

export function TwoColumnTable({
  rows,
  keyHeader,
  valueHeader,
  emptyMessage,
}: {
  rows: TwoColumnRow[];
  keyHeader: string;
  valueHeader: string;
  emptyMessage?: string;
}) {
  const columns = useMemo<ColumnDef<TwoColumnRow>[]>(
    () => [
      {
        accessorKey: "label",
        header: keyHeader,
        cell: ({ row }) =>
          row.original.href ? (
            <Link href={row.original.href} className="text-primary hover:underline">
              {row.original.label}
            </Link>
          ) : (
            row.original.label
          ),
      },
      {
        id: "value",
        header: valueHeader,
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {row.original.valueNode ?? row.original.value}
          </span>
        ),
      },
    ],
    [keyHeader, valueHeader]
  );

  return (
    <DataTable
      columns={columns}
      data={rows}
      getRowId={(row) => row.id}
      emptyMessage={emptyMessage}
    />
  );
}

export function PeopleByMonthTable({
  rows,
}: {
  rows: Array<{ month: string; headcount: number; hires: number; terminations: number }>;
}) {
  const columns = useMemo<ColumnDef<(typeof rows)[number]>[]>(
    () => [
      { accessorKey: "month", header: "Month" },
      { accessorKey: "headcount", header: "Headcount" },
      { accessorKey: "hires", header: "Hired" },
      { accessorKey: "terminations", header: "Left" },
    ],
    []
  );

  return (
    <DataTable
      columns={columns}
      data={rows}
      getRowId={(row) => row.month}
    />
  );
}

export function PayGroupTable({
  rows,
  rates,
  visible,
}: {
  rows: PayGroupRow[];
  rates: FxRateMap;
  visible: boolean;
}) {
  const columns = useMemo<ColumnDef<PayGroupRow>[]>(
    () => [
      { accessorKey: "group", header: "Group" },
      { accessorKey: "count", header: "Count" },
      {
        id: "avg",
        header: "Avg",
        cell: ({ row }) => (
          <PayAmount
            amount={row.original.avgPay}
            currency={row.original.currency}
            visible={visible}
            rates={rates}
          />
        ),
      },
      {
        id: "min",
        header: "Min",
        cell: ({ row }) => (
          <PayAmount
            amount={row.original.minPay}
            currency={row.original.currency}
            visible={visible}
            rates={rates}
          />
        ),
      },
      {
        id: "max",
        header: "Max",
        cell: ({ row }) => (
          <PayAmount
            amount={row.original.maxPay}
            currency={row.original.currency}
            visible={visible}
            rates={rates}
          />
        ),
      },
    ],
    [rates, visible]
  );

  return (
    <div className="space-y-2">
      <DataTable columns={columns} data={rows} getRowId={(row) => row.group} />
      <FxRatesFootnote rates={rates} />
    </div>
  );
}

export function PreviewDataTable({
  columns,
  rows,
}: {
  columns: Array<{ id: string; label: string }>;
  rows: Array<Record<string, string>>;
}) {
  const tableColumns = useMemo<ColumnDef<Record<string, string>>[]>(
    () =>
      columns.map((column) => ({
        id: column.id,
        accessorFn: (row) => row[column.id] || "-",
        header: column.label,
      })),
    [columns]
  );

  return (
    <DataTable
      columns={tableColumns}
      data={rows}
      getRowId={(_, index) => String(index)}
    />
  );
}
