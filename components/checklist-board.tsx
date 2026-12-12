"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  TRACK_LABELS,
  offboardingKindForViewer,
  offboardingTaskDisplayTitle,
  type ChecklistBoardRow,
  type ChecklistTrack,
} from "@/lib/checklist-match";

function trackLabel(track: string | null): string {
  if (track && track in TRACK_LABELS) {
    return TRACK_LABELS[track as ChecklistTrack];
  }
  return "Untracked";
}

export function ChecklistBoard({
  rows,
  canViewTerminationDetails = false,
}: {
  rows: ChecklistBoardRow[];
  canViewTerminationDetails?: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState<number | null>(null);

  const markDone = async (taskId: number) => {
    setPending(taskId);
    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "completed" }),
      });
      if (!response.ok) {
        throw new Error("Could not mark done");
      }
      router.refresh();
    } catch {
      alert("Could not mark the task done.");
    } finally {
      setPending(null);
    }
  };

  if (rows.length === 0) {
    return (
      <p className="text-muted-foreground">
        No active onboarding or offboarding checklists.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {rows.map((row) => (
        <Card key={`${row.employeeId}-${row.kind}`}>
          <CardHeader className="flex flex-row items-start justify-between space-y-0">
            <div>
              <CardTitle className="text-lg">
                <Link href={`/people/${row.employeeId}`} className="hover:underline">
                  {row.employeeName}
                </Link>
              </CardTitle>
              <div className="flex flex-wrap gap-2 mt-2">
                <Badge variant="outline">{row.kind}</Badge>
                {row.region ? <Badge variant="secondary">{row.region}</Badge> : null}
                {offboardingKindForViewer({
                  offboardingKind: row.offboardingKind,
                  canViewTerminationDetails,
                }) ? (
                  <Badge variant="secondary">
                    {offboardingKindForViewer({
                      offboardingKind: row.offboardingKind,
                      canViewTerminationDetails,
                    })}
                  </Badge>
                ) : null}
                {row.overdue > 0 ? (
                  <Badge variant="destructive">{row.overdue} overdue</Badge>
                ) : null}
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              {row.completed}/{row.total} · {row.percent}%
            </p>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Task</TableHead>
                  <TableHead>Track</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {row.tasks.map((task) => (
                  <TableRow key={task.id}>
                    <TableCell>
                      <p className="font-medium">
                        {offboardingTaskDisplayTitle({
                          title: task.title,
                          offboardingKind: task.offboardingKind,
                          canViewTerminationDetails,
                        })}
                      </p>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {trackLabel(task.track)}
                      {task.dueDate ? ` · due ${task.dueDate}` : ""}
                    </TableCell>
                    <TableCell className="text-right">
                      {task.status === "completed" ? (
                        <Badge>Done</Badge>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={pending === task.id}
                          onClick={() => markDone(task.id)}
                        >
                          Mark done
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
