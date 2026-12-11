// "Keep reading" block driven by lib/topics.ts. Pass the page's own path.
import Link from "next/link";
import { topicLinks, type TopicLink } from "@/lib/topics";

export function TopicLinks({ href, title = "Keep reading", limit = 6, extra = [] }: { href: string; title?: string; limit?: number; extra?: TopicLink[] }) {
  const base = topicLinks(href, limit);
  const items = [...base, ...extra.filter((e) => e.href !== href && !base.some((b) => b.href === e.href))];
  if (items.length === 0) return null;
  return (
    <aside className="ldg-links mt-10" aria-label={title}>
      <strong>{title}</strong>
      <ul>
        {items.map((l) => (
          <li key={l.href}><Link href={l.href}>{l.label}</Link></li>
        ))}
      </ul>
    </aside>
  );
}
