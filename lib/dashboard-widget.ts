import { redactSecrets } from "./deploy-migrations";

export type DashboardWidgetResult<T> = {
  data: T;
  failed: boolean;
};

export type TodoWidgetPresentation = {
  failed: boolean;
  empty: boolean;
  showPartialFailure: boolean;
};

export function todoWidgetPresentation(input: {
  hasItems: boolean;
  tasksFailed: boolean;
  approvalsFailed: boolean;
  timesheetsFailed: boolean;
  signaturesFailed: boolean;
}): TodoWidgetPresentation {
  const anyFailed =
    input.tasksFailed ||
    input.approvalsFailed ||
    input.timesheetsFailed ||
    input.signaturesFailed;
  return {
    failed: anyFailed && !input.hasItems,
    empty: !anyFailed && !input.hasItems,
    showPartialFailure: anyFailed && input.hasItems,
  };
}

export async function loadDashboardWidget<T>(
  name: string,
  load: () => Promise<T>,
  fallback: T,
  log: (message: string, error: unknown) => void = console.error
): Promise<DashboardWidgetResult<T>> {
  try {
    return { data: await load(), failed: false };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    log(`[dashboard widget:${name}] failed`, redactSecrets(message));
    return { data: fallback, failed: true };
  }
}
