export default {
  slug: "lottery-sambad-gazette-verification",
  title: "Lottery Sambad Gazette Verification: The 8-of-10 Check",
  h1: "How Lottery Sambad Gazette Verification Works: The 8-of-10 Rule",
  description: "How Lottery Sambad gazette verification works: the 8-of-10 OCR rule, verified and pending badges, why scans fail, and how corrections are handled.",
  keywords: [
    "Lottery Sambad gazette verification",
    "Lottery Sambad verified result",
    "8 of 10 rule lottery",
    "Lottery Sambad OCR check",
    "Lottery Sambad pending result",
    "official gazette lottery PDF",
    "Lottery Sambad result verification"
  ],
  category: "Verification",
  published: "2026-12-02",
  updated: "2026-12-04",
  readingTime: 10,
  hero: "/assets/blog/lottery-sambad-gazette-verification.png",
  heroAlt: "Scanned lottery gazette page with OCR check marks beside prize numbers",
  intro: [
    "Updated 4 December 2026. A “Gazette verified” badge is the strongest claim this site makes about a result. It does not mean the result is legally certified by us, and it does not mean every digit has been checked. It means a specific set of numbers was found in the official scanned gazette by an OCR cross-check.",
    "Understanding the check helps you read the badge correctly. This guide explains what the gazette is, what the four checks look for, why the threshold is 8 of 10, why scans fail, and what happens when a mistake is found."
  ],
  sections: [
    {
      h2: "What the gazette is, and is not",
      paragraphs: [
        "The gazette is the official result document published by the state lottery department. For the Nagaland draws it comes from nagalandlotteries.com; for the Sikkim draw it comes from sikkimlotteries.com. It is usually a scanned PDF, sometimes a photocopy of a printed page, and it is uploaded after the draw. It is not a live feed and it is not produced by this site.",
        "That distinction matters. The structured result feed gives us the numbers quickly, but the gazette is the source of record. The three daily draws — Nagaland 1 PM, Sikkim 6 PM and Nagaland 8 PM — usually publish numbers 15 to 45 minutes after the draw, but the gazette can arrive hours later. Until it arrives, the page can show the numbers but cannot claim they have been cross-checked against the official document."
      ]
    },
    {
      h2: "The four checks",
      paragraphs: [
        "The verification script downloads the gazette, renders its first page at 300 DPI and runs OCR over the page. It then looks for four things. Three of them decide the badge; the fourth is published as a quality signal.",
        "The series check is deliberately narrow. The script first looks for the series characters immediately before the first-prize number, and it tolerates a one-character OCR slip in that three-character stamp. If the adjacent match fails, it falls back to checking whether the series appears in the OCR text at all. That fallback is weaker, but the first-prize number still has to match separately."
      ],
      table: {
        caption: "What the OCR cross-check looks for",
        head: ["Check", "What it looks for", "Pass condition"],
        rows: [
          ["Series", "The series stamp beside the first-prize number", "Adjacent match with one-character tolerance; fallback presence check"],
          ["First prize", "The five-digit first-prize number", "Present in the OCR text"],
          ["Second prize", "The ten five-digit second-prize numbers", "At least 8 of 10 present"],
          ["Four-digit count", "The 120 numbers in the 3rd, 4th and 5th lists", "Counted and displayed, not gating"]
        ]
      },
      note: "A draw is marked “Gazette verified” only when the series, first prize and at least 8 of the 10 second-prize numbers are found. The four-digit count is reported on the result page but does not change the badge."
    },
    {
      h2: "Why 8 of 10, not 10 of 10",
      paragraphs: [
        "Scanned gazettes are not clean data. A page can be skewed, a number can sit under a stamp, and a dot-matrix or photocopied digit can look like another digit. Requiring all ten second-prize numbers would reject many genuine gazettes for reasons that have nothing to do with the result being wrong. Requiring eight gives the check room to survive ordinary scan noise while still tying the page to a specific draw.",
        "Eight is a floor, not a score. A draw that passes at 8 of 10 is verified; a draw that finds only 7 of 10 stays pending even if the series and first prize match. The threshold is intentionally conservative: it is better to leave a correct result marked pending than to stamp “verified” on a page that was only loosely matched.",
        "A draw can pass at 9 of 10. The 1 PM draw for 2 December 2026 was marked verified with 9 of the 10 second-prize numbers and 115 of the 120 four-digit numbers found. That is a real example of the rule in action: the missing second-prize number did not invalidate the whole page, but the count is visible so you can see how close the match was."
      ]
    },
    {
      h2: "Verified versus pending",
      paragraphs: [
        "The badge describes the state of the check, not the moral character of the result. “Gazette verified” means the three gating checks passed. “Published” means the numbers are live but the check is incomplete or failed. “Awaiting” means no result has been published for that slot yet.",
        "Pending is not the same as wrong. A pending page may be perfectly correct and simply waiting for a PDF that has not been uploaded. It may also be a page with a transcription problem that the gazette will eventually expose. The honest reading is: usable for information, not final for a claim."
      ],
      table: {
        caption: "Reading the verification badge",
        head: ["Badge", "What it means", "What to do"],
        rows: [
          ["Gazette verified", "Series, first prize and at least 8 of 10 second-prize numbers found", "Still confirm the gazette before a claim"],
          ["Published", "Numbers are live; the OCR check is incomplete or failed", "Check the official gazette before relying on it"],
          ["Awaiting", "No result has been published for that slot", "Wait for the result or check the official source"]
        ]
      }
    },
    {
      h2: "Why scans fail",
      paragraphs: [
        "Most failures are mechanical. The PDF may be a low-resolution scan, the page may be rotated, or a stamp or signature may cover a digit. The OCR may read a 0 as an O, a 1 as an I, or a 5 as an S. The series check tolerates one such slip, but the number checks are exact.",
        "Sometimes the problem is the document rather than the scan. The PDF may not be uploaded yet, the link may point to the wrong date, or the gazette may be split across pages with the prize table on a page the script does not read. Sikkim and Nagaland also publish on different schedules, so a Sikkim result can stay pending longer than a Nagaland result on the same day.",
        "The common failure modes are worth knowing because they explain why a result can be correct and still unverified:"
      ],
      list: [
        "A low-resolution or heavily compressed scan.",
        "A page that is skewed, cropped or photographed at an angle.",
        "A stamp, signature or fold line over a prize number.",
        "A dot-matrix print where 8 and 0 look similar.",
        "A PDF that has not been uploaded when the check runs.",
        "A link that points to a different date or a different draw.",
        "A prize table that sits on a page the script does not read."
      ]
    },
    {
      h2: "The four-digit count",
      paragraphs: [
        "The 3rd, 4th and 5th prizes contain 10, 10 and 100 four-digit numbers, which makes 120 in total. The script counts how many of those 120 appear in the OCR text and publishes the count on the result page. This is a sanity check on the lower half of the prize table, not a pass condition.",
        "The count is useful because it shows how much of the page was legible. A verified draw with 118 of 120 is a strong match; a verified draw with 80 of 120 passed the gating checks but clearly had OCR trouble lower down. Neither number replaces the gazette. If you need a lower-tier number for a claim, read it from the official PDF."
      ]
    },
    {
      h2: "Corrections: what happens when we get it wrong",
      paragraphs: [
        "Corrections start with a report. Email the contact address on the <a href=\"/about/\">about page</a> with the date, the draw time, the number you believe is wrong and, if possible, a screenshot of the official gazette. The more specific the report, the faster it can be checked.",
        "We investigate reports the same day where possible. If the gazette confirms a different number, the data is corrected and the page, image and PDF are regenerated together. The result page carries a note when the change is material, so a reader who saw the earlier version can see what changed.",
        "The gazette always prevails. If the OCR check passed but the gazette shows a different number, the gazette is right and the archive is wrong. If the gazette is ambiguous, the result stays pending rather than being forced to a conclusion. That is slower, but it is the only defensible rule for an archive that people use to check money."
      ]
    },
    {
      h2: "How to verify a result yourself",
      paragraphs: [
        "Open the official gazette linked on the result page. Compare the series and first-prize number first, then spot-check two or three second-prize numbers. You do not need to re-key all 120 four-digit numbers to confirm the page; you need enough evidence to satisfy yourself that the document and the result are the same draw.",
        "If you are checking a ticket, use the <a href=\"/checker/\">ticket checker</a> for the tier matching, then confirm any winning number against the gazette. The checker compares the published lists; it does not read the gazette. The <a href=\"/how-to-check/\">manual checking guide</a> shows how to do the comparison by hand.",
        "For the short version of the rules, see the <a href=\"/faq/\">FAQ</a>. For the full methodology, including the OCR thresholds and the correction policy, see <a href=\"/about/#methodology\">the methodology page</a>. And if a result is still pending, wait for the gazette rather than trusting a WhatsApp forward."
      ]
    }
  ],
  takeaways: [
    "The gazette is the official scanned result document; this site cross-checks against it but does not produce it.",
    "A draw is verified only when the series, first prize and at least 8 of 10 second-prize numbers are found.",
    "Eight of ten is a floor, not a score; 9 of 10 can pass, and 7 of 10 cannot.",
    "The 120 four-digit numbers are counted and displayed but do not decide the badge.",
    "Pending means the check is incomplete, not that the result is known to be wrong. The gazette always prevails."
  ],
  faq: [
    ["What does “Gazette verified” mean?", "It means the OCR check found the series, the first-prize number and at least 8 of the 10 second-prize numbers in the official gazette. It is a cross-check, not a legal guarantee."],
    ["Why 8 of 10 and not all 10?", "Scanned gazettes are noisy. Requiring all ten would reject genuine pages for ordinary OCR slips. Eight is a conservative floor that still ties the page to the draw."],
    ["What does “Published” or pending mean?", "The numbers are live, but the gazette check is incomplete or failed. The result may be correct; confirm it with the official PDF before relying on it for a claim."],
    ["Can a verified result still be wrong?", "Yes, if the gazette itself is ambiguous or the OCR misreads a digit. The gazette is the source of record, and a confirmed discrepancy is corrected."],
    ["Why is the Sikkim result pending longer?", "Sikkim and Nagaland publish their gazettes on different schedules. A missing or late PDF keeps the draw pending even when the numbers are already available."],
    ["How do I report a mistake?", "Email the contact address on the about page with the date, slot, number and a gazette screenshot if you have one. Reports are investigated the same day where possible."]
  ]
};
