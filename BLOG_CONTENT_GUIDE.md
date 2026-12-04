# Blog content guide — LOTTERYSAMBAD.HELP

You are writing original, genuinely useful editorial content for an independent
Lottery Sambad results archive (Nagaland 1 PM, Sikkim 6 PM, Nagaland 8 PM draws).

The site is **not** a gambling operator. It publishes results, prize tables,
gazette verification notes, downloadable result cards/PDFs and a ticket checker.
Never encourage betting. Always include responsible-play context where relevant.

## Output format

Write **one ES module per article**. Each file must contain exactly:

```js
export default {
  slug: "kebab-case-slug",
  title: "SEO title, 50–65 characters",
  h1: "Page headline, may be longer and more editorial",
  description: "Meta description, 145–160 characters, unique",
  keywords: ["6–10 specific search phrases"],
  category: "One of: Results guides | Draw guides | Prize & claims | Verification | Tools & data | Safe play",
  published: "2026-11-XX",
  updated: "2026-12-04",
  readingTime: 9,
  hero: "/assets/blog/SLUG.png",
  heroAlt: "Short descriptive alt text",
  intro: ["First paragraph", "Second paragraph"],
  sections: [
    {
      h2: "Section heading",
      paragraphs: ["Paragraph with <a href=\"/checker/\">internal links</a> where useful."],
      list: ["Optional bullet", "Another bullet"],
      table: { caption: "Optional caption", head: ["A", "B"], rows: [["1", "2"]] },
      note: "Optional highlighted note"
    }
  ],
  takeaways: ["4–6 key takeaways"],
  faq: [["Question?", "Answer."], ["Another question?", "Answer."]]
};
```

Rules:

- **At least 1,500 words of body copy per article** (intro + section paragraphs +
  list items + table cells + takeaways + FAQ answers). Aim for 1,550–1,750.
- 6–9 `sections`, each with 2–4 substantial paragraphs. Do not pad with repeated
  sentences, generic filler or keyword lists.
- Write in clear Indian English. Use ₹ for amounts, IST for times, and real dates
  (for example "3 December 2026"). Do not invent official statistics, winners,
  legal guarantees or government claims. If something varies by state, say so.
- Mention the current date and the daily schedule naturally: 1 PM Nagaland,
  6 PM Sikkim, 8 PM Nagaland, results usually 15–45 minutes after the draw.
- Every article must contain at least **4 internal links** chosen from:
  `/`, `/results/`, `/checker/`, `/statistics/`, `/how-to-check/`, `/faq/`,
  `/about/`, `/about/#methodology`, `/about/#sources`, and other
  `/blog/<slug>/` pages from the list below.
- No external links except official sources already used by the site
  (`https://www.nagalandlotteries.com/`, `https://www.sikkimlotteries.com/`).
- No markdown, no code fences, no `<script>`, no `<style>`, no `<h1>` inside
  content. Inline HTML allowed only for `<a>`, `<strong>`, `<em>`.
- Strings: use double quotes and escape inner quotes, or use backticks. Never use
  an unescaped apostrophe inside a single-quoted string.
- `published` must be between 2026-11-10 and 2026-12-04, all different.
- `updated` is always `"2026-12-04"`.
- `readingTime` between 8 and 12.

## The 20 articles

| # | File | Slug | Working title |
|---|------|------|---------------|
| 01 | post-01.mjs | lottery-sambad-result-today-complete-guide | Lottery Sambad Result Today: The Complete 1 PM, 6 PM and 8 PM Guide |
| 02 | post-02.mjs | how-to-check-lottery-sambad-ticket | How to Check a Lottery Sambad Ticket: Step-by-Step |
| 03 | post-03.mjs | lottery-sambad-1pm-result-nagaland | Lottery Sambad 1 PM Result: Nagaland Draw Explained |
| 04 | post-04.mjs | lottery-sambad-6pm-result-sikkim | Lottery Sambad 6 PM Result: Sikkim Draw Explained |
| 05 | post-05.mjs | lottery-sambad-8pm-result-nagaland | Lottery Sambad 8 PM Result: Nagaland Evening Draw |
| 06 | post-06.mjs | lottery-sambad-prize-structure | Lottery Sambad Prize Structure and Prize Money |
| 07 | post-07.mjs | lottery-sambad-series-ticket-number-format | Lottery Sambad Series and Ticket Number Format |
| 08 | post-08.mjs | lottery-sambad-old-results-archive | How to Use the Lottery Sambad Old Results Archive |
| 09 | post-09.mjs | lottery-sambad-result-image-pdf-download | Lottery Sambad Result Image and PDF Downloads |
| 10 | post-10.mjs | lottery-sambad-gazette-verification | How Gazette Verification Works |
| 11 | post-11.mjs | lottery-sambad-result-scams | Lottery Sambad Result Scams and How to Avoid Them |
| 12 | post-12.mjs | lottery-sambad-result-time-table | Lottery Sambad Result Time Table |
| 13 | post-13.mjs | how-to-claim-lottery-sambad-prize | How to Claim a Lottery Sambad Prize |
| 14 | post-14.mjs | lottery-winnings-tax-india-tds | Tax on Lottery Winnings in India |
| 15 | post-15.mjs | lottery-sambad-ticket-checker-guide | How the Lottery Sambad Ticket Checker Works |
| 16 | post-16.mjs | lottery-sambad-result-on-mobile | Checking Lottery Sambad Results on Mobile |
| 17 | post-17.mjs | lottery-sambad-thursday-weekly-draws | Lottery Sambad Thursday Weekly Draws |
| 18 | post-18.mjs | lottery-sambad-number-statistics | Lottery Sambad Number Statistics |
| 19 | post-19.mjs | lottery-sambad-vs-other-state-lotteries | Lottery Sambad vs Other State Lotteries |
| 20 | post-20.mjs | responsible-lottery-play-guide | Responsible Lottery Play: A Practical Guide |

## Required article-specific angles

1. End-to-end guide for a first-time visitor: what the three draws are, when
   results land, how to verify, what to download, how the checker works.
2. Manual and automatic checking, series matching, prize tiers, common mistakes.
3. Nagaland 1 PM: draw name rotation, schedule, where the result appears, how to
   read the prize table, what to do after a match.
4. Sikkim 6 PM: state difference, series, timing, verification, claim notes.
5. Nagaland 8 PM: evening routine, result timing, archive use, mobile tips.
6. All five tiers, consolation prize, ticket price context, worked examples.
7. What the series letters mean, 5-digit number, reading a printed ticket,
   common data-entry errors, why the series matters for first prize.
8. 30-day rolling archive, date navigation, comparing draws, finding an old
   result, using filters, downloading old cards.
9. PNG vs WebP vs PDF, what each contains, how to save/share, accessibility,
   print quality, why the gazette link matters.
10. OCR cross-check methodology, verified vs pending badges, what "8 of 10"
    means, why scans fail, corrections process.
11. Fake result sites, WhatsApp forwards, advance-fee fraud, lookalike domains,
    how to verify a claim independently, reporting.
12. Full daily/weekly timetable in IST, publication windows, holiday effects,
    timezone conversions, what to do when a result is late.
13. Documents, 30-day claim window, where to go, state differences, bank
    details, signatures, what never to pay, record keeping.
14. Section 194B TDS, 30% rate, surcharge/cess context, net vs gross, examples,
    documentation, when to consult a tax professional.
15. How browser-side checking works, privacy, matching rules, series optional,
    interpreting "no match", limitations, manual cross-check.
16. Data-light usage, slow networks, saving to home screen, offline notes,
    image sizes, browser compatibility, accessibility.
17. Thursday draw names (Dear Star / Dear Supreme / Dear Fame), weekly cadence,
    what changes on Thursday, archive comparison.
18. What the statistics page actually measures, frequency vs probability,
    gambler's fallacy, sample size, responsible interpretation.
19. Nagaland vs Sikkim vs other states, prize structures, legal status, why
    state lotteries differ, what the archive covers.
20. Budgeting, time limits, warning signs, self-exclusion, family support,
    helplines, treating lottery as entertainment not income.

## Internal link map (use these exact paths)

- Home: `/`
- Archive: `/results/`
- Checker: `/checker/`
- Statistics: `/statistics/`
- How to check: `/how-to-check/`
- FAQ: `/faq/`
- About: `/about/`
- Methodology: `/about/#methodology`
- Sources: `/about/#sources`
- Blog index: `/blog/`
- Any article: `/blog/<slug>/`

Do not link to `/result/<date>/<slot>/` with invented dates. If you need a
concrete example, use `/results/` instead.

Write the files directly. Do not modify any other file in the repository.
