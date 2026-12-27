/* SPDX-License-Identifier: AGPL-3.0-only */
import fs from "node:fs";
import path from "node:path";
import { Response } from "express";
import { brandPage, PUBLIC_ASSETS_FOLDER } from "@spacebar/util";

export const SITE_PAGES_ASSET_VERSION = "20261115-p2";

export const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const SITE_CSP =
    "default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; img-src 'self' data: https:; font-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";

let cachedShell: { mtime: number; html: string } | null = null;

function shell() {
    const file = path.join(PUBLIC_ASSETS_FOLDER, "blog.html");
    const mtime = fs.statSync(file).mtimeMs;
    if (cachedShell?.mtime !== mtime) cachedShell = { mtime, html: fs.readFileSync(file, "utf8") };
    return cachedShell.html;
}

export interface SiteHero {
    title: string;
    highlight: string;
    lead: string;
    extra?: string;
}

export interface SitePage {
    path: string;
    title: string;
    description: string;
    hero: SiteHero;
    main: string;
    bodyClass: string;
    script?: string;
}

export function renderSitePage(page: SitePage) {
    const title = escapeHtml(page.title);
    const description = escapeHtml(page.description);
    const hero = `<section class="mast-hero site-page-hero" aria-labelledby="page-title">
      <div class="wrap">
        <h1 id="page-title">${escapeHtml(page.hero.title)} <span class="gradient-text">${escapeHtml(page.hero.highlight)}</span></h1>
        <p class="lead">${page.hero.lead}</p>${page.hero.extra ?? ""}
      </div>
    </section>`;
    const scripts = page.script ? `<script src="/assets/${page.script}?v=${SITE_PAGES_ASSET_VERSION}" defer></script>` : "";
    const html = shell()
        .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${title} — __INSTANCE_NAME__</title>`)
        .replace(/<meta name="description" content="[^"]*"\s*\/?>/i, () => `<meta name="description" content="${description}" />`)
        .replace(/<meta (property|name)="(og|twitter):title" content="[^"]*"\s*\/?>/gi, (_all, attr, kind) => `<meta ${attr}="${kind}:title" content="${title} — __INSTANCE_NAME__" />`)
        .replace(/<meta (property|name)="(og|twitter):description" content="[^"]*"\s*\/?>/gi, (_all, attr, kind) => `<meta ${attr}="${kind}:description" content="${description}" />`)
        .replace(/<link rel="canonical" href="[^"]*"\s*\/?>/i, () => `<link rel="canonical" href="https://dawgcord.lol${page.path}" />`)
        .replace(/<meta property="og:url" content="[^"]*"\s*\/?>/i, () => `<meta property="og:url" content="https://dawgcord.lol${page.path}" />`)
        .replace(/<section class="mast-hero"[\s\S]*?<\/section>/, () => hero)
        .replace(/<main\b[\s\S]*?<\/main>/, () => page.main)
        .replace(/<script src="\/assets\/blog\.js[^"]*"><\/script>/, () => scripts)
        .replace(/<body class="[^"]*">/, () => `<body class="page-updates page-site ${escapeHtml(page.bodyClass)}">`)
        .replace(/<\/head>/i, () => `<link rel="stylesheet" href="/assets/site-pages.css?v=${SITE_PAGES_ASSET_VERSION}" />\n  </head>`);
    return brandPage(html);
}

export function sendSitePage(res: Response, page: SitePage, status = 200) {
    res.set("Cache-Control", "no-cache");
    res.set("X-Content-Type-Options", "nosniff");
    res.set("Content-Security-Policy", SITE_CSP);
    res.status(status).type("html").send(renderSitePage(page));
}
