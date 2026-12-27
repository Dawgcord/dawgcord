import { Request, Response, Router } from "express";
import { In } from "typeorm";
import { route } from "@spacebar/api/middlewares";
import { StatusCheck, StatusComponent } from "@spacebar/database";

const router = Router({ mergeParams: true });

router.get(
    "/",
    route({
        right: "OPERATOR",
        spacebarOnly: true,
        description: "List recent uptime monitor checks for the admin dashboard",
        query: {
            component_id: { type: "string", required: false },
            status: { type: "string", required: false },
            limit: { type: "number", required: false },
        },
    }),
    async (req: Request, res: Response) => {
        const componentId = typeof req.query.component_id === "string" ? req.query.component_id : undefined;
        const status = typeof req.query.status === "string" ? req.query.status : undefined;
        if (status && status !== "up" && status !== "down") return res.status(400).json({ message: "Status must be up or down." });
        const rawLimit = Number(req.query.limit ?? 200);
        const limit = Number.isFinite(rawLimit) ? Math.min(500, Math.max(1, Math.floor(rawLimit))) : 200;
        const checks = await StatusCheck.find({
            where: { ...(componentId ? { component_id: componentId } : {}), ...(status ? { status: status as "up" | "down" } : {}) },
            order: { checked_at: "DESC", id: "DESC" },
            take: limit,
        });
        const ids = [...new Set(checks.map((check) => check.component_id))];
        const components = ids.length ? await StatusComponent.find({ where: { id: In(ids) }, select: { id: true, name: true, monitor_url: true, monitor_labels: true, monitor_method: true } }) : [];
        const byId = new Map(components.map((component) => [component.id, component]));
        res.set("Cache-Control", "no-store");
        res.json({
            checks: checks.map((check) => ({
                id: check.id,
                component_id: check.component_id,
                component_name: byId.get(check.component_id)?.name ?? "Deleted component",
                monitor_url: byId.get(check.component_id)?.monitor_url ?? null,
                labels: byId.get(check.component_id)?.monitor_labels ?? [],
                method: byId.get(check.component_id)?.monitor_method ?? "GET",
                checked_at: check.checked_at,
                status: check.status,
                response_ms: check.response_ms ?? null,
                http_status: check.http_status ?? null,
                error: check.error ?? null,
            })),
            limit,
        });
    },
);

export default router;
