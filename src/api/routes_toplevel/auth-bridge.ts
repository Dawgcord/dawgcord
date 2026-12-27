/* SPDX-License-Identifier: AGPL-3.0-only */
import fs from "node:fs/promises";
import path from "node:path";
import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { PUBLIC_ASSETS_FOLDER } from "@spacebar/util";

const router = Router({ mergeParams: true });

router.get(
    "/",
    route({ spacebarOnly: true, authentication: "never", description: "Private boolean-only sign-in state bridge for the Dawgcord documentation subdomain" }),
    async (_req: Request, res: Response) => {
        const page = await fs.readFile(path.join(PUBLIC_ASSETS_FOLDER, "auth-bridge.html"), "utf8");
        res.set("Cache-Control", "no-store, max-age=0");
        res.set("Content-Security-Policy", "default-src 'none'; script-src 'self'; connect-src 'self'; frame-ancestors https://docs.dawgcord.lol; base-uri 'none'");
        res.removeHeader("X-Frame-Options");
        res.type("html").send(page);
    },
);

export default router;
