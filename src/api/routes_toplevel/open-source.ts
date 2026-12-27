/* SPDX-License-Identifier: AGPL-3.0-only */
import { Request, Response, Router } from "express";

const router = Router({ mergeParams: true });

router.get("/", (_req: Request, res: Response) => res.redirect(301, "/licenses"));

export default router;
