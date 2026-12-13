import type { ReactNode } from "react";

export function DashboardWidgetState({
  failed,
  empty = false,
  emptyMessage = "",
  children,
}: {
  failed: boolean;
  empty?: boolean;
  emptyMessage?: string;
  children?: ReactNode;
}) {
  if (failed) {
    return (
      <p className="text-sm text-muted-foreground">
        Couldn&apos;t load this section right now.
      </p>
    );
  }

  if (empty) {
    return <p className="text-sm text-muted-foreground">{emptyMessage}</p>;
  }

  return <>{children}</>;
}
