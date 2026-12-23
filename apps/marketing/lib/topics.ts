// Topic clusters: one data file that drives the "keep reading" blocks on blog
// posts, alternatives, platform, use-case, template and guide pages. Add a
// page to a cluster and its neighbours link to it. Members are linked in ring
// order, so every page receives about as many links as it gives (a fixed
// "featured" list leaves 40 of 44 posts with nothing pointing at them).
// test/topics.mts keeps every href real and every post in a cluster.
import { COMPETITORS } from "./competitors";
import { GUIDES } from "./guides";
import { PLATFORMS } from "./platforms";
import { POSTS } from "./posts";
import { TEMPLATES } from "./templates";
import { USE_CASES } from "./usecases";

export interface TopicLink { href: string; label: string }
export interface Topic { id: string; label: string; hub: string; hrefs: string[] }

const STATIC_LABELS: Record<string, string> = {
  "/security": "How Ledgeur handles security",
  "/open-source": "Why Ledgeur is open source",
  "/agents": "Ledgeur for AI agents",
  "/company-memory": "Company memory from your meetings",
  "/templates": "Meeting note templates",
  "/speaker-identification": "Speaker identification",
  "/use-cases": "Use cases",
  "/transcribe": "Transcribe any meeting platform",
  "/alternatives": "Ledgeur alternatives",
};

const posts = (...slugs: string[]) => slugs.map((s) => `/blog/${s}`);

export const TOPICS: Topic[] = [
  {
    id: "alternatives",
    label: "Choosing a meeting assistant",
    hub: "/guides/ai-meeting-assistant",
    hrefs: [
      "/guides/ai-meeting-assistant",
      ...posts("otter-ai-alternatives", "open-source-granola-alternative", "how-to-choose-ai-meeting-recorder", "best-ai-meeting-assistant-2026", "meeting-recording-transcription-software-compared", "free-meeting-transcription-tools", "what-is-meeting-recording-software", "ai-meeting-notes-without-a-bot"),
      ...COMPETITORS.map((c) => `/alternatives/${c.slug}`),
    ],
  },
  {
    id: "platforms",
    label: "Transcribing a meeting platform",
    hub: "/transcribe",
    hrefs: [
      "/transcribe",
      ...PLATFORMS.map((p) => `/transcribe/${p.slug}`),
      ...posts("how-to-transcribe-a-zoom-meeting", "transcribe-zoom-recordings-guide", "how-to-transcribe-microsoft-teams-meetings", "google-meet-transcription-guide", "how-to-record-and-transcribe-meetings", "browser-tab-audio-for-meeting-notes", "zoom-meeting-recorder-without-a-bot"),
    ],
  },
  {
    id: "privacy",
    label: "Private, on-device transcription",
    hub: "/guides/private-meeting-transcription",
    hrefs: [
      "/guides/private-meeting-transcription",
      ...posts("private-on-device-meeting-transcription", "private-ai-notetaker-on-device", "ai-note-taker-privacy-guide", "offline-meeting-transcription", "whisper-in-the-browser-explained", "voice-recording-to-transcript-on-device", "webgpu-local-transcription-readiness", "hipaa-compliant-meeting-notes", "self-hosted-meeting-notes-for-enterprise", "meeting-recording-consent-checklist", "meeting-note-retention-policy", "private-board-meeting-notes"),
      "/security",
      "/open-source",
    ],
  },
  {
    id: "notes",
    label: "Meeting notes and minutes",
    hub: "/blog/meeting-notes-best-practices",
    hrefs: [
      "/blog/meeting-notes-best-practices",
      ...posts("how-to-write-meeting-minutes", "transcribe-meeting-minutes-guide", "extract-action-items-from-meetings", "ai-meeting-summarizer-guide", "getting-started-ai-meeting-notes", "meeting-notes-for-remote-teams", "standup-meeting-notes", "meeting-transcript-quality-checklist", "speaker-label-review-for-meetings", "meeting-notes-in-notion"),
      "/templates",
      ...TEMPLATES.map((t) => `/templates/${t.slug}`),
      "/speaker-identification",
    ],
  },
  {
    id: "workflows",
    label: "Notes for your kind of meeting",
    hub: "/use-cases",
    hrefs: [
      "/use-cases",
      ...USE_CASES.map((u) => `/use-cases/${u.slug}`),
      ...posts("sales-call-notes-privacy-workflow", "customer-interview-transcription-workflow", "consultant-meeting-notes-workflow", "product-team-decision-log-from-meetings", "standup-meeting-notes"),
    ],
  },
  {
    id: "agents",
    label: "Meetings for AI agents",
    hub: "/guides/meetings-for-ai-agents",
    hrefs: [
      "/guides/meetings-for-ai-agents",
      "/agents",
      "/company-memory",
      ...posts("meeting-notes-for-ai-agents", "ai-agent-meeting-search-permissions", "meeting-transcripts-as-company-context", "team-knowledge-base-from-meeting-records"),
    ],
  },
];

/** The display name of an internal href, or null if it does not resolve. */
export function labelForHref(href: string): string | null {
  if (STATIC_LABELS[href]) return STATIC_LABELS[href];
  const [, kind, slug] = href.split("/");
  if (kind === "blog") return POSTS.find((p) => p.slug === slug)?.title ?? null;
  if (kind === "guides") return GUIDES.find((g) => g.slug === slug)?.title ?? null;
  if (kind === "use-cases") return USE_CASES.find((u) => u.slug === slug)?.headline ?? null;
  if (kind === "transcribe") {
    const p = PLATFORMS.find((x) => x.slug === slug);
    return p ? `${p.name} transcription` : null;
  }
  if (kind === "alternatives") {
    const c = COMPETITORS.find((x) => x.slug === slug);
    return c ? `${c.name} alternatives` : null;
  }
  if (kind === "templates") return TEMPLATES.find((t) => t.slug === slug)?.headline ?? null;
  return null;
}

export function topicsForHref(href: string): Topic[] {
  return TOPICS.filter((t) => t.hrefs.includes(href));
}

/**
 * Links to other members of the page's clusters: the hub first, then the next
 * members after the page in ring order, round-robin across clusters.
 */
export function topicLinks(href: string, limit = 6): TopicLink[] {
  const topics = topicsForHref(href);
  const seen = new Set<string>([href]);
  const out: TopicLink[] = [];
  const add = (h: string) => {
    if (seen.has(h) || out.length >= limit) return;
    const label = labelForHref(h);
    if (!label) return;
    seen.add(h);
    out.push({ href: h, label });
  };
  for (const t of topics) add(t.hub);
  const rings = topics.map((t) => {
    const i = t.hrefs.indexOf(href);
    return [...t.hrefs.slice(i + 1), ...t.hrefs.slice(0, i)];
  });
  for (let k = 0; out.length < limit && k < Math.max(0, ...rings.map((r) => r.length)); k++) {
    for (const r of rings) if (k < r.length) add(r[k]);
  }
  return out;
}
