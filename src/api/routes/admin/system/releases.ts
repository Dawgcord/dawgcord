/* SPDX-License-Identifier: AGPL-3.0-only */
import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { checkReleaseFeeds, releasesFolder } from "@spacebar/util";

const router = Router({ mergeParams: true });

router.get("/", route({ right: "OPERATOR", spacebarOnly: true, description: "The app update feeds in the release folder and what would stop apps from updating" }), (req: Request, res: Response) => {
    res.json(checkReleaseFeeds(releasesFolder()));
});

export default router;
