/* SPDX-License-Identifier: AGPL-3.0-only */

import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { ADMIN_PANEL_RIGHTS } from "@spacebar/api/util";
import { Config } from "@spacebar/util";

const router = Router({ mergeParams: true });

router.get(
    "/",
    route({
        spacebarOnly: true,
        description: "Whether the signed-in account may open and change Equicord in the web client",
    }),
    (req: Request, res: Response) => {
        const staffOnly = Config.get().client.equicordStaffOnly === true;
        res.set("Cache-Control", "no-store").json({ staff_only: staffOnly, allowed: !staffOnly || req.rights.any([...ADMIN_PANEL_RIGHTS]) });
    },
);

export default router;
