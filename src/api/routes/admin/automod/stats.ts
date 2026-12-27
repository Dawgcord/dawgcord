/* SPDX-License-Identifier: AGPL-3.0-only */
import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { AutomodAction, AutomodAppeal } from "@spacebar/database";
const router = Router({ mergeParams: true });
router.get("/", route({ right: "VIEW_MODERATION", spacebarOnly: true,
    query: { days: { type: "number", required: false } }, description: "Moderation rule results and pending appeals." }),
    async (req: Request, res: Response) => {
        const days = Math.max(1, Math.min(365, Math.floor(Number(req.query.days) || 30)));
        const after = new Date(Date.now() - days * 86400_000);
        const counts = await AutomodAction.createQueryBuilder("a")
            .select("a.rule", "rule")
            .addSelect("COUNT(*)", "total")
            .addSelect("SUM(CASE WHEN a.reversed = true THEN 1 ELSE 0 END)", "reversed")
            .where("a.created_at >= :after", { after }).groupBy("a.rule").getRawMany<{ rule: string; total: string; reversed: string }>();
        res.json({ days, rules: counts.map((c) => ({ rule: c.rule, total: Number(c.total), reversed: Number(c.reversed),
            false_positive_rate: Number(c.total) ? Math.round(Number(c.reversed) / Number(c.total) * 1000) / 1000 : null })),
            pending_appeals: await AutomodAppeal.count({ where: { status: "pending" } }) });
    });
export default router;
