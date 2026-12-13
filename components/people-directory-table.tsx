"use client";

import { useMemo, useState, useEffect } from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { Download, LayoutGrid } from "lucide-react";
import { Button } from "@/components/ui/button";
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

const BASE_COLUMN_CONFIG: Record<string, { label: string; render: (emp: Employee) => string }> = {
  employeeNumber: { label: "Employee #", render: (e) => e.employeeNumber || "-" },
  name: { label: "Name", render: (e) => e.name },
  email: { label: "Email", render: (e) => e.email },
  jobTitle: { label: "Job Title", render: (e) => e.jobTitle || "-" },
  department: { label: "Department", render: (e) => e.department || "-" },
  location: { label: "Location", render: (e) => e.location || "-" },
  hireDate: { label: "Hire Date", render: (e) => e.hireDate || "-" },
  workPhone: { label: "Work Phone", render: (e) => e.workPhone || "-" },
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
    Record<string, { label: string; render: (emp: Employee) => string }>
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">People Directory</h1>
          <p className="text-muted-foreground">
            {employees.length} active employees
          </p>
        </div>
        <div className="flex gap-2">
          <PeopleViewSelector views={views} />
          <ColumnChooserDialog
            availableColumns={AVAILABLE_COLUMNS}
            selectedColumns={selectedColumns}
            onColumnsChange={handleColumnsChange}
          />
          <Link href="/people">
            <Button variant="outline">
              <LayoutGrid className="mr-2 h-4 w-4" />
              Grid View
            </Button>
          </Link>
          <Link href="/api/reports/export?type=employees">
            <Button variant="outline">
              <Download className="mr-2 h-4 w-4" />
              Export CSV
            </Button>
          </Link>
        </div>
      </div>
      {canViewPay ? (
        <div className="flex items-center gap-3">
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
