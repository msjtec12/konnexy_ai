export function reportClientError(error: unknown, context: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  console.error("[Konnexy Client Error]", {
    route: window.location.pathname,
    ...context,
    error: error instanceof Error ? { name: error.name, message: error.message } : String(error),
  });
}
