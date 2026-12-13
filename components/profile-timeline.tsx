import { formatDate } from "@/lib/utils";
import type { TimelineEvent } from "@/lib/timeline";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

const KIND_LABEL: Record<TimelineEvent["kind"], string> = {
  hire: "Hire",
  job: "Job",
  status: "Status",
  compensation: "Compensation",
  document: "Document",
  task: "Task",
  signature: "Signature",
  profile_change: "Profile",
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
        {events.map((event, index) => (
          <div key={event.id}>
            {index > 0 ? <Separator className="mb-4" /> : null}
            <div className="border-l-2 border-primary pl-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                <Badge variant="outline" className="mr-2 align-middle">
                  {KIND_LABEL[event.kind]}
                </Badge>
                {formatDate(event.date)}
              </p>
              <p className="font-medium mt-1">{event.title}</p>
              {event.detail ? (
                <p className="text-sm text-muted-foreground">{event.detail}</p>
              ) : null}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
