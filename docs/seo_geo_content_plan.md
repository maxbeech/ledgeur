# SEO and GEO content plan

The living plan for how ledgeur.com gets found, by people and by models. Every
sibling Beech product has one of these; Ledgeur's was never written, which is
why the September 2026 strategy review had to measure everything from scratch
rather than check it against anything. This is that measurement, written down.

Update this file when the content architecture changes. Numbers here are real
Google Ads Keyword Planner figures (US, trailing twelve months) with the date
they were pulled. Do not add a number to this file that nobody measured.

Legend: ✅ built · 🟡 partial · ⬜ planned.

## Where we actually stand

Measured 2026-09-09 against Search Console (`sc-domain:ledgeur.com`):

| | |
|---|---|
| Search Console property | ✅ registered, `sc-domain:ledgeur.com`, owner |
| Sitemap | ✅ submitted 2026-09-08, 71 URLs, 0 errors |
| URLs indexed **from the sitemap** | **0** |
| Impressions, last 90 days | **0** |
| Clicks, last 90 days | **0** |
| Indexable pages after this pass | 87 (see `app/sitemap.ts`) |

Zero is the honest starting number and worth stating plainly: none of what
follows is optimisation of something that is working. It is the first attempt.

### The canonical bug, found 2026-09-09

Search Console's URL inspection on `https://ledgeur.com/` came back:

```
coverageState:   "Page with redirect"
userCanonical:   https://ledgeur.com/
googleCanonical: https://www.ledgeur.com/
```

The deployment serves at `www` and 308-redirects the apex. `SITE.url` was the
apex, and every canonical tag, every sitemap entry, every OpenGraph url and
every JSON-LD `mainEntityOfPage` on the site is built from it. So the site
declared a canonical that redirected, on every page, and the submitted sitemap
was 71 URLs that all redirected. Google overruled our declared canonical
everywhere and picked its own.

This is invisible from inside the app: the pages render, the tags are present,
and the markup validates. It predates every content decision below.

It also explains the "0 indexed" figure above, which is narrower than it looks.
Inspecting `https://www.ledgeur.com/pricing` returns "Submitted and indexed"
with the same canonical mismatch (`googleCanonical` www, `userCanonical` apex).
So Google *has* indexed some pages, by following internal links to the www
host; what it has indexed nothing of is the sitemap, because every URL in the
sitemap was an apex URL that redirects. The sitemap was doing no work at all.

Fixed by pointing `SITE.url` at `https://www.ledgeur.com`, with a test asserting
it stays on whichever host answers 200 without a hop. The desktop app's own
links, the hosted MCP endpoint and the Notion OAuth redirect were pointed at the
same host in the same commit: a 308 on a POST is followed by most clients and
not all, and an OAuth redirect URI has to match its registration exactly.

**Re-inspect after the next deploy** and confirm the verdict moves off "Page
with redirect".

## The positioning this content serves

Three claims, stacked, in the order a visitor meets them:

1. **Genuinely private.** Transcription and speaker separation run on the
   device. Open the network tab and check. This is the claim that survives
   every competitor comparison intact.
2. **Structurally impossible to lock out.** No bot is admitted to the call, so
   there is no bot access for a video platform to revoke. Otter, Read AI,
   Sembly and Avoma all depend on being let in as a guest; Zoom, Teams and Meet
   now all ship their own free notetaker. This is a defensibility argument and
   it was previously framed as a UX nicety.
3. **The meeting record as the front door to a team's AI context.** The
   six-month bet. Meetings are the highest-context artefact a company produces
   and the least reusable, and the interface that fixes that is an open
   protocol over a record you hold, not a proprietary cloud index.

## Primary pages

| Page | Targets | State |
|---|---|---|
| `/` | brand, "ai meeting notes" | ✅ |
| `/pricing` | commercial intent | ✅ |
| `/download` | "download" intent, per-platform | ✅ |
| `/agents` | MCP setup, the how | ✅ |
| `/company-memory` | the positioning bet, agent context | ✅ 2026-09-09 |
| `/speaker-identification` | speaker diarization 880/mo | ✅ 2026-09-09 |
| `/templates` (+ 6 children) | meeting notes template 22,200/mo | ✅ 2026-09-09 |
| `/what-we-dont-have` | trust, and shareable into a security review | ✅ 2026-09-09 |
| `/security` | procurement | ✅ |
| `/open-source` | "open source" qualifier | ✅ |

## Pillars and clusters

Twenty-eight blog posts sat flat under `/blog`, competing with each other and
with nothing linking a reader from the broad question to the narrow one. Three
pillars now do that, at `/guides/[slug]`, defined in `apps/marketing/lib/guides.ts`.
A test asserts every cluster slug resolves to a real post, because a renamed
post turns the one page whose job is linking into a page of dead links.

| Pillar | Term | Volume | Competition | Cluster |
|---|---|---|---|---|
| `/guides/ai-meeting-assistant` | ai meeting assistant | 4,400/mo | index 4 | 8 posts |
| `/guides/private-meeting-transcription` | speaker diarization | 880/mo | index 22 | 7 posts |
| `/guides/meetings-for-ai-agents` | model context protocol | 14,800/mo | index 29 | 4 posts |

"ai meeting assistant" at competition index 4 is the lowest-competition term of
anything measured anywhere in this research, against real volume and a
$4.35 to $12.61 top-of-page bid range. It is the single highest-leverage term
available and it previously had one blog post pointed at it.

### September 2026 editorial expansion

✅ **Published in the content registry, 2026-09-25.** Fifteen supporting posts
now extend the three measured pillars without creating a second broad
"AI meeting assistant" page. The batch is five posts per pillar: capture and
record governance, private-transcription quality, and meeting records for AI
agents. Their primary keywords are deliberately specific workflow queries; the
three high-volume terms above remain owned by their pillar pages.

The typed `SEPTEMBER_2026_CAMPAIGN` array in
`apps/marketing/lib/posts/september-2026-campaign.ts` is the source of truth.
`lib/posts.ts` feeds it to `/blog`, static article routes and `app/sitemap.ts`.
Each post carries its keyword set, external sources, internal cluster links,
FAQs and schema selection. The campaign’s authoritative citations are official
OpenAI, MDN, ICO, NIST and MCP documentation, checked on 2026-09-25.

**Image status:** ✅ On 30 September 2026, each campaign post gained a distinct
featured image selected through the Pipedream Pexels connector. The typed
campaign keeps the direct image URL, descriptive alt text, photographer and
Pexels source URL together, and the article template renders that attribution.

"speaker diarization" carries a $9.80 to $75.96 bid range on 880 searches. That
spread is what a technical buyer looks like, and nobody in this category has
written the honest version of the page.

## Lead magnets

- ✅ **`/transcribe`** — seven platform-specific how-tos with HowTo schema.
  Genuinely well executed. Left alone deliberately.
- ✅ **`/templates`** — the largest volume number found anywhere in this
  research (22,200/mo, and the same figure for "meeting minutes template"),
  informational rather than commercial, and built from `NOTE_TEMPLATES` in
  `@ledgeur/core`, which is what the app actually runs on. A test asserts every
  built-in template has a page, so the set cannot silently diverge.
- ✅ **`/what-we-dont-have`** — publishing the honesty itself. Most competitors
  would never put this up, which is the point. It is also the page a
  security-conscious reader can send to a colleague without sending a pricing
  page.

## Comparison pages

Fourteen at `/alternatives/[slug]`, from `lib/competitors.ts`. Added 2026-09-09:

- **Circleback** — 720/mo on "circleback ai" and 6,600 on the bare brand term,
  more brand search than any other named competitor measured, and previously
  not mentioned anywhere on the site.
- **Grain** — 140/mo on "grain alternative". Small, but it was the other named
  competitor with no page.

A test asserts at least one comparison entry concedes a point to the competitor.
A set of pages that only flatters us is not a comparison, and the credibility of
all fourteen rests on the reader believing any single one of them.

## Terms measured and deliberately not chased

Below Keyword Planner's reporting floor, or too small to justify a page:
`hipaa compliant meeting notes`, `self hosted meeting notes`,
`private ai notetaker`, `mcp meeting notes`, `circleback alternative`,
`company memory ai`, `team knowledge base ai`. These stay as long-tail body
content inside existing pages. `ai context layer` is worth watching: 40/mo
average but 0 → 90 over the year, which is the shape of a term that is about to
matter.

`ai notetaker` (2,900/mo) has a competition index of 100. It is not worth
fighting for directly and the pillar strategy routes around it.

## GEO: being readable by a model

The same properties that make the product defensible make it citable:

- Every page states a checkable fact rather than a claim ("open the network tab
  and check", named models, linked source files).
- `/what-we-dont-have` and `/agents` both render lists generated from code, so a
  model quoting them cannot quote something that does not exist.
- MIT source on GitHub means the assertions have a primary source a model can
  reach.
- `/company-memory` and `/guides/meetings-for-ai-agents` are written to answer
  "what does MCP mean for a meeting record", which nothing else in this category
  currently answers.

## Open

- 🟡 **25 September 2026 remediation:** the canonical source, sitemap and
  robots already use `https://www.ledgeur.com`, and live apex requests make one
  permanent hop to that host. The six discovered-but-not-indexed blog articles
  were materially rewritten with specific workflows, primary sources and a
  visible revision date; Circleback, all-hands and the two thin template pages
  gained source-backed or task-specific depth. Search Console re-crawl and
  index selection remain asynchronous and must be checked in the owner UI.
- ⬜ Submit the sitemap in Search Console and watch for first impressions.
- ⬜ Re-measure in 90 days. With zero impressions today, any movement is signal.
- ⬜ Decide whether `ai context layer` deserves its own page once it clears
  ~200/mo.
- ⬜ The `/blog` posts still carry the older house voice in places. Worth a pass
  once there is data saying which of them anybody reads.

## Search Console reality check and corrections (90 days to 2026-12-11)

Search Console, `sc-domain:ledgeur.com`, 12 Sep to 10 Dec 2026: 23 clicks, 1,730 impressions. Keyword Planner, US, 12 months. These are small numbers, so read them as direction.

**What the data says.**
- `/alternatives/*` gives 853 impressions and 20 of the 23 clicks. Almost every click is a competitor-vs-competitor query ("sembly ai vs equal time", "avoma vs amberscript", "sembly ai vs rev ai") at positions 28 to 46, which the alternatives pages answer by accident. The head queries are weak: `fathom` 447 impressions (position 63 to 79), `avoma` 228, `otter-ai` 51.
- Real demand for the alternatives head terms is small: "fathom alternatives" 90 a month, "otter alternative" 70, "avoma alternatives" 40, "avoma competitors" 10. The plural phrasing is what people type, and the old titles ("X alternative: open source, and it never uploads your audio") used the singular and ran to 70 characters.
- "ai meeting assistant" (2,900 a month, 1,300 to 6,600 across the year) is the guide's head term; it sits at position 47 with 162 impressions.
- "whisper web" is 2,900 a month. The Whisper-in-the-browser post gets 55 impressions at positions 6 to 18 on whisper phrasing but was targeting "open source transcription".
- `/transcribe/slack-huddles` has 120 impressions at positions 17 to 21 ("slack huddles transcription", not measured by Planner). `/transcribe/*` is the only family with a top-25 position on a non-brand term.
- "speaker diarization" is 880 a month; `/speaker-identification` has 15 impressions at position 89.
- "alternative a fathom" (317 impressions at position 63) is a French or Spanish query landing on an English page. No localised page exists; see the sweep file.
- Several templates and use-case pages show impressions for queries nobody searched (a standup page matched a long pasted sentence). Keyword Planner shows "user interview template" at 30 a month.

**Corrections made.**
- Alternatives pages: title is now `<Name> alternatives: open source, no audio upload` (60 characters or fewer), the description names "alternative or competitor", and the em dash is gone.
- Transcribe pages: `<Platform> transcription: free, private, on-device` (the em dash is gone).
- `whisper-in-the-browser-explained`: primary keyword "whisper web", title "Whisper Web: How Whisper Runs in Your Browser".
- `/blog` index title no longer repeats the brand (it failed the existing test at 79 characters).
- 15 blog descriptions over 155 characters were cut, and three titles over 60 shortened. `test/topics.mts` fails if any title passes 60 or description passes 155.

**Internal links.** `lib/topics.ts` defines six clusters (choosing an assistant, platforms, privacy, notes and templates, use-case workflows, agents). Every blog post, alternatives page, transcribe page, use-case, template and guide shows its neighbours in ring order. Before this, every post ended with the same four "featured" links, so most of the 44 posts had no inbound link from another post. The alternatives pages listed only the first four competitors in the same order, so eight of twelve were linked from nowhere but the index.

**Ownership.**

| Primary keyword | Owner |
|---|---|
| ai meeting assistant | /guides/ai-meeting-assistant |
| fathom alternatives | /alternatives/fathom |
| otter ai alternatives | /blog/otter-ai-alternatives (the old `/alternatives/otter-ai` 301s here) |
| avoma alternatives | /alternatives/avoma |
| whisper web | /blog/whisper-in-the-browser-explained |
| speaker diarization | /speaker-identification |
| slack huddles transcription | /transcribe/slack-huddles |

**Seasonality.** "ai meeting assistant" runs 1,300 in autumn and 6,600 in July; "fathom alternatives" rose from 50 to 210 between January and October. Judge in spring.
