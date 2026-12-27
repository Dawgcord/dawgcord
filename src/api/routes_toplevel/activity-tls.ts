/* SPDX-License-Identifier: AGPL-3.0-only */

import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { activityHostServes } from "@spacebar/api/activities/ActivityHost";

const router = Router({ mergeParams: true });

router.get(
    "/",
    route({
        spacebarOnly: true,
        authentication: "never",
    }),
    async (req: Request, res: Response) => {
        const domain = typeof req.query.domain === "string" ? req.query.domain : "";
        res.set("Cache-Control", "no-store");
        res.sendStatus(domain && (await activityHostServes(domain)) ? 200 : 404);
    },
);

export default router;
