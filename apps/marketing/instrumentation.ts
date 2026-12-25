import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") await import("./sentry.server.config");
  if (process.env.NEXT_RUNTIME === "edge") await import("./sentry.edge.config");
}

// Scanner refusals are dropped in beforeSend (lib/sentry-options.ts).
export const onRequestError = Sentry.captureRequestError;
