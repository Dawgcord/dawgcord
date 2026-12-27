import fs from "node:fs/promises";
import path from "node:path";
import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { Config, PUBLIC_ASSETS_FOLDER, brandPage, instanceName } from "@spacebar/util";

const PAGES = {
    terms: { title: "Terms of Service", url: (): string | null | undefined => Config.get().general.tosPage },
    privacy: {
        title: "Privacy Policy",
        url: () => Config.get().general.privacyPage,
    },
    guidelines: {
        title: "Community Guidelines",
        url: () => Config.get().general.guidelinesPage,
    },
    "third-parties": { title: "Third-party services", url: () => undefined },
};

export const LEGAL_TABS: [string, string][] = [
    ["guidelines", "Guidelines"],
    ["report", "Report"],
    ["terms", "Terms"],
    ["privacy", "Privacy"],
    ["third-parties", "Third-party services"],
];

const LEGAL_FOLDER = () => path.join(PUBLIC_ASSETS_FOLDER, "legal");

type LegalMeta = { title?: string; description?: string; effective?: string; updated?: string };

const formatDate = (iso?: string) => {
    const date = iso ? new Date(`${iso}T00:00:00Z`) : null;
    return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "";
};

export const legalTabs = (current: string) =>
    LEGAL_TABS.map(([key, label]) => `<a href="/${key}"${key === current ? ' aria-current="page" class="on"' : ""}>${label}</a>`).join("");

const embedJson = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

const escapeHtml = (text: string) => text.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

const markLastWord = (text: string) => {
    const words = text.trim().split(/\s+/);
    const last = words.pop() ?? "";
    return `${words.length ? `${escapeHtml(words.join(" "))} ` : ""}<mark>${escapeHtml(last)}</mark>`;
};

const isWebUrl = (url?: string | null): url is string => !!url && /^https?:\/\//i.test(url.trim());

export const legalPageRouter = (kind: keyof typeof PAGES) => {
    const router = Router({ mergeParams: true });
    router.get(
        "/",
        route({
            spacebarOnly: true,
            authentication: "never",
        }),
        async (req: Request, res: Response) => {
            const { title, url } = PAGES[kind];
            const target = url();
            res.set("Cache-Control", "no-cache");
            const markdown = await fs.readFile(path.join(LEGAL_FOLDER(), `${kind}.md`), "utf8").catch(() => null);
            if (markdown) {
                const meta: LegalMeta = (await fs.readFile(path.join(LEGAL_FOLDER(), "index.json"), "utf8").then((raw) => JSON.parse(raw)[kind], () => null)) ?? {};
                const contact = Config.get().general.correspondenceEmail || "support@dawgcord.lol";
                const template = await fs.readFile(path.join(PUBLIC_ASSETS_FOLDER, "legal-page.html"), "utf8");
                const text = markdown.replaceAll("{{contact}}", contact);
                return res
                    .type("html")
                    .send(
                        brandPage(
                            template
                                .replaceAll("__TITLE_HTML__", markLastWord(meta.title ?? title))
                                .replaceAll("__TITLE__", escapeHtml(meta.title ?? title))
                                .replaceAll("__DESCRIPTION__", escapeHtml(meta.description ?? ""))
                                .replaceAll("__KIND__", kind)
                                .replace("__EFFECTIVE__", () => escapeHtml(formatDate(meta.effective)))
                                .replace("__UPDATED__", () => escapeHtml(formatDate(meta.updated)))
                                .replace("__TABS__", () => legalTabs(kind))
                                .replace("__MARKDOWN__", () => embedJson(text)),
                        ),
                    );
            }
            // External operator-configured pages remain a fallback for installations that
            // don't ship a local docs page. Avoid a 302 loop if the target is this same URL.
            if (isWebUrl(target)) {
                const destination = new URL(target.trim());
                const requestedPath = `/${kind}`;
                const normalizePath = (value: string) => value.replace(/\/+$/, "") || "/";
                const isSelfRedirect =
                    destination.host.toLowerCase() === req.get("host")?.toLowerCase() &&
                    normalizePath(destination.pathname) === requestedPath;
                if (!isSelfRedirect) return res.redirect(302, target.trim());
            }
            const { correspondenceEmail, frontPage } = Config.get().general;
            const contact = correspondenceEmail
                ? `<p>Questions about how this instance is run can be sent to <a href="mailto:${escapeHtml(correspondenceEmail)}">${escapeHtml(correspondenceEmail)}</a>.</p>`
                : "";
            const page = await fs.readFile(path.join(PUBLIC_ASSETS_FOLDER, "legal.html"), "utf8");
            // the operator's own document lives in assets/public/legal/<kind>.html (an html fragment, no <html> or <body>)
            const document = await fs.readFile(path.join(PUBLIC_ASSETS_FOLDER, "legal", `${kind}.html`), "utf8").catch(() => null);
            const raw = document?.trim() || "<p>The operators of __INSTANCE_NAME__ have not published this document yet.</p>";
            // every <h2> gets an anchor and a line in the table of contents at the top of the page
            const headings: string[] = [];
            const body = raw.replace(/<h2>([\s\S]*?)<\/h2>/g, (_, text: string) => `<h2 id="s${headings.push(text)}">${text}</h2>`);
            const toc = headings.length > 1 ? `<nav class="toc" aria-label="Contents"><p class="toc-title">On this page</p><ul>${headings.map((text, i) => `<li><a href="#s${i + 1}">${text}</a></li>`).join("")}</ul></nav>` : "";
            res.type("html").send(
                brandPage(
                    page
                        .replace("__TOC__", () => toc)
                        .replace("__BODY__", () => body)
                        .replaceAll("__INSTANCE_NAME__", escapeHtml(instanceName()))
                        .replaceAll("__TITLE__", escapeHtml(title))
                        .replaceAll("__HOME__", escapeHtml(isWebUrl(frontPage) ? frontPage.trim() : "/"))
                        .replace("__CONTACT__", () => contact),
                ),
            );
        },
    );
    return router;
};
