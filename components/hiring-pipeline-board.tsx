"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export type PipelineBoardStage = { id: number; label: string };
export type PipelineBoardCandidate = {
  id: number;
  firstName: string;
  lastName: string;
  jobTitle: string | null;
  pipelineStageId: number | null;
  stage: string;
};

export function HiringPipelineBoard({
  stages,
  candidates,
}: {
  stages: PipelineBoardStage[];
  candidates: PipelineBoardCandidate[];
}) {
  const router = useRouter();
  const [items, setItems] = useState(candidates);

  const onDrop = async (candidateId: number, stageId: number) => {
    const previous = items;
    setItems((current) =>
      current.map((row) =>
        row.id === candidateId ? { ...row, pipelineStageId: stageId } : row
      )
    );
    const response = await fetch(`/api/hiring/candidates/${candidateId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pipelineStageId: stageId }),
    });
    if (!response.ok) {
      setItems(previous);
      alert("Could not move the candidate.");
      return;
    }
    router.refresh();
  };

  return (
    <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 touch-pan-x">
      {stages.map((stage) => {
        const column = items.filter((row) => row.pipelineStageId === stage.id);
        return (
          <Card
            key={stage.id}
            className="w-[min(280px,85vw)] shrink-0 snap-start md:min-w-[220px] md:flex-1 md:w-auto"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              const id = Number(event.dataTransfer.getData("text/candidate-id"));
              if (Number.isFinite(id)) void onDrop(id, stage.id);
            }}
          >
            <CardHeader className="py-3">
              <CardTitle className="text-sm">{stage.label}</CardTitle>
              <p className="text-xs text-muted-foreground">{column.length}</p>
            </CardHeader>
            <CardContent className="space-y-2">
              {column.map((candidate) => (
                <div
                  key={candidate.id}
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.setData(
                      "text/candidate-id",
                      String(candidate.id)
                    );
                  }}
                  className="rounded border bg-background p-2 text-sm cursor-grab"
                >
                  <Link href={`/hiring/candidates/${candidate.id}`} className="font-medium hover:underline">
                    {candidate.firstName} {candidate.lastName}
                  </Link>
                  {candidate.jobTitle ? (
                    <p className="text-xs text-muted-foreground">{candidate.jobTitle}</p>
                  ) : null}
                </div>
              ))}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
