// Guards lib/topics.ts: every cluster href resolves to a real page, every post
// sits in a cluster and receives links from its neighbours, and the search
// snippets (title, description) stay within what a results page shows.
import { POSTS } from "../lib/posts.ts";
import { COMPETITORS } from "../lib/competitors.ts";
import { TOPICS, labelForHref, topicLinks } from "../lib/topics.ts";

export function runTopicTests(ok: (name: string, cond: boolean, detail?: string) => void) {
  const unresolved = TOPICS.flatMap((t) => t.hrefs.filter((h) => !labelForHref(h)));
  ok("every topic href resolves to a real page", unresolved.length === 0, unresolved.join(", "));
  ok("each topic starts at its hub", TOPICS.every((t) => t.hrefs[0] === t.hub), TOPICS.filter((t) => t.hrefs[0] !== t.hub).map((t) => t.id).join(", "));
  const listed = new Set(TOPICS.flatMap((t) => t.hrefs));
  const unlisted = POSTS.filter((p) => !listed.has(`/blog/${p.slug}`)).map((p) => p.slug);
  ok("every blog post is in a topic", unlisted.length === 0, unlisted.join(", "));
  const unlistedComp = COMPETITORS.filter((c) => !listed.has(`/alternatives/${c.slug}`)).map((c) => c.slug);
  ok("every alternatives page is in a topic", unlistedComp.length === 0, unlistedComp.join(", "));

  // Inbound links a page would receive from the topic blocks of the others.
  const inbound = new Map<string, number>();
  for (const h of listed) for (const l of topicLinks(h, 7)) inbound.set(l.href, (inbound.get(l.href) ?? 0) + 1);
  const starved = POSTS.filter((p) => (inbound.get(`/blog/${p.slug}`) ?? 0) < 2).map((p) => p.slug);
  ok("every post receives at least two topic links", starved.length === 0, starved.join(", "));
  const starvedComp = COMPETITORS.filter((c) => (inbound.get(`/alternatives/${c.slug}`) ?? 0) < 3).map((c) => c.slug);
  ok("every alternatives page receives at least three topic links", starvedComp.length === 0, starvedComp.join(", "));
  ok("a page never links to itself", [...listed].every((h) => !topicLinks(h, 20).some((l) => l.href === h)));
  ok("every page gets at least three links", [...listed].every((h) => topicLinks(h, 7).length >= 3), [...listed].filter((h) => topicLinks(h, 7).length < 3).join(", "));

  ok("post titles stay within 60 characters", POSTS.every((p) => p.title.length <= 60), POSTS.filter((p) => p.title.length > 60).map((p) => p.slug).join(", "));
  ok("post descriptions stay within 155 characters", POSTS.every((p) => p.description.length <= 155), POSTS.filter((p) => p.description.length > 155).map((p) => `${p.slug}:${p.description.length}`).join(", "));
  ok("alternatives titles fit 60 characters", COMPETITORS.every((c) => `${c.name} alternatives: open source, no audio upload`.length <= 60));
}
