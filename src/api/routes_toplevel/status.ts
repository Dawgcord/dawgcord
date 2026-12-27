/* SPDX-License-Identifier: AGPL-3.0-only */
import fs from "node:fs/promises";
import path from "node:path";
import express, { Router, Response, Request } from "express";
import { route } from "@spacebar/api/middlewares";
import { PUBLIC_ASSETS_FOLDER, brandPage } from "@spacebar/util";

const router = Router({ mergeParams: true });
const PAGE_FOLDER = path.join(PUBLIC_ASSETS_FOLDER, "status");

router.get(
    "/",
    route({ spacebarOnly: true, authentication: "never", description: "Dawgcord service status" }),
    async (_req: Request, res: Response) => {
        const page = await fs.readFile(path.join(PAGE_FOLDER, "index.html"), "utf8");
        res.set("Cache-Control", "no-cache").type("html").send(brandPage(page));
    },
);

// Serve any status-page assets from the local status directory.
router.use(express.static(PAGE_FOLDER, { index: false, setHeaders: (res) => res.set("Cache-Control", "no-cache") }));

export default router;
