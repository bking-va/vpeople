export type DashboardWidgetResult<T> = {
  data: T;
  failed: boolean;
};

export async function loadDashboardWidget<T>(
  name: string,
  load: () => Promise<T>,
  fallback: T,
  log: (message: string, error: unknown) => void = console.error
): Promise<DashboardWidgetResult<T>> {
  try {
    return { data: await load(), failed: false };
  } catch (error) {
    log(`[dashboard widget:${name}] failed`, error);
    return { data: fallback, failed: true };
  }
}
