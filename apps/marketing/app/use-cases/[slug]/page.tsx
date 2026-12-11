import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { notFound } from "next/navigation";
import { USE_CASES, findUseCase } from "@/lib/usecases";
import { SITE } from "@/lib/site";
import { Card } from "@ledgeur/ui/components";
import { PageHeader, Section, SectionHead } from "@/components/site/Chrome";
import { CtaBlock } from "@/components/site/CtaBlock";
import { TopicLinks } from "@/components/site/TopicLinks";

export function generateStaticParams() {
  return USE_CASES.map((u) => ({ slug: u.slug }));
}

export const revalidate = 604800;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const useCase = findUseCase(slug);
  if (!useCase) return {};
  const description = `${useCase.headline}. Private, on-device transcription with the speakers separated — free for individuals.`;
  return {
    title: useCase.headline,
    description,
    alternates: { canonical: `${SITE.url}/use-cases/${useCase.slug}` },
    openGraph: { title: useCase.headline, description, type: "article", images: ["/opengraph-image"] },
  };
}

export default async function UseCasePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const useCase = findUseCase(slug);
  if (!useCase) notFound();

  return (
    <main>
      <PageHeader kicker="Use case" title={useCase.headline} lede={useCase.why} />

      <Section width="narrow">
        <nav aria-label="Breadcrumb" className="mb-8 text-sm text-muted">
          <Link href="/use-cases" className="hover:text-ink-text">Use cases</Link>
          <span aria-hidden> › </span>
          <span className="text-faint">{useCase.name}</span>
        </nav>

        <SectionHead kicker="What you get" title="What the notes capture" />
        <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
          {useCase.captures.map((capture) => (
            <li key={capture}>
              <Card className="flex h-full gap-2.5 p-4 text-sm leading-relaxed text-ink-text">
                <span aria-hidden className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-mint-soft text-mint-strong"><Check className="h-3 w-3" strokeWidth={3} /></span>
                <span>{capture}</span>
              </Card>
            </li>
          ))}
        </ul>

        {useCase.workflow && useCase.workflow.length > 0 && (
          <div className="mt-14">
            <SectionHead kicker="A workable rhythm" title={`How to handle ${useCase.name.toLowerCase()} notes`} />
            <ol className="mt-6 space-y-3 text-base leading-relaxed text-muted">
              {useCase.workflow.map((step) => <li key={step}>{step}</li>)}
            </ol>
          </div>
        )}

        <div className="mt-14">
          <SectionHead kicker="Keep exploring" title="Related pages" />
          <ul className="mt-6 space-y-2 text-base text-muted">
            {USE_CASES.filter((u) => u.slug !== useCase.slug).map((u) => (
              <li key={u.slug}><Link href={`/use-cases/${u.slug}`} className="underline hover:text-ink-text">{u.headline}</Link></li>
            ))}
            <li><Link href="/templates" className="underline hover:text-ink-text">Meeting note templates</Link></li>
            <li><Link href="/guides/ai-meeting-assistant" className="underline hover:text-ink-text">What to look for in an AI meeting assistant</Link></li>
            <li><Link href="/blog/how-to-write-meeting-minutes" className="underline hover:text-ink-text">How to write meeting minutes</Link></li>
          </ul>
        </div>

        <TopicLinks href={`/use-cases/${useCase.slug}`} title="Guides for this kind of meeting" limit={6} />

        <CtaBlock
          title={`Use Ledgeur for ${useCase.name.toLowerCase()}`}
          body="Free, private, on-device, with the speakers separated. Record it or drag in a recording you already have."
        />
      </Section>
    </main>
  );
}
