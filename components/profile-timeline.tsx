import { formatDate } from "@/lib/utils";
import type { TimelineEvent } from "@/lib/timeline";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const KIND_LABEL: Record<TimelineEvent["kind"], string> = {
  hire: "Hire",
  job: "Job",
  status: "Status",
  compensation: "Compensation",
  document: "Document",
  task: "Task",
  signature: "Signature",
};

export function ProfileTimeline({ events }: { events: TimelineEvent[] }) {
  if (events.length === 0) {
    return <p className="text-sm text-muted-foreground">No timeline events yet.</p>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Timeline</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {events.map((event) => (
          <div key={event.id} className="border-l-2 border-primary pl-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              {KIND_LABEL[event.kind]} · {formatDate(event.date)}
            </p>
            <p className="font-medium">{event.title}</p>
            {event.detail ? (
              <p className="text-sm text-muted-foreground">{event.detail}</p>
            ) : null}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
