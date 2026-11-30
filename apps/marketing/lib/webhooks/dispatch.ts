// The webhook dispatcher: turns due outbox rows into deliveries, and sends the
// deliveries that are due. Run once a minute by a Helm7 scheduled job calling
// app/api/cron/webhooks. All the decisions (what event, who gets it, when to
// retry) are pure functions in @ledgeur/core/api; this file is the I/O.
//
// Runs with the service role: the webhook tables have no RLS policies.

import type { SupabaseClient } from "@supabase/supabase-js";
import { lookup as dnsLookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import { isIP } from "node:net";
import {
  decideEvent, isPrivateAddress, normaliseHost, retryDelaySeconds, subscribersFor, webhookHeaders, webhookTargetBlocked,
  type ApiEvent, type ApiMeetingRow, type MeetingEventState, type OutboxRow,
} from "@ledgeur/core";

export interface DispatchDeps {
  admin: SupabaseClient;
  /** Sends the request to an address we already validated. Default: node https pinned to that address. */
  send?: SendFn;
  /** Resolves a hostname to all its addresses. Default: dns.lookup(host, { all: true }). */
  lookup?: (host: string) => Promise<{ address: string }[]>;
  now?: () => number;
  /** Allow http/localhost/private targets. Development only. */
  allowLocalTargets?: boolean;
  /** Stop starting new attempts this long into a run. Default 45s. */
  runBudgetMs?: number;
  /** Per-attempt timeout. */
  timeoutMs?: number;
  /** Base wait between outbox-claim retries after a transport failure. Default 500ms. */
  claimRetryMs?: number;
  report?: (e: unknown, scope: string) => void;
}

export interface DispatchResult {
  events: number;
  deliveries_created: number;
  attempted: number;
  delivered: number;
  retrying: number;
  failed: number;
  /** Claimed but handed back because the run ran out of time. */
  deferred: number;
}

type Row = Record<string, unknown>;
const PAID = ["team", "company"];
const CONCURRENCY = 8;
const DELIVERY_BATCH = 50;
const OUTBOX_BATCH = 100;
const CLAIM_ATTEMPTS = 3;
const CLAIM_RETRY_MS = 500;
const RUN_BUDGET_MS = 45_000;
const MEETING_COLS = "id,title,status,started_at,ended_at,lang,updated_at,deleted_at,owner_id,org_id,visibility";

export async function runDispatch(deps: DispatchDeps): Promise<DispatchResult> {
  const result: DispatchResult = { events: 0, deliveries_created: 0, attempted: 0, delivered: 0, retrying: 0, failed: 0, deferred: 0 };
  await createDeliveries(deps, result);
  await sendDeliveries(deps, result);
  // Housekeeping: keep a month of finished deliveries.
  const cutoff = new Date((deps.now?.() ?? Date.now()) - 30 * 86_400_000).toISOString();
  await deps.admin.from("webhook_deliveries").delete().neq("status", "pending").lt("created_at", cutoff);
  return result;
}

/**
 * Claims a batch of due outbox rows. A transport failure (the request never got
 * an answer from Postgres: supabase-js reports it as "TypeError: fetch failed"
 * with an empty code) is retried, since nothing was claimed. A database error
 * (a PostgREST code) is returned at once. See incident 164684014.
 */
async function claimOutbox(admin: SupabaseClient, retryMs: number) {
  for (let attempt = 1; ; attempt++) {
    const claimed = await admin.rpc("webhook_claim_outbox", { p_limit: OUTBOX_BATCH });
    const transport = !!claimed.error && !claimed.error.code;
    if (!transport || attempt >= CLAIM_ATTEMPTS) return claimed;
    await new Promise((resolve) => setTimeout(resolve, retryMs * attempt));
  }
}

async function createDeliveries({ admin, now = Date.now, report, claimRetryMs = CLAIM_RETRY_MS }: DispatchDeps, result: DispatchResult) {
  const claimed = await claimOutbox(admin, claimRetryMs);
  if (claimed.error) throw new Error(`claim outbox: ${claimed.error.message}`);
  const rows = (claimed.data ?? []) as (OutboxRow & { owner_id: string | null; org_id: string | null; visibility: string | null; snapshot: ApiMeetingRow | null })[];

  for (const row of rows) {
    try {
      const { data: meeting } = await admin.from("meetings").select(MEETING_COLS).eq("id", row.meeting_id).maybeSingle();
      const m = meeting as (ApiMeetingRow & { owner_id: string; org_id: string; visibility: string }) | null;
      const { data: st } = await admin.from("webhook_meeting_state").select("completed_at,deleted_notified_at").eq("meeting_id", row.meeting_id).maybeSingle();
      const state = (st as MeetingEventState | null) ?? null;

      const decision = decideEvent(row.kind, m, row.snapshot, state, now());
      if (!decision) continue;

      // Record the milestone whether or not anyone is subscribed, so a webhook
      // created later still sees "updated" for a meeting that already completed.
      const patch: Row = { meeting_id: row.meeting_id };
      if (decision.type === "meeting.deleted") patch.deleted_notified_at = new Date(now()).toISOString();
      else {
        patch.deleted_notified_at = null;
        if (decision.type === "meeting.completed") patch.completed_at = new Date(now()).toISOString();
      }
      await admin.from("webhook_meeting_state").upsert(patch);

      const who = m ?? { owner_id: row.owner_id, org_id: row.org_id, visibility: row.visibility };
      if (!who.owner_id) continue;
      const { data: subRows } = await admin.from("webhook_subscriptions").select("id,user_id,events").contains("events", [decision.type]);
      const subs = (subRows ?? []) as { id: string; user_id: string; events: string[] }[];
      if (subs.length === 0) continue;

      let members = new Set<string>();
      if (who.visibility === "org" && who.org_id) {
        const { data } = await admin.from("org_members").select("user_id").eq("org_id", who.org_id);
        members = new Set(((data ?? []) as { user_id: string }[]).map((r) => r.user_id));
      }
      let targets = subscribersFor(decision.type, { owner_id: who.owner_id, visibility: who.visibility ?? "private" }, subs, members);
      if (targets.length === 0) continue;

      // A lapsed plan stops deliveries, the way it stops the API.
      const { data: paidRows } = await admin.from("org_members").select("user_id, orgs!inner(plan)")
        .in("user_id", [...new Set(targets.map((t) => t.user_id))]).in("orgs.plan", PAID);
      const paid = new Set(((paidRows ?? []) as { user_id: string }[]).map((r) => r.user_id));
      targets = targets.filter((t) => paid.has(t.user_id));

      for (const t of targets) {
        const id = crypto.randomUUID();
        const payload: ApiEvent = {
          id, type: decision.type, created_at: new Date(now()).toISOString(),
          data: { meeting_id: row.meeting_id, meeting: decision.meeting },
        };
        const { error } = await admin.from("webhook_deliveries").insert({
          id, subscription_id: t.id, event_type: decision.type, meeting_id: row.meeting_id, payload,
        });
        if (error) throw new Error(`insert delivery: ${error.message}`);
        result.deliveries_created++;
      }
      result.events++;
    } catch (e) {
      report?.(e, "webhooks.create");
    }
  }
}

async function sendDeliveries(deps: DispatchDeps, result: DispatchResult) {
  const { admin, now = Date.now, report } = deps;
  const claimed = await admin.rpc("webhook_claim_deliveries", { p_limit: DELIVERY_BATCH });
  if (claimed.error) throw new Error(`claim deliveries: ${claimed.error.message}`);
  const deliveries = (claimed.data ?? []) as Row[];
  if (deliveries.length === 0) return;

  const ids = [...new Set(deliveries.map((d) => d.subscription_id as string))];
  const { data: subRows } = await admin.from("webhook_subscriptions").select("id,url,secret").in("id", ids);
  const subs = new Map(((subRows ?? []) as { id: string; url: string; secret: string }[]).map((s) => [s.id, s]));

  // Bounded: at most CONCURRENCY attempts in flight, each hard-capped by the
  // attempt deadline, and no new attempt starts after the run budget. With a
  // 10s target timeout and 50 claimed rows that is at worst a minute or so, so
  // a run cannot overlap the next one for long, and a slow or hanging target
  // delays only its own lane. Deliveries not reached are released immediately.
  const startedAt = Date.now();
  const budget = deps.runBudgetMs ?? RUN_BUDGET_MS;
  const queue = [...deliveries];

  const record = async (d: Row, sub: { id: string }, outcome: { ok: boolean; code: number | null; error?: string }) => {
    const attempts = (d.attempts as number) + 1;
    const at = new Date(now()).toISOString();
    try {
      if (outcome.ok) {
        result.delivered++;
        await admin.from("webhook_deliveries").update({ status: "delivered", attempts, delivered_at: at, last_status_code: outcome.code, last_error: null }).eq("id", d.id);
        await admin.from("webhook_subscriptions").update({ last_delivery_at: at, last_status: "delivered", last_status_code: outcome.code }).eq("id", sub.id);
      } else {
        const delay = retryDelaySeconds(attempts);
        const status = delay === null ? "failed" : "pending";
        if (delay === null) result.failed++; else result.retrying++;
        await admin.from("webhook_deliveries").update({
          status, attempts, last_status_code: outcome.code, last_error: outcome.error?.slice(0, 200) ?? null,
          next_attempt_at: new Date(now() + (delay ?? 0) * 1000).toISOString(),
        }).eq("id", d.id);
        await admin.from("webhook_subscriptions").update({
          last_delivery_at: at, last_status: delay === null ? "failed" : "retrying", last_status_code: outcome.code,
        }).eq("id", sub.id);
      }
    } catch (e) {
      report?.(e, "webhooks.record");
    }
  };

  const worker = async () => {
    for (let d = queue.shift(); d; d = queue.shift()) {
      if (Date.now() - startedAt > budget) {
        // Out of time: hand it back for the next run rather than hold the lease.
        await admin.from("webhook_deliveries").update({ next_attempt_at: new Date(now()).toISOString() }).eq("id", d.id);
        result.deferred++;
        continue;
      }
      const sub = subs.get(d.subscription_id as string);
      if (!sub) continue; // deleted meanwhile; the cascade removes the delivery
      result.attempted++;
      await record(d, sub, await attempt(deps, sub, d));
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, worker));
}

export type SendFn = (req: {
  url: string; headers: Record<string, string>; body: string; address: string; timeoutMs: number;
}) => Promise<{ status: number }>;

/**
 * POST to `url`, but connect to `address` (already checked) rather than letting
 * the socket resolve the name again, which is what closes the DNS rebinding gap.
 * The URL's hostname is still used for SNI and certificate verification.
 *
 * Bounded on every axis: one hard deadline covers connect, TLS, sending and the
 * response headers (the socket's own `timeout` is only an idle timer, which a
 * target that drips a byte every few seconds defeats); the response body is
 * never read, the socket is destroyed as soon as the status line arrives; and
 * redirects are not followed.
 */
export const pinnedSend: SendFn = ({ url, headers, body, address, timeoutMs }) =>
  new Promise((resolve, reject) => {
    const u = new URL(url);
    const mod = u.protocol === "https:" ? https : http;
    let settled = false;
    const finish = (fn: () => void) => { if (!settled) { settled = true; clearTimeout(timer); fn(); } };
    const req = mod.request(
      {
        method: "POST", hostname: u.hostname.replace(/^\[|\]$/g, ""), port: u.port || undefined, path: `${u.pathname}${u.search}`,
        headers: { ...headers, "Content-Length": Buffer.byteLength(body) },
        lookup: (_h, _o, cb) => {
          // Node may ask for either family or for all addresses.
          const family = isIP(address) === 6 ? 6 : 4;
          (cb as (e: null, a: unknown, f?: number) => void)(null, _o && (_o as { all?: boolean }).all ? [{ address, family }] : address, family);
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        res.destroy(); // do not read the body, a hostile target could stream forever
        finish(() => resolve({ status }));
      },
    );
    const timer = setTimeout(() => {
      const err = new Error("timeout");
      req.destroy(err);
      finish(() => reject(err));
    }, timeoutMs);
    req.on("error", (e) => finish(() => reject(e)));
    req.end(body);
  });

/**
 * Resolve the target and pick an address that is safe to connect to. Every
 * address the name resolves to must be public: a name with one public and one
 * private record would otherwise be a coin flip for an attacker.
 */
export async function safeAddress(
  url: string,
  allowLocal: boolean,
  lookup: NonNullable<DispatchDeps["lookup"]>,
): Promise<{ address: string } | { blocked: true }> {
  const host = normaliseHost(new URL(url).hostname);
  if (allowLocal) return { address: (isIP(host) ? host : (await lookup(host))[0]?.address) ?? host };
  if (isIP(host)) return isPrivateAddress(host) ? { blocked: true } : { address: host };
  let addrs: { address: string }[];
  try { addrs = await withDeadline(lookup(host), LOOKUP_TIMEOUT_MS); } catch { return { blocked: true }; }
  if (addrs.length === 0 || addrs.some((a) => isPrivateAddress(a.address))) return { blocked: true };
  return { address: addrs[0].address };
}

const LOOKUP_TIMEOUT_MS = 5_000;

/** Reject if `p` has not settled in `ms`. A hung DNS server must not hang a run. */
function withDeadline<T>(p: Promise<T>, ms: number): Promise<T> {
  let t: ReturnType<typeof setTimeout>;
  return Promise.race([
    p,
    new Promise<never>((_, rej) => { t = setTimeout(() => rej(new Error("timeout")), ms); }),
  ]).finally(() => clearTimeout(t));
}

async function attempt(
  deps: DispatchDeps,
  sub: { url: string; secret: string },
  d: Row,
): Promise<{ ok: boolean; code: number | null; error?: string }> {
  // One hard ceiling over resolve + connect + send + response, whatever the
  // injected `send` does, on top of the deadlines inside each step.
  const total = (deps.timeoutMs ?? 10_000) + LOOKUP_TIMEOUT_MS;
  try {
    return await withDeadline(attemptInner(deps, sub, d), total);
  } catch (e) {
    return { ok: false, code: null, error: e instanceof Error ? e.message : String(e) };
  }
}

async function attemptInner(
  { send = pinnedSend, lookup = (h) => dnsLookup(h, { all: true }), now = Date.now, allowLocalTargets = false, timeoutMs = 10_000 }: DispatchDeps,
  sub: { url: string; secret: string },
  d: Row,
): Promise<{ ok: boolean; code: number | null; error?: string }> {
  // Deliberately generic: say nothing about what the name resolved to.
  const refused = { ok: false, code: null, error: "target not allowed" };
  if (webhookTargetBlocked(sub.url, allowLocalTargets)) return refused;
  const target = await safeAddress(sub.url, allowLocalTargets, lookup);
  if ("blocked" in target) return refused;
  const body = JSON.stringify(d.payload);
  const headers = await webhookHeaders(body, new Date(now()).toISOString(), sub.secret, d.event_type as string, d.id as string);
  try {
    const res = await send({ url: sub.url, headers, body, address: target.address, timeoutMs });
    return res.status >= 200 && res.status < 300
      ? { ok: true, code: res.status }
      : { ok: false, code: res.status, error: `HTTP ${res.status}` };
  } catch (e) {
    return { ok: false, code: null, error: e instanceof Error ? e.message : String(e) };
  }
}
