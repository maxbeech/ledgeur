# Link and keyword sweep, 2026-12-11

Evidence: Search Console `sc-domain:ledgeur.com` (12 Sep to 10 Dec 2026) and Keyword Planner (US). Numbers, corrections and the ownership table are in `docs/seo_geo_content_plan.md` ("Search Console reality check"). Nothing here was noindexed, redirected or deleted.

## Done in this change

- **Topic clusters** (`apps/marketing/lib/topics.ts`, `components/site/TopicLinks.tsx`): six clusters drive the "keep reading" block on every blog post, alternatives page, transcribe page, use-case, template and guide. Links go in ring order, so each page gets about as many as it gives. The alternatives pages used to link the same four competitors from every page; all twelve are now linked from at least three others.
- **Alternatives titles:** plural "alternatives" phrasing, 60 characters or fewer, no em dash.
- **Transcribe titles:** no em dash. **Blog index title** no longer repeats the brand (it failed an existing test).
- **Whisper post** retargeted to "whisper web" (2,900 a month) from "open source transcription".
- **Snippets:** 15 blog descriptions trimmed to 155 or fewer; three titles to 60 or fewer.
- **Tests:** `test/topics.mts` (in `npm test`): hrefs resolve, every post and alternatives page is in a cluster and receives links, snippet limits.

## Proposals (not applied)

1. **Public demand figures on the alternatives pages.** Every `/alternatives/*` page ends with "Search demand (live Google Ads, US): ...". That is internal planning data shown to visitors, and some figures are stale. Consider removing the line from the rendered page and keeping `demand` in the data file.
2. **Competitor-vs-competitor queries are the real traffic.** 20 of 23 clicks came from queries like "sembly ai vs equal time" and "avoma vs amberscript", landing on a single-competitor page at positions 28 to 46. A "compare X and Y" page or table (for example `/alternatives/avoma` including a short "versus other tools" section) could serve them properly. Not built: it needs real, sourced comparisons for each pair, and volume is unmeasured.
3. **Non-English intent.** "alternative a fathom" (317 impressions) and "alternativa a sembly ai" arrive from French and Spanish searches. There is no localised page. Either leave it, or add a localised alternatives template for the top competitor, which needs a human translation.
4. **Thin or templated families.** The 12 `/alternatives/*` pages share one template with a few unique bullets each, the 9 `/transcribe/*` pages likewise. They have impressions, so keep them, but do not add more of either family until one earns a top-20 non-brand ranking. If `/alternatives/notta`, `/fellow-app`, `/read-ai`, `/supernormal` and `/krisp` show nothing by April 2027, merge them into one "more alternatives" page with 301s.
5. **Overlapping blog posts.** `how-to-transcribe-a-zoom-meeting` and `transcribe-zoom-recordings-guide` target the same intent; `private-on-device-meeting-transcription`, `offline-meeting-transcription` and `private-ai-notetaker-on-device` overlap heavily; `best-ai-meeting-assistant-2026` and `how-to-choose-ai-meeting-recorder` are near-duplicates. Candidates to merge with 301s after 90 days of data.
6. **Pre-existing lint errors** in `apps/marketing` (React 19 hook rules in `DropZone`, `AccountPanel`, `SignInForm`, `useImport`, `useLibrary`, `useSession`, `useWebRecorder`) are not part of this change.
