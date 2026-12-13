"use client";

import { useMemo, useState, useEffect } from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { Download, LayoutGrid } from "lucide-react";
import { DataTable } from "@/components/ui/data-table";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { PeopleViewSelector } from "@/components/people-view-selector";
import { ColumnChooserDialog } from "@/components/column-chooser-dialog";
import { PageHeader } from "@/components/page-header";

interface SavedView {
  id: number;
  name: string;
  isDefault: boolean;
}

interface Employee {
  id: number;
  employeeNumber: string | null;
  name: string;
  email: string;
  jobTitle: string | null;
  department: string | null | undefined;
  location: string | null | undefined;
  hireDate: string | null;
  workPhone: string | null;
  payDisplay?: string | null;
  payUsdDisplay?: string | null;
}

interface PeopleDirectoryTableProps {
  employees: Employee[];
  views: SavedView[];
  initialColumns?: string[];
  canViewPay?: boolean;
  fxRateDate?: string | null;
  fxSource?: string | null;
}

const BASE_COLUMN_CONFIG: Record<
  string,
  {
    label: string;
    render: (emp: Employee) => string;
    hideOnMobile?: boolean;
    cardPrimary?: boolean;
  }
> = {
  employeeNumber: {
    label: "Employee #",
    render: (e) => e.employeeNumber || "-",
    hideOnMobile: true,
  },
  name: { label: "Name", render: (e) => e.name, cardPrimary: true },
  email: { label: "Email", render: (e) => e.email, hideOnMobile: true },
  jobTitle: { label: "Job Title", render: (e) => e.jobTitle || "-" },
  department: { label: "Department", render: (e) => e.department || "-" },
  location: { label: "Location", render: (e) => e.location || "-" },
  hireDate: {
    label: "Hire Date",
    render: (e) => e.hireDate || "-",
    hideOnMobile: true,
  },
  workPhone: {
    label: "Work Phone",
    render: (e) => e.workPhone || "-",
    hideOnMobile: true,
  },
};

const DEFAULT_COLUMNS = ["employeeNumber", "name", "email", "jobTitle", "department", "location"];

export function PeopleDirectoryTable({
  employees,
  views,
  initialColumns,
  canViewPay = false,
  fxRateDate = null,
  fxSource = null,
}: PeopleDirectoryTableProps) {
  const [showUsd, setShowUsd] = useState(false);
  const [selectedColumns, setSelectedColumns] = useState<string[]>(
    initialColumns ||
      (canViewPay ? [...DEFAULT_COLUMNS, "pay"] : DEFAULT_COLUMNS)
  );

  const COLUMN_CONFIG = useMemo<
    Record<
      string,
      {
        label: string;
        render: (emp: Employee) => string;
        hideOnMobile?: boolean;
        cardPrimary?: boolean;
      }
    >
  >(
    () => ({
      ...BASE_COLUMN_CONFIG,
      ...(canViewPay
        ? {
            pay: {
              label: showUsd ? "Pay (USD)" : "Pay",
              render: (e: Employee) =>
                showUsd
                  ? e.payUsdDisplay || e.payDisplay || "-"
                  : e.payDisplay || "-",
              hideOnMobile: true,
            },
          }
        : {}),
    }),
    [canViewPay, showUsd]
  );
  const AVAILABLE_COLUMNS = Object.keys(COLUMN_CONFIG).map((id) => ({
    id,
    label: COLUMN_CONFIG[id].label,
  }));

  useEffect(() => {
    const saved = localStorage.getItem("peopleDirectoryColumns");
    if (saved) {
      try {
        setSelectedColumns(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse saved columns:", e);
      }
    }
  }, []);

  const handleColumnsChange = (columns: string[]) => {
    setSelectedColumns(columns);
    localStorage.setItem("peopleDirectoryColumns", JSON.stringify(columns));
  };

  const columns = useMemo<ColumnDef<Employee>[]>(
    () =>
      selectedColumns
        .filter((col) => COLUMN_CONFIG[col])
        .map((col) => ({
          id: col,
          accessorFn: (emp) => COLUMN_CONFIG[col].render(emp),
          header: COLUMN_CONFIG[col].label,
          meta: {
            hideOnMobile: COLUMN_CONFIG[col].hideOnMobile,
            cardPrimary: COLUMN_CONFIG[col].cardPrimary,
            cardLabel: COLUMN_CONFIG[col].label,
          },
          cell: ({ row }) => {
            const value = COLUMN_CONFIG[col].render(row.original);
            if (col === "name") {
              return (
                <Link
                  href={`/people/${row.original.id}`}
                  className="font-medium hover:underline"
                >
                  {value}
                </Link>
              );
            }
            return value || "-";
          },
        })),
    [selectedColumns, COLUMN_CONFIG]
  );

  const rateLabel = fxRateDate
    ? `Bank of Canada rate as of ${fxRateDate}${fxSource ? ` (${fxSource})` : ""}`
    : "No Bank of Canada USD rate on file";

  return (
    <div className="space-y-6">
      <PageHeader
        title="People Directory"
        description={`${employees.length} active employees`}
        toolbar={
          <>
            <PeopleViewSelector views={views} />
            <ColumnChooserDialog
              availableColumns={AVAILABLE_COLUMNS}
              selectedColumns={selectedColumns}
              onColumnsChange={handleColumnsChange}
            />
          </>
        }
        actions={[
          { label: "Grid View", href: "/people", icon: <LayoutGrid /> },
          {
            label: "Export CSV",
            href: "/api/reports/export?type=employees",
            icon: <Download />,
          },
        ]}
      />
      {canViewPay ? (
        <div className="flex flex-wrap items-center gap-3">
          <Switch id="usd-toggle" checked={showUsd} onCheckedChange={setShowUsd} />
          <Label htmlFor="usd-toggle">Show USD equivalent</Label>
          {showUsd ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <p className="text-xs text-muted-foreground">{rateLabel}</p>
              </TooltipTrigger>
              <TooltipContent>{rateLabel}</TooltipContent>
            </Tooltip>
          ) : null}
        </div>
      ) : null}

      <DataTable
        columns={columns}
        data={employees}
        density="comfortable"
        getRowId={(emp) => String(emp.id)}
        emptyMessage="No employees to show."
      />
    </div>
  );
}
