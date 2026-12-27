import fs from "node:fs/promises";
import path from "node:path";
import express, { Router, Response, Request } from "express";
import { route } from "@spacebar/api/middlewares";
import { Config, PUBLIC_ASSETS_FOLDER, brandPage } from "@spacebar/util";
import { compressedStatic } from "../../util/util/CompressedStatic";

const router = Router({ mergeParams: true });
const PAGE_FOLDER = path.join(PUBLIC_ASSETS_FOLDER, "admin");

router.get(
    "/",
    route({
        spacebarOnly: true,
        authentication: "never",
    }),
    async (req: Request, res: Response) => {
        const page = await fs.readFile(path.join(PAGE_FOLDER, "index.html"), "utf8");
        const configuredDesign = Config.get().general.adminDesign;
        const design = configuredDesign === "material" || configuredDesign === "blushie" ? "material" : "classic";
        const branded = brandPage(page).replace(/<html\b([^>]*)>/i, (tag, attributes: string) =>
            /\bdata-admin-design=/.test(attributes) ? tag : `<html${attributes} data-admin-design="${design}">`,
        );
        res.set("Cache-Control", "no-cache").type("html").send(branded);
    },
);

// the page's own scripts and styles, so it works outside the bundle too (where /assets isn't served)
router.use(
    compressedStatic(PAGE_FOLDER),
    express.static(PAGE_FOLDER, {
        index: false,
        setHeaders: (res) => res.set("Cache-Control", "no-cache"),
    }),
);

export default router;
