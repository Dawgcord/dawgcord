/* SPDX-License-Identifier: AGPL-3.0-only */
import fs from "node:fs";
import path from "node:path";
import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { escapeHtml, sendSitePage } from "@spacebar/api/util";
import { instanceName } from "@spacebar/util";

const router = Router({ mergeParams: true });

interface Project {
    name: string;
    license: string;
    url: string;
    about: string;
}

const PROJECTS: Project[] = [
    { name: "Meowcord", license: "AGPL-3.0", url: "https://github.com/meowcorded/meowcord", about: "The server __INSTANCE_NAME__ runs on: API, gateway, CDN, voice and the admin panel." },
    { name: "Spacebar", license: "AGPL-3.0", url: "https://github.com/spacebarchat/server", about: "The open source, Discord-compatible chat server Meowcord grew out of." },
    { name: "Equicord", license: "GPL-3.0", url: "https://github.com/Equicord/Equicord", about: "The client mod that loads __INSTANCE_NAME__'s own client plugins." },
    { name: "Vencord", license: "GPL-3.0", url: "https://github.com/Vendicated/Vencord", about: "The plugin system Equicord is built on." },
    { name: "Pion", license: "MIT", url: "https://github.com/pion/webrtc", about: "WebRTC in Go, behind voice, video and screen share." },
    { name: "Bun", license: "MIT", url: "https://github.com/oven-sh/bun", about: "The JavaScript runtime the server runs on." },
    { name: "Express", license: "MIT", url: "https://github.com/expressjs/express", about: "HTTP routing for the API and the website." },
    { name: "TypeORM", license: "MIT", url: "https://github.com/typeorm/typeorm", about: "Database access for PostgreSQL." },
    { name: "PostgreSQL", license: "PostgreSQL", url: "https://www.postgresql.org/", about: "Where everything is stored." },
    { name: "Cap", license: "Apache-2.0", url: "https://github.com/tiagozip/cap", about: "Private proof-of-work captcha, no tracking." },
];

interface Library {
    name: string;
    version: string;
    license: string;
    url: string | null;
}

let cached: Library[] | null = null;

const repoUrl = (repository: unknown) => {
    const raw = typeof repository === "string" ? repository : repository && typeof repository === "object" && "url" in repository ? String(repository.url) : "";
    const url = raw.replace(/^git\+/, "").replace(/\.git$/, "").replace(/^git:\/\//, "https://").replace(/^github:/, "https://github.com/");
    if (/^[\w.-]+\/[\w.-]+$/.test(url)) return `https://github.com/${url}`;
    return /^https:\/\//.test(url) ? url : null;
};

function libraries() {
    if (cached) return cached;
    const root = [path.join(__dirname, "..", "..", ".."), process.cwd()].find((dir) => fs.existsSync(path.join(dir, "node_modules"))) ?? process.cwd();
    const read = (file: string) => {
        try {
            return JSON.parse(fs.readFileSync(file, "utf8"));
        } catch {
            return null;
        }
    };
    const manifest = read(path.join(root, "package.json")) ?? read(path.join(__dirname, "..", "..", "..", "package.json")) ?? {};
    const names = Object.keys({ ...(manifest.dependencies ?? {}), ...(manifest.optionalDependencies ?? {}) }).sort((a, b) => a.localeCompare(b));
    cached = names.map((name) => {
        const pkg = read(path.join(root, "node_modules", name, "package.json")) ?? {};
        const license = typeof pkg.license === "string" ? pkg.license : Array.isArray(pkg.licenses) ? pkg.licenses.map((x: { type?: string }) => x.type).join(" OR ") : "See package";
        return { name, version: String(pkg.version ?? manifest.dependencies?.[name] ?? ""), license, url: repoUrl(pkg.repository) ?? (pkg.homepage && /^https:\/\//.test(pkg.homepage) ? pkg.homepage : null) };
    });
    return cached;
}

const named = (text: string) => text.replaceAll("__INSTANCE_NAME__", escapeHtml(instanceName()));

const page = () => {
    const libs = libraries();
    const counts = new Map<string, number>();
    for (const lib of libs) counts.set(lib.license, (counts.get(lib.license) ?? 0) + 1);
    const summary = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
    return `<main id="main" class="wrap hc-main" tabindex="-1">
<div class="hc-wrap">
<section class="hc-stats" aria-label="At a glance"><div><strong>${PROJECTS.length}</strong><span>projects we build on</span></div><div><strong>${libs.length}</strong><span>libraries in the server</span></div><div><strong>${counts.size}</strong><span>different licenses</span></div><div><strong>AGPL-3.0</strong><span>the server's own license</span></div></section>
<section class="hc-section"><h2>Projects we build on</h2><div class="hc-grid">${PROJECTS.map(
        (project) =>
            `<a class="hc-card" href="${escapeHtml(project.url)}" target="_blank" rel="noopener noreferrer"><strong>${escapeHtml(project.name)}</strong><small>${named(escapeHtml(project.about))}</small><em class="hc-license">${escapeHtml(project.license)}</em></a>`,
    ).join("")}</div></section>
<section class="hc-section" id="libraries"><h2>Third-party libraries</h2><p class="hc-muted">${libs.length} packages ship with this server. ${summary.map(([license, count]) => `${count} ${escapeHtml(license)}`).join(" · ")}</p>
<div class="hc-filter"><input type="search" placeholder="Filter packages or licenses" aria-label="Filter packages or licenses" data-license-filter /></div>
<div class="hc-table-wrap"><table class="hc-table"><thead><tr><th>Package</th><th>Version</th><th>License</th></tr></thead><tbody>${libs
        .map(
            (lib) =>
                `<tr><td>${lib.url ? `<a href="${escapeHtml(lib.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(lib.name)}</a>` : escapeHtml(lib.name)}</td><td>${escapeHtml(lib.version)}</td><td>${escapeHtml(lib.license)}</td></tr>`,
        )
        .join("")}</tbody></table></div></section>
<section class="hc-contact"><div><h2>Your rights under the AGPL</h2><p>If you use ${escapeHtml(instanceName())}, you're entitled to the source code of the server it runs, including our changes.</p></div><div class="hc-contact-buttons"><a class="hc-button" href="https://github.com/meowcorded/meowcord" target="_blank" rel="noopener noreferrer">Get the source</a><a class="hc-button hc-button-soft" href="https://www.gnu.org/licenses/agpl-3.0.html" target="_blank" rel="noopener noreferrer">Read the AGPL</a></div></section>
</div></main>`;
};

const send = (_req: Request, res: Response) =>
    sendSitePage(res, {
        path: "/licenses",
        title: "Open source",
        description: `The open source projects and licenses behind ${instanceName()}.`,
        hero: {
            title: "Built in the",
            highlight: "open",
            lead: `${escapeHtml(instanceName())} stands on open source software. The server is free software under the AGPL-3.0, and these are the projects and libraries it's made from.`,
            extra: `<div class="hero-actions"><a class="button button-primary" href="https://github.com/meowcorded/meowcord" target="_blank" rel="noopener noreferrer">Source code</a><a class="button button-secondary" href="#libraries">Third-party licenses</a></div>`,
        },
        script: "site-pages.js",
        bodyClass: "page-licenses",
        main: page(),
    });

router.get("/", route({ spacebarOnly: true, authentication: "never", description: "Open source projects and third-party licenses" }), send);

export default router;
