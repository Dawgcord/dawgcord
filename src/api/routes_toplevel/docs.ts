import fs from "node:fs/promises";
import path from "node:path";
import express, { Router, Response, Request } from "express";
import { route } from "@spacebar/api/middlewares";
import { PUBLIC_ASSETS_FOLDER, brandPage } from "@spacebar/util";

// The docs site (install and developer guides) at /docs. The legal pages have their own routes at /terms, /privacy, /guidelines and /third-parties.
// It is a small static app: index.html + docs.js render the markdown files in docs/content.
const router = Router({ mergeParams: true });
const PAGE_FOLDER = path.join(PUBLIC_ASSETS_FOLDER, "docs");

// Keep legacy main-domain links working after the docs portal moves to its own hostname.
router.use((req: Request, res: Response, next) => {
    const host = (req.get("host") ?? "").split(":")[0].toLowerCase();
    if (host === "dawgcord.lol" || host === "www.dawgcord.lol") {
        const suffix = req.originalUrl.replace(/^\/docs(?=\/|$)/, "") || "/";
        res.redirect(301, `https://docs.dawgcord.lol${suffix}`);
        return;
    }
    next();
});

type DocsManifest = { sections?: { id: string; docs?: { slug?: string }[] }[] };

const normalizeDocPath = (requestPath: string) => {
    let decoded = requestPath;
    try {
        decoded = decodeURIComponent(requestPath);
    } catch {
        return "";
    }
    return decoded.replace(/\/+$/, "").toLowerCase() || "/";
};

const docPaths = async () => {
    const paths = new Set(["/"]);
    try {
        const manifest = JSON.parse(await fs.readFile(path.join(PAGE_FOLDER, "content", "manifest.json"), "utf8")) as DocsManifest;
        for (const section of manifest.sections ?? [])
            for (const doc of section.docs ?? []) paths.add(normalizeDocPath(`/${section.id}/${doc.slug ?? ""}`));
    } catch {
        return null;
    }
    return paths;
};

const LEGAL_PAGES = new Set(["terms", "privacy", "guidelines", "third-parties"]);

router.get(["/legal", "/legal/:page"], (req: Request, res: Response) => {
    const page = String(req.params.page ?? "");
    res.redirect(301, `https://dawgcord.lol/${LEGAL_PAGES.has(page) ? page : "guidelines"}`);
});

router.use(
    express.static(PAGE_FOLDER, {
        index: false,
        redirect: false,
        setHeaders: (res) => res.set("Cache-Control", "no-cache"),
    }),
);

router.get(
    "/{*splat}",
    route({
        spacebarOnly: true,
        authentication: "never",
    }),
    async (req: Request, res: Response) => {
        // a missing file (anything with an extension) is a real 404, every other path is a page the docs app routes itself
        if (path.extname(req.path)) return res.sendStatus(404);
        const page = await fs.readFile(path.join(PAGE_FOLDER, "index.html"), "utf8");
        const known = await docPaths();
        res.status(!known || known.has(normalizeDocPath(req.path)) ? 200 : 404)
            .set("Cache-Control", "no-cache")
            .type("html")
            .send(brandPage(page));
    },
);

export default router;
