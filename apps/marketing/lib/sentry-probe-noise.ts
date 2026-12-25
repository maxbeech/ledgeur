/**
 * Server-side Sentry noise: errors Next.js raises while refusing a scanner.
 *
 * ⚠️ GENERATED. The canonical copy is
 * `ProductFactory/_services/sentry-probe-noise/sentry-probe-noise.ts`; edit it
 * there and re-run `node _services/sentry-probe-noise/install.mjs --write <product>`.
 *
 * Scanners POST to any URL with made-up Server Action headers, a half-formed
 * multipart body or the CVE-2025-29927 exploit header. Next.js refuses the
 * request, then `onRequestError` reports the refusal as if it were our crash.
 *
 * Anyone can send those headers, so a header alone drops nothing. All of these
 * must hold: the message is one of Next.js's own refusals; the request shows it
 * came from no page of ours; it was a page render or action, never a route
 * handler; and the code that threw is not ours. A real error raised on a probe
 * request still reports.
 *
 * Wire-up: `beforeSend: dropProbeNoise(scrubEvent)`. It must run before the
 * scrubber, which may remove the headers it reads.
 */

/** Real Server Action ids are long hex hashes; a probe sends a word like `cachefn`. */
const REAL_ACTION_ID = /^[0-9a-f]{32,128}$/i;

/** Next.js's own words for turning a request away. Whole messages or fixed openings only. */
const REFUSALS: RegExp[] = [
  /^Failed to find Server Action\b/,
  /^Failed to parse body as FormData\.?$/,
  /^Invalid Server Actions request\.?$/,
  /^The router state header was sent but could not be parsed\.?$/,
];
const RSC_REFUSAL = /^Invariant: Expected RSC response, got /;

/** Files that are the framework's or Node's: its packages, and the chunks Turbopack names after them. */
const NOT_OUR_FILE = /node_modules|^node:|next[/_]dist|next-server/;

type Frame = { filename?: unknown; in_app?: unknown };

export type ProbeCandidate = {
  message?: unknown;
  exception?: { values?: Array<{ value?: unknown; stacktrace?: { frames?: Frame[] } }> };
  request?: { method?: string; headers?: unknown };
  contexts?: { nextjs?: { route_type?: unknown } } & Record<string, unknown>;
};

/** Is the innermost in-app frame (Sentry lists the throwing frame last) in code we wrote? */
function thrownByOurCode(frames: Frame[]): boolean {
  const top = [...frames].reverse().find((f) => f.in_app !== false && typeof f.filename === "string");
  return top !== undefined && !NOT_OUR_FILE.test(top.filename as string);
}

function header(event: ProbeCandidate, name: string): string | undefined {
  const headers = event.request?.headers;
  if (typeof headers !== "object" || headers === null) return undefined;
  for (const [key, value] of Object.entries(headers as Record<string, unknown>)) {
    if (key.toLowerCase() !== name) continue;
    const first = Array.isArray(value) ? value[0] : value;
    return typeof first === "string" ? first : "";
  }
  return undefined;
}

/** True when the event is Next.js refusing a scanner, and nothing else. */
export function isProbeNoise(event: ProbeCandidate): boolean {
  const route = event.contexts?.nextjs?.route_type;
  if (route !== "render" && route !== "action") return false;

  const values = event.exception?.values ?? [];
  if (values.some((v) => thrownByOurCode(v.stacktrace?.frames ?? []))) return false;
  const messages = (values.length > 0 ? values.map((v) => v.value) : [event.message]).map((m) =>
    typeof m === "string" ? m : "",
  );
  const asksForRsc = /text\/x-component/i.test(`${header(event, "accept") ?? ""} ${header(event, "content-type") ?? ""}`);
  const refused = (m: string) => REFUSALS.some((p) => p.test(m)) || RSC_REFUSAL.test(m);
  if (!messages.every(refused)) return false;

  if (header(event, "x-middleware-subrequest") !== undefined) return true;
  const action = header(event, "next-action")?.trim();
  if (action !== undefined) return !REAL_ACTION_ID.test(action);
  // No action id at all on a POST: a client running our pages always names the action.
  if (event.request?.method?.toUpperCase() !== "POST") return false;
  return messages.every((m) => !RSC_REFUSAL.test(m) || asksForRsc);
}

/** Wraps a `beforeSend` so scanner noise is dropped before anything else sees it. */
export function dropProbeNoise<E extends ProbeCandidate, A extends unknown[], R>(
  next: (event: E, ...rest: A) => R,
): (event: E, ...rest: A) => R | null {
  return (event, ...rest) => (isProbeNoise(event) ? null : next(event, ...rest));
}
