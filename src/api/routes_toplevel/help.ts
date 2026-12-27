/* SPDX-License-Identifier: AGPL-3.0-only */
import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { escapeHtml, HELP_ARTICLES, HELP_CATEGORIES, helpArticle, helpCategory, HelpArticle, sendSitePage } from "@spacebar/api/util";
import { instanceName } from "@spacebar/util";

const router = Router({ mergeParams: true });

const named = (text: string) => text.replaceAll("__INSTANCE_NAME__", escapeHtml(instanceName()));
const arrow = `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.5 5 12.5 10l-5 5"/></svg>`;

const articleLink = (article: HelpArticle) =>
    `<a class="hc-article-link" href="/help/articles/${article.slug}"><span><strong>${named(escapeHtml(article.title))}</strong><small>${named(escapeHtml(article.summary))}</small></span>${arrow}</a>`;

const searchBox = (value = "") =>
    `<form class="hc-search" action="/help" method="get" role="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" name="q" value="${escapeHtml(value)}" placeholder="Search for help" aria-label="Search the Help Centre" autocomplete="off" data-hc-search /></form>`;

const indexScript = () => `<script type="application/json" id="hc-index">${searchIndex()}</script>`;

const crumbs = (items: { href?: string; label: string }[]) =>
    `<nav class="hc-crumbs" aria-label="Breadcrumb">${items.map((item) => (item.href ? `<a href="${item.href}">${named(escapeHtml(item.label))}</a>` : `<span>${named(escapeHtml(item.label))}</span>`)).join("<span aria-hidden=\"true\">›</span>")}</nav>`;

const contact = `<section class="hc-contact"><div><h2>Still need help?</h2><p>Write to <a href="mailto:support@dawgcord.lol">support@dawgcord.lol</a>, or report something that breaks the rules.</p></div><div class="hc-contact-buttons"><a class="hc-button" href="mailto:support@dawgcord.lol">Contact support</a><a class="hc-button hc-button-soft" href="/report">Report a user</a></div></section>`;

const searchIndex = () =>
    JSON.stringify(
        HELP_ARTICLES.map((article) => ({
            slug: article.slug,
            title: named(article.title),
            summary: named(article.summary),
            category: helpCategory(article.category)?.title ?? "",
            text: named(article.body.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " "),
        })),
    ).replace(/</g, "\\u003c");

const matches = (query: string) => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return HELP_ARTICLES.filter((article) => {
        const text = named(`${article.title} ${article.summary} ${article.body.replace(/<[^>]+>/g, " ")}`).toLowerCase();
        return words.every((word) => text.includes(word));
    });
};

const QUICK: [string, string][] = [
    ["account-got-hacked", "My account was hacked"],
    ["reset-password", "Forgot my password"],
    ["two-factor-authentication", "Turn on 2FA"],
    ["voice-keeps-reconnecting", "Voice keeps dropping"],
    ["screen-share-quality", "Screen share quality"],
    ["report-a-user", "Report someone"],
    ["connections", "Connect accounts"],
];

const heroSearch = (query: string) => `${searchBox(query)}<div class="hc-live" data-hc-results hidden></div>${indexScript()}`;

const home = (query: string) => {
    const results = query ? matches(query) : [];
    const resultsHtml = query
        ? `<section class="hc-section"><h2>${results.length ? `Results for “${escapeHtml(query)}”` : `Nothing found for “${escapeHtml(query)}”`}</h2><div class="hc-list">${results.map(articleLink).join("")}</div></section>`
        : "";
    return `<main id="main" class="wrap hc-main" tabindex="-1">
<div class="hc-wrap">
${resultsHtml}
<section class="hc-section hc-quick"><h2>Quick fixes</h2><div class="hc-chips">${QUICK.map(([slug, label]) => `<a class="hc-chip" href="/help/articles/${slug}">${escapeHtml(label)}</a>`).join("")}</div></section>
<section class="hc-section"><h2>Browse by topic</h2><div class="hc-grid">${HELP_CATEGORIES.map(
        (category) =>
            `<a class="hc-card" href="/help/categories/${category.id}"><span class="hc-card-icon">${category.icon}</span><strong>${escapeHtml(category.title)}</strong><small>${escapeHtml(category.blurb)}</small><em>${HELP_ARTICLES.filter((a) => a.category === category.id).length} articles</em></a>`,
    ).join("")}</div></section>
<section class="hc-section"><h2>Popular articles</h2><div class="hc-list">${HELP_ARTICLES.filter((article) => article.popular)
        .map(articleLink)
        .join("")}</div></section>
${contact}
</div>
</main>`;
};

router.get("/", route({ spacebarOnly: true, authentication: "never", description: "Help Centre" }), (req: Request, res: Response) => {
    const query = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
    sendSitePage(res, {
        path: "/help",
        title: "Help Centre",
        description: `Answers about your account, servers, voice, safety and the ${instanceName()} apps.`,
        hero: { title: "How can we", highlight: "help?", lead: `Search the ${escapeHtml(instanceName())} Help Centre, or pick a topic below.`, extra: heroSearch(query) },
        bodyClass: "page-help",
        main: home(query),
        script: "help-centre.js",
    });
});

router.get("/categories/:id", route({ spacebarOnly: true, authentication: "never", description: "Help Centre topic" }), (req: Request, res: Response) => {
    const category = helpCategory(String(req.params.id));
    if (!category) return res.redirect(302, "/help");
    sendSitePage(res, {
        path: `/help/categories/${category.id}`,
        title: `${category.title} · Help Centre`,
        description: category.blurb,
        hero: { title: "Help with", highlight: category.title.toLowerCase(), lead: escapeHtml(category.blurb), extra: heroSearch("") },
        bodyClass: "page-help",
        main: `<main id="main" class="wrap hc-main" tabindex="-1"><div class="hc-wrap hc-page">${crumbs([{ href: "/help", label: "Help Centre" }, { label: category.title }])}
<div class="hc-list">${HELP_ARTICLES.filter((article) => article.category === category.id)
            .map(articleLink)
            .join("")}</div>${contact}</div></main>`,
    });
});

router.get("/articles/:slug", route({ spacebarOnly: true, authentication: "never", description: "Help Centre article" }), (req: Request, res: Response) => {
    const article = helpArticle(String(req.params.slug));
    if (!article) return res.redirect(302, "/help");
    const category = helpCategory(article.category)!;
    const related = HELP_ARTICLES.filter((other) => other.category === article.category && other.slug !== article.slug).slice(0, 5);
    sendSitePage(res, {
        path: `/help/articles/${article.slug}`,
        title: `${named(article.title)} · Help Centre`,
        description: named(article.summary),
        hero: { title: "Help with", highlight: category.title.toLowerCase(), lead: escapeHtml(category.blurb) },
        bodyClass: "page-help page-help-article",
        main: `<main id="main" class="wrap hc-main" tabindex="-1"><div class="hc-wrap hc-page">${crumbs([{ href: "/help", label: "Help Centre" }, { href: `/help/categories/${category.id}`, label: category.title }, { label: article.title }])}
<div class="hc-article-layout"><article class="hc-article"><h1>${named(escapeHtml(article.title))}</h1><p class="hc-lead">${named(escapeHtml(article.summary))}</p><div class="hc-body">${named(article.body)}</div></article>
<aside class="hc-related"><h2>In ${escapeHtml(category.title)}</h2>${related.map((other) => `<a href="/help/articles/${other.slug}">${named(escapeHtml(other.title))}</a>`).join("")}</aside></div>${contact}</div></main>`,
    });
});

export default router;
