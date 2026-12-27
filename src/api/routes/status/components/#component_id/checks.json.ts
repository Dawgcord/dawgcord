import { Request, Response, Router } from "express";
import { StatusCheck, StatusComponent } from "@spacebar/database";
import { route } from "@spacebar/api/middlewares";

const router = Router({ mergeParams: true });
const RANGES = { "30d": 30, "60d": 60, "90d": 90 } as const;

router.get(
    "/",
    route({ spacebarOnly: true, authentication: "never", description: "Public component monitoring check history" }),
    async (req: Request, res: Response) => {
        const componentId = req.params.component_id as string;
        const component = await StatusComponent.findOne({ where: { id: componentId }, select: { id: true } });
        if (!component) return res.status(404).json({ message: "Status component not found" });

        const range = String(req.query.range ?? "latest");
        if (range !== "latest" && !["30d", "60d", "90d"].includes(range)) return res.status(400).json({ message: "Range must be latest, 30d, 60d or 90d" });
        res.set("Cache-Control", "public, max-age=10");

        if (range === "latest") {
            const samples = await StatusCheck.find({
                where: { component_id: componentId },
                order: { checked_at: "DESC" },
                take: 50,
            });
            return res.json({ component_id: componentId, range, samples: samples.reverse() });
        }

        const days = RANGES[range as keyof typeof RANGES];
        const since = new Date(Date.now() - days * 86400000);
        // Keep the public response bounded while preserving the full-resolution data in PostgreSQL.
        const bucketSeconds = Math.max(1, Math.ceil((days * 86400) / 240));
        const samples = await StatusCheck.query(
            `SELECT "id", "component_id", "checked_at", "status", "response_ms", "http_status", "error"
             FROM (
                 SELECT "id", "component_id", "checked_at", "status", "response_ms", "http_status", "error",
                        ROW_NUMBER() OVER (
                            PARTITION BY FLOOR(EXTRACT(EPOCH FROM "checked_at") / $3)
                            ORDER BY "checked_at" DESC
                        ) AS bucket_rank
                 FROM "status_component_checks"
                 WHERE "component_id" = $1::bigint AND "checked_at" >= $2
             ) AS sampled
             WHERE bucket_rank = 1
             ORDER BY "checked_at" ASC`,
            [componentId, since, bucketSeconds],
        );
        const statsRows = await StatusCheck.query(
            `SELECT
                COUNT(*)::int AS total_checks,
                COUNT(*) FILTER (WHERE "status" = 'down')::int AS failed,
                AVG("response_ms") FILTER (WHERE "status" = 'up')::float AS avg_ms,
                MAX("response_ms") FILTER (WHERE "status" = 'up')::float AS max_ms,
                COUNT(*) FILTER (WHERE "status" = 'up' AND "response_ms" <= 50)::int AS bin_0,
                COUNT(*) FILTER (WHERE "status" = 'up' AND "response_ms" > 50 AND "response_ms" <= 100)::int AS bin_1,
                COUNT(*) FILTER (WHERE "status" = 'up' AND "response_ms" > 100 AND "response_ms" <= 200)::int AS bin_2,
                COUNT(*) FILTER (WHERE "status" = 'up' AND "response_ms" > 200 AND "response_ms" <= 500)::int AS bin_3,
                COUNT(*) FILTER (WHERE "status" = 'up' AND "response_ms" > 500 AND "response_ms" <= 1000)::int AS bin_4,
                COUNT(*) FILTER (WHERE "status" = 'up' AND "response_ms" > 1000 AND "response_ms" <= 2000)::int AS bin_5,
                COUNT(*) FILTER (WHERE "status" = 'up' AND "response_ms" > 2000 AND "response_ms" <= 5000)::int AS bin_6,
                COUNT(*) FILTER (WHERE "status" = 'up' AND "response_ms" > 5000)::int AS bin_7
             FROM "status_component_checks"
             WHERE "component_id" = $1::bigint AND "checked_at" >= $2`,
            [componentId, since],
        );
        res.json({ component_id: componentId, range, samples, stats: statsRows[0] ?? null });
    },
);

export default router;
