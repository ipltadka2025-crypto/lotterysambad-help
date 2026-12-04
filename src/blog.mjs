/**
 * Blog: 20 long-form guides rendered from structured modules.
 *
 * Each post module exports a plain object (see BLOG_CONTENT_GUIDE.md).
 * This file owns rendering, metadata, JSON-LD, the index page and related
 * post selection so every article stays consistent.
 */
import {
  SITE,
  SITE_NAME,
  LATEST_DATE,
  TODAY,
  esc,
  canonical,
  prettyDate,
  shortDate,
  weekdayOf,
  layout,
  breadcrumb,
  icon,
} from "./site.mjs";

import post01 from "./blog/post-01.mjs";
import post02 from "./blog/post-02.mjs";
import post03 from "./blog/post-03.mjs";
import post04 from "./blog/post-04.mjs";
import post05 from "./blog/post-05.mjs";
import post06 from "./blog/post-06.mjs";
import post07 from "./blog/post-07.mjs";
import post08 from "./blog/post-08.mjs";
import post09 from "./blog/post-09.mjs";
import post10 from "./blog/post-10.mjs";
import post11 from "./blog/post-11.mjs";
import post12 from "./blog/post-12.mjs";
import post13 from "./blog/post-13.mjs";
import post14 from "./blog/post-14.mjs";
import post15 from "./blog/post-15.mjs";
import post16 from "./blog/post-16.mjs";
import post17 from "./blog/post-17.mjs";
import post18 from "./blog/post-18.mjs";
import post19 from "./blog/post-19.mjs";
import post20 from "./blog/post-20.mjs";

export const POSTS = [
  post01,
  post02,
  post03,
  post04,
  post05,
  post06,
  post07,
  post08,
  post09,
  post10,
  post11,
  post12,
  post13,
  post14,
  post15,
  post16,
  post17,
  post18,
  post19,
  post20,
]
  .filter(Boolean)
  .sort((a, b) => (a.published < b.published ? 1 : -1));

export const CATEGORY_ORDER = [
  "Results guides",
  "Draw guides",
  "Prize & claims",
  "Verification",
  "Tools & data",
  "Safe play",
];

export function postUrl(post) {
  return `/blog/${post.slug}/`;
}

export function stripTags(value) {
  return String(value || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function wordCount(post) {
  const chunks = [...(post.intro || [])];
  for (const section of post.sections || []) {
    chunks.push(...(section.paragraphs || []));
    chunks.push(...(section.list || []));
    if (section.table) {
      chunks.push(...(section.table.head || []));
      for (const row of section.table.rows || []) chunks.push(...row);
      if (section.table.caption) chunks.push(section.table.caption);
    }
    if (section.note) chunks.push(section.note);
  }
  chunks.push(...(post.takeaways || []));
  for (const [q, a] of post.faq || []) chunks.push(q, a);
  return chunks.map(stripTags).join(" ").split(/\s+/).filter(Boolean).length;
}

export function readingTime(post) {
  return post.readingTime || Math.max(6, Math.round(wordCount(post) / 220));
}

export function categorySlug(category) {
  return String(category || "guides")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function categoryAnchor(category) {
  return `cat-${categorySlug(category)}`;
}

function metaLine(post, { compact = false } = {}) {
  return `<div class="post-meta${compact ? " compact" : ""}">
    <span class="post-cat">${esc(post.category)}</span>
    <time datetime="${esc(post.published)}">${compact ? "Published" : "Published"} ${esc(shortDate(post.published))}</time>
    <time datetime="${esc(post.updated)}">Updated ${esc(shortDate(post.updated))}</time>
    <span>${readingTime(post)} min read</span>
  </div>`;
}

function cover(post, { eager = false, className = "" } = {}) {
  return `<img class="post-cover${className ? " " + className : ""}" src="${esc(post.hero)}" alt="${esc(post.heroAlt || post.title)}" width="1200" height="630"${eager ? "" : ' loading="lazy"'} decoding="async">`;
}

function postCard(post) {
  return `<article class="post-card">
    <a class="post-card-media" href="${postUrl(post)}" tabindex="-1" aria-hidden="true">${cover(post)}</a>
    <div class="post-card-body">
      <div class="post-meta compact">
        <span class="post-cat">${esc(post.category)}</span>
        <time datetime="${esc(post.published)}">${esc(shortDate(post.published))}</time>
        <span>${readingTime(post)} min</span>
      </div>
      <h3><a href="${postUrl(post)}">${esc(post.title)}</a></h3>
      <p>${esc(post.description)}</p>
      <a class="link-arrow" href="${postUrl(post)}">Read the guide ${icon("arrow")}</a>
    </div>
  </article>`;
}

/* ------------------------------------------------------------------ */
/* index                                                               */
/* ------------------------------------------------------------------ */

export function blogIndexPage() {
  const featured = POSTS[0];
  const totalWords = POSTS.reduce((sum, post) => sum + wordCount(post), 0);
  const categories = CATEGORY_ORDER.filter((category) =>
    POSTS.some((post) => post.category === category),
  );
  const latestDate = POSTS.reduce(
    (latest, post) => (post.updated > latest ? post.updated : latest),
    POSTS[0]?.updated || LATEST_DATE,
  );

  const body = `
<section class="page-hero blog-hero">
  <div class="wrap">
    <span class="eyebrow"><span class="live-dot gold"></span> The Lottery Sambad journal · updated ${esc(prettyDate(latestDate))}</span>
    <h1>Lottery Sambad guides, <em>explained properly</em>.</h1>
    <p>Twenty long-form guides about the 1 PM, 6 PM and 8 PM draws — how results are published, how the gazette check works, how prizes and claims work, and how to read every number without falling for a fake forward.</p>
    <div class="meta-row">
      <span>${icon("book")} ${POSTS.length} in-depth guides</span>
      <span>${icon("clock")} ${Math.round(totalWords / 1000)}k+ words</span>
      <span>${icon("calendar")} Updated ${esc(prettyDate(latestDate))}</span>
      <span>${icon("shield")} Source-checked</span>
    </div>
    <div class="hero-actions" style="margin-top:18px">
      <a class="btn btn-primary" href="#all-guides">Browse all guides ${icon("arrow")}</a>
      <a class="btn btn-ghost" href="/">Today’s results</a>
    </div>
  </div>
</section>

<section class="section" id="all-guides">
  <div class="wrap">
    <div class="section-head">
      <div>
        <span class="eyebrow">Start here · ${esc(shortDate(latestDate))}</span>
        <h2>The latest guide</h2>
        <p>New and updated explainers are published here first. Every article shows both its publication date and the date it was last reviewed.</p>
      </div>
    </div>
    <article class="post-feature">
      <a class="post-feature-media" href="${postUrl(featured)}" tabindex="-1" aria-hidden="true">${cover(featured, { eager: true })}</a>
      <div class="post-feature-body">
        ${metaLine(featured)}
        <h2><a href="${postUrl(featured)}">${esc(featured.h1 || featured.title)}</a></h2>
        <p>${esc(featured.description)}</p>
        <a class="btn btn-primary" href="${postUrl(featured)}">Read the guide ${icon("arrow")}</a>
      </div>
    </article>

    <div class="category-chips" aria-label="Guide categories">
      ${categories
        .map(
          (category) =>
            `<a class="pill" href="#${categoryAnchor(category)}">${esc(category)} <span>${POSTS.filter((p) => p.category === category).length}</span></a>`,
        )
        .join("")}
    </div>

    ${categories
      .map(
        (category) => `<section class="blog-category" id="${categoryAnchor(category)}">
          <div class="section-head">
            <div>
              <span class="eyebrow">${esc(category)}</span>
              <h2>${esc(category)}</h2>
            </div>
          </div>
          <div class="post-grid">${POSTS.filter((post) => post.category === category)
            .map(postCard)
            .join("")}</div>
        </section>`,
      )
      .join("")}
  </div>
</section>

<section class="section section-alt" id="about-blog">
  <div class="wrap two-col">
    <div class="prose">
      <span class="eyebrow">Editorial standards</span>
      <h2>Why these guides exist</h2>
      <p>Most Lottery Sambad pages are built to capture a search, not to answer a question. They repeat the same three numbers, hide the source and leave the reader to work out the rest. This journal is the opposite: each guide takes one real problem — reading a series, checking a claim, understanding TDS, finding an old result — and explains it end to end.</p>
      <p>Every article is written for Indian readers, uses IST times and ₹ amounts, and links back to the live result pages and the <a href="/about/#methodology">verification methodology</a>. We do not publish predicted numbers, “sure shot” tips or paid picks. Lottery draws are random; anyone who claims otherwise is selling something.</p>
      <h3>How we keep it current</h3>
      <p>Articles are reviewed whenever the site changes, and each page carries a visible <strong>updated</strong> date. Draw schedules, prize rules and tax rules can change; if you spot something out of date, email us and we will correct it. The <a href="/about/#sources">official sources page</a> lists the gazettes we use.</p>
      <h3>What you will not find here</h3>
      <p>No “target numbers”, no WhatsApp groups, no advance-fee agents, no claims that a past pattern predicts the next draw. If a page ever asks you to pay to release a prize, it is not us and it is not the lottery department. Read the <a href="/blog/lottery-sambad-result-scams/">scam guide</a> before you share any personal detail.</p>
    </div>
    <aside class="side-stack">
      <div class="side-card">
        <h3>${icon("calendar")} Freshness at a glance</h3>
        <p class="side-note">Latest article update<br><strong>${esc(prettyDate(latestDate))}</strong></p>
        <p class="side-note">Latest result date<br><strong>${esc(prettyDate(LATEST_DATE))}</strong></p>
        <a class="btn btn-primary btn-small" href="/">Open today’s results ${icon("arrow")}</a>
      </div>
      <div class="side-card">
        <h3>${icon("ticket")} Check a ticket</h3>
        <p class="side-note">Compare your 5-digit number and series against all five prize tiers — in your browser, with no upload.</p>
        <a class="btn btn-ghost btn-small" href="/checker/">Open the ticket checker ${icon("arrow")}</a>
      </div>
      <div class="side-card">
        <h3>${icon("chart")} Explore the data</h3>
        <p class="side-note">Number frequency, slot counts and the rolling 30-day archive.</p>
        <a class="btn btn-ghost btn-small" href="/statistics/">Number statistics ${icon("arrow")}</a>
      </div>
    </aside>
  </div>
</section>
`;

  const jsonLd = [
    {
      "@type": "CollectionPage",
      "@id": canonical("/blog/") + "#collection",
      name: "Lottery Sambad guides and explainers",
      description:
        "Twenty long-form guides about Lottery Sambad results, prize claims, verification and responsible play.",
      url: canonical("/blog/"),
      isPartOf: { "@id": SITE + "/#website" },
      inLanguage: "en-IN",
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" },
        { "@type": "ListItem", position: 2, name: "Blog", item: canonical("/blog/") },
      ],
    },
  ];

  return layout({
    title: "Lottery Sambad Guides & Explainers — 20 In-Depth Articles",
    description:
      "Original Lottery Sambad guides: result timings, ticket checking, prize structure, gazette verification, claims, tax and responsible play. Updated 4 December 2026.",
    path: "/blog/",
    body,
    ogType: "website",
    active: "/blog/",
    keywords: [
      "lottery sambad guide",
      "how to check lottery sambad ticket",
      "lottery sambad prize claim",
      "lottery sambad verification",
      "lottery sambad result time table",
      "lottery winnings tax india",
    ],
    jsonLd,
  });
}

/* ------------------------------------------------------------------ */
/* article                                                             */
/* ------------------------------------------------------------------ */

function renderTable(table) {
  if (!table || !table.head?.length) return "";
  return `<div class="table-scroll"><table class="post-table">
    ${table.caption ? `<caption>${esc(table.caption)}</caption>` : ""}
    <thead><tr>${table.head.map((cell) => `<th scope="col">${esc(cell)}</th>`).join("")}</tr></thead>
    <tbody>${(table.rows || [])
      .map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join("")}</tr>`)
      .join("")}</tbody>
  </table></div>`;
}

function renderSections(post) {
  return (post.sections || [])
    .map(
      (section, i) => `<section class="post-section" id="section-${i + 1}">
        <h2>${esc(section.h2)}</h2>
        ${(section.paragraphs || []).map((paragraph) => `<p>${paragraph}</p>`).join("")}
        ${section.list?.length ? `<ul>${section.list.map((item) => `<li>${item}</li>`).join("")}</ul>` : ""}
        ${renderTable(section.table)}
        ${section.note ? `<aside class="post-note">${section.note}</aside>` : ""}
      </section>`,
    )
    .join("");
}

function relatedPosts(post) {
  const same = POSTS.filter((item) => item.slug !== post.slug && item.category === post.category);
  const rest = POSTS.filter((item) => item.slug !== post.slug && item.category !== post.category);
  return [...same, ...rest].slice(0, 3);
}

export function blogPostPage(post) {
  const url = canonical(postUrl(post));
  const words = wordCount(post);
  const published = `${post.published}T09:00:00+05:30`;
  const updated = `${post.updated}T09:00:00+05:30`;
  const toc = (post.sections || [])
    .map(
      (section, i) =>
        `<li><a href="#section-${i + 1}">${esc(section.h2)}</a></li>`,
    )
    .join("");

  const body = `
<article class="post">
  <header class="post-hero">
    <div class="wrap post-hero-in">
      ${breadcrumb([
        ["/", "Home"],
        ["/blog/", "Guides"],
        [postUrl(post), post.title],
      ])}
      <div class="post-meta">
        <span class="post-cat">${esc(post.category)}</span>
        <time datetime="${esc(post.published)}">Published ${esc(prettyDate(post.published))}</time>
        <time datetime="${esc(post.updated)}">Updated ${esc(prettyDate(post.updated))}</time>
        <span>${readingTime(post)} min read</span>
      </div>
      <h1>${esc(post.h1 || post.title)}</h1>
      <p class="post-standfirst">${esc(post.description)}</p>
      <figure class="post-figure">
        ${cover(post, { eager: true })}
        <figcaption>${esc(post.heroAlt || post.title)} · Updated ${esc(prettyDate(post.updated))}</figcaption>
      </figure>
    </div>
  </header>

  <div class="wrap post-layout">
    <aside class="post-aside">
      <nav class="toc" aria-label="On this page">
        <h2>In this guide</h2>
        <ol>${toc}</ol>
      </nav>
      <div class="side-card post-aside-card">
        <h3>${icon("ticket")} Check a ticket</h3>
        <p class="side-note">Enter your 5-digit number and series. The checker compares all five prize tiers in your browser.</p>
        <a class="btn btn-primary btn-small" href="/checker/">Open checker ${icon("arrow")}</a>
      </div>
      <div class="side-card post-aside-card">
        <h3>${icon("calendar")} Today</h3>
        <p class="side-note">Latest result date<br><strong>${esc(prettyDate(LATEST_DATE))}</strong></p>
        <a class="btn btn-ghost btn-small" href="/">Today’s results ${icon("arrow")}</a>
      </div>
    </aside>

    <div class="post-body">
      <div class="post-intro">${(post.intro || []).map((paragraph) => `<p>${paragraph}</p>`).join("")}</div>
      ${renderSections(post)}

      ${
        post.takeaways?.length
          ? `<aside class="takeaways"><h2>Key takeaways</h2><ul>${post.takeaways
              .map((item) => `<li>${item}</li>`)
              .join("")}</ul></aside>`
          : ""
      }

      ${
        post.faq?.length
          ? `<section class="post-section" id="faq"><h2>Frequently asked questions</h2><div class="faq-list">${post.faq
              .map(
                ([q, a], i) =>
                  `<details class="faq-item"${i === 0 ? " open" : ""}><summary>${q}</summary><div class="answer">${a}</div></details>`,
              )
              .join("")}</div></section>`
          : ""
      }

      <footer class="post-footer">
        <div class="post-author">
          <span class="ic">${icon("shield")}</span>
          <div>
            <h2>Reviewed by the ${esc(SITE_NAME)} editorial team</h2>
            <p>Written from official gazettes, published draw data and the site’s own verification logs. Last reviewed on ${esc(prettyDate(post.updated))}. Spotted an error? <a href="/contact/">Tell us</a> — corrections are published with a visible update date.</p>
          </div>
        </div>
        <div class="post-cta">
          <div>
            <span class="eyebrow">Put it into practice</span>
            <h2>Check today’s Lottery Sambad result</h2>
            <p>Live 1 PM, 6 PM and 8 PM numbers, full prize tables, result images and PDFs — updated through the day.</p>
          </div>
          <div class="hero-actions">
            <a class="btn btn-primary" href="/">Today’s results ${icon("arrow")}</a>
            <a class="btn btn-ghost" href="/checker/">Check my ticket</a>
          </div>
        </div>
      </footer>
    </div>
  </div>
</article>

<section class="section section-alt" id="related">
  <div class="wrap">
    <div class="section-head">
      <div>
        <span class="eyebrow">Keep reading · updated ${esc(prettyDate(post.updated))}</span>
        <h2>Related guides</h2>
      </div>
      <a class="link-arrow" href="/blog/">All guides ${icon("arrow")}</a>
    </div>
    <div class="post-grid">${relatedPosts(post).map(postCard).join("")}</div>
  </div>
</section>
`;

  const jsonLd = [
    {
      "@type": "Article",
      "@id": url + "#article",
      headline: post.title,
      name: post.h1 || post.title,
      description: post.description,
      image: SITE + post.hero,
      datePublished: published,
      dateModified: updated,
      wordCount: words,
      articleSection: post.category,
      keywords: (post.keywords || []).join(", "),
      inLanguage: "en-IN",
      author: {
        "@type": "Organization",
        name: SITE_NAME + " editorial team",
        url: SITE + "/about/",
      },
      publisher: { "@id": SITE + "/#organization" },
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      isPartOf: { "@id": SITE + "/#website" },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" },
        { "@type": "ListItem", position: 2, name: "Guides", item: SITE + "/blog/" },
        { "@type": "ListItem", position: 3, name: post.title, item: url },
      ],
    },
  ];

  if (post.faq?.length) {
    jsonLd.push({
      "@type": "FAQPage",
      mainEntity: post.faq.map(([q, a]) => ({
        "@type": "Question",
        name: stripTags(q),
        acceptedAnswer: { "@type": "Answer", text: stripTags(a) },
      })),
    });
  }

  return layout({
    title: post.title,
    description: post.description,
    path: postUrl(post),
    body,
    ogImage: post.hero,
    ogType: "article",
    active: "/blog/",
    keywords: post.keywords,
    article: {
      published,
      modified: updated,
      section: post.category,
      tags: post.keywords,
    },
    jsonLd,
  });
}

export function blogSitemapEntries() {
  return POSTS.map((post) => ({
    route: postUrl(post),
    lastmod: post.updated,
    priority: 0.7,
    changefreq: "monthly",
    images: [{ loc: post.hero, title: post.title }],
  }));
}
