/* SPDX-License-Identifier: AGPL-3.0-only */
import fs from "node:fs/promises";
import path from "node:path";
import { Router, Request, Response } from "express";
import { route } from "@spacebar/api/middlewares";
import { PUBLIC_ASSETS_FOLDER, brandPage } from "@spacebar/util";

const router = Router({ mergeParams: true });
const BLOG_PAGE = path.join(PUBLIC_ASSETS_FOLDER, "blog.html");

router.get(
    "/",
    route({
        spacebarOnly: true,
        authentication: "never",
    }),
    async (_req: Request, res: Response) => {
        const page = await fs.readFile(BLOG_PAGE, "utf8");
        res.set("Cache-Control", "no-cache").type("html").send(brandPage(page));
    },
);

router.get(
    "/:postId",
    route({
        spacebarOnly: true,
        authentication: "never",
    }),
    async (_req: Request, res: Response) => {
        const page = await fs.readFile(BLOG_PAGE, "utf8");
        res.set("Cache-Control", "no-cache").type("html").send(brandPage(page));
    },
);

export default router;
