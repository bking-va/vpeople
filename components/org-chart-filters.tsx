"use client";

import { useMemo, useState } from "react";
import { OrgChartTree } from "@/components/org-chart-tree";
import {
  buildOrgChart,
  filterOrgEmployees,
  type OrgChartEmployee,
} from "@/lib/org-chart";
import { FiltersSheet } from "@/components/filters-sheet";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Option = { id: number; name: string };

export function OrgChartExplorer({
  people,
  departments,
  locations,
  divisions,
}: {
  people: OrgChartEmployee[];
  departments: Option[];
  locations: Option[];
  divisions: Option[];
}) {
  const [departmentId, setDepartmentId] = useState<string>("all");
  const [locationId, setLocationId] = useState<string>("all");
  const [divisionId, setDivisionId] = useState<string>("all");

  const forest = useMemo(() => {
    const filtered = filterOrgEmployees(people, {
      departmentId: departmentId === "all" ? null : Number(departmentId),
      locationId: locationId === "all" ? null : Number(locationId),
      divisionId: divisionId === "all" ? null : Number(divisionId),
    });
    return buildOrgChart(filtered);
  }, [people, departmentId, locationId, divisionId]);

  return (
    <div className="space-y-4">
      <FiltersSheet title="Org chart filters">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="space-y-1">
            <Label>Department</Label>
            <Select value={departmentId} onValueChange={setDepartmentId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All departments</SelectItem>
                {departments.map((row) => (
                  <SelectItem key={row.id} value={String(row.id)}>
                    {row.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Location</Label>
            <Select value={locationId} onValueChange={setLocationId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All locations</SelectItem>
                {locations.map((row) => (
                  <SelectItem key={row.id} value={String(row.id)}>
                    {row.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Division</Label>
            <Select value={divisionId} onValueChange={setDivisionId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All divisions</SelectItem>
                {divisions.map((row) => (
                  <SelectItem key={row.id} value={String(row.id)}>
                    {row.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </FiltersSheet>
      <OrgChartTree forest={forest} />
    </div>
  );
}
