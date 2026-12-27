import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { StatusComponent } from "@spacebar/database";
import { AdminStatusComponentSchema } from "@spacebar/schemas";
import { serializeComponent } from "@spacebar/api/util";
import { isPublicUrl } from "@spacebar/util/util/networking/PublicNetwork";

const router = Router({ mergeParams: true });

router.get("/", route({ right: "OPERATOR", spacebarOnly: true, description: "List status page components" }), async (req: Request, res: Response) => {
    res.json((await StatusComponent.find({ order: { position: "ASC", id: "ASC" } })).map((component) => serializeComponent(component)));
});

router.post(
    "/",
    route({
        right: "OPERATOR",
        spacebarOnly: true,
        requestBody: "AdminStatusComponentSchema",
        description: "Add a status page component",
    }),
    async (req: Request, res: Response) => {
        const body = req.body as AdminStatusComponentSchema;
        const monitorUrl = body.monitor_url?.trim() || null;
        if (monitorUrl) {
            let parsed: URL;
            try { parsed = new URL(monitorUrl); } catch { return res.status(400).json({ message: "Enter a valid HTTP(S) monitor URL." }); }
            if (parsed.username || parsed.password || !(await isPublicUrl(monitorUrl)))
                return res.status(400).json({ message: "Monitor URL must resolve to a public HTTP(S) address and must not contain credentials." });
        }
        if (body.monitor_method !== undefined && !["GET", "HEAD"].includes(body.monitor_method))
            return res.status(400).json({ message: "Monitor method must be GET or HEAD." });
        if (body.monitor_interval_seconds !== undefined && (!Number.isInteger(body.monitor_interval_seconds) || body.monitor_interval_seconds < 30 || body.monitor_interval_seconds > 3600))
            return res.status(400).json({ message: "Monitor interval must be between 30 and 3600 seconds." });
        if (body.monitor_timeout_ms !== undefined && (!Number.isInteger(body.monitor_timeout_ms) || body.monitor_timeout_ms < 1000 || body.monitor_timeout_ms > 30000))
            return res.status(400).json({ message: "Monitor timeout must be between 1000 and 30000 milliseconds." });
        const labels = body.monitor_labels ?? [];
        if (!Array.isArray(labels) || labels.length > 8 || labels.some((label) => typeof label !== "string" || !label.trim() || label.length > 32))
            return res.status(400).json({ message: "Use up to 8 labels, each between 1 and 32 characters." });
        const acceptedCodes = body.monitor_accepted_status_codes ?? [];
        if (!Array.isArray(acceptedCodes) || acceptedCodes.length > 30 || acceptedCodes.some((code) => !Number.isInteger(code) || code < 100 || code > 599))
            return res.status(400).json({ message: "Accepted status codes must be HTTP codes from 100 to 599 (up to 30 codes)." });
        if (body.monitor_failure_window !== undefined && (!Number.isInteger(body.monitor_failure_window) || body.monitor_failure_window < 1 || body.monitor_failure_window > 20))
            return res.status(400).json({ message: "The failure window must be between 1 and 20 checks." });
        if (body.monitor_failure_threshold !== undefined && (!Number.isInteger(body.monitor_failure_threshold) || body.monitor_failure_threshold < 1 || body.monitor_failure_threshold > 100))
            return res.status(400).json({ message: "The failure threshold must be between 1 and 100 percent." });
        const last = await StatusComponent.findOne({
            where: {},
            order: { position: "DESC" },
            select: { position: true },
        });
        const component = await StatusComponent.create({
            name: body.name.trim(),
            description: body.description?.trim() || null,
            status: body.status ?? "operational",
            position: body.position ?? (last ? last.position + 1 : 0),
            monitor_url: monitorUrl,
            monitor_enabled: Boolean(body.monitor_enabled && monitorUrl),
            monitor_labels: labels.length ? labels.map((label) => label.trim()) : (monitorUrl ? ["HTTP(S)"] : []),
            monitor_method: body.monitor_method ?? "GET",
            monitor_interval_seconds: body.monitor_interval_seconds ?? 60,
            monitor_timeout_ms: body.monitor_timeout_ms ?? 10000,
            monitor_accepted_status_codes: [...new Set(acceptedCodes)],
            monitor_failure_window: body.monitor_failure_window ?? 5,
            monitor_failure_threshold: body.monitor_failure_threshold ?? 60,
        }).save();
        res.status(201).json(serializeComponent(component));
    },
);

export default router;
