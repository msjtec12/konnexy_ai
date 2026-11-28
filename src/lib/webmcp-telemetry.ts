const MAX_DURATION_MS = 86_400_000;

export async function runWebMCPTool<T>(
  staticToolName: string,
  operation: () => T | Promise<T>,
): Promise<T> {
  let started: number | undefined;
  try {
    started = performance.now();
  } catch {
    // Clock unavailable; duration remains zero.
  }

  try {
    return await operation();
  } finally {
    if (started !== undefined && import.meta.env.DEV) {
      try {
        const elapsed = Math.min(MAX_DURATION_MS, Math.max(0, performance.now() - started));
        if (Number.isFinite(elapsed)) {
          console.debug(`[WebMCP] ${staticToolName} (${elapsed.toFixed(1)}ms)`);
        }
      } catch {
        // Telemetry must never interfere with tool results.
      }
    }
  }
}
