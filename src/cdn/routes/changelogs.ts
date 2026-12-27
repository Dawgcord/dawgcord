/* SPDX-License-Identifier: AGPL-3.0-only */
import { Request, Response, Router } from "express";

const router = Router({ mergeParams: true });

router.get("/:file", (req: Request, res: Response) => {
    const file = String(req.params.file);
    res.set("Cache-Control", "public, max-age=3600");
    if (/^config_\d+\.json$/.test(file)) return res.json({});
    return res.status(404).json({ message: "Unknown changelog", code: 0 });
});

router.get("/:platform/:id/:locale", (_req: Request, res: Response) => res.status(404).json({ message: "Unknown changelog", code: 0 }));

export default router;
