import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { StatusComponent, StatusIncident } from "@spacebar/database";
import { AdminStatusComponentUpdateSchema } from "@spacebar/schemas";
import { serializeComponent } from "@spacebar/api/util";
import { isPublicUrl } from "@spacebar/util/util/networking/PublicNetwork";

const router = Router({ mergeParams: true });

router.patch(
    "/",
    route({
        right: "OPERATOR",
        spacebarOnly: true,
        requestBody: "AdminStatusComponentUpdateSchema",
        description: "Edit a status page component",
    }),
    async (req: Request, res: Response) => {
        const body = req.body as AdminStatusComponentUpdateSchema;
        const component = await StatusComponent.findOneOrFail({
            where: { id: req.params.component_id as string },
        });
        if (body.name !== undefined) component.name = body.name.trim();
        if (body.description !== undefined) component.description = body.description?.trim() || null;
        if (body.status !== undefined) component.status = body.status;
        if (body.position !== undefined) component.position = body.position;
        if (body.monitor_url !== undefined) {
            const monitorUrl = body.monitor_url?.trim() || null;
            if (monitorUrl) {
                let parsed: URL;
                try { parsed = new URL(monitorUrl); } catch { return res.status(400).json({ message: "Enter a valid HTTP(S) monitor URL." }); }
                if (parsed.username || parsed.password || !(await isPublicUrl(monitorUrl)))
                    return res.status(400).json({ message: "Monitor URL must resolve to a public HTTP(S) address and must not contain credentials." });
            }
            component.monitor_url = monitorUrl;
            if (!monitorUrl) component.monitor_enabled = false;
        }
        if (body.monitor_enabled !== undefined) {
            if (body.monitor_enabled && !component.monitor_url)
                return res.status(400).json({ message: "Set a monitor URL before enabling monitoring." });
            component.monitor_enabled = body.monitor_enabled;
        }
        if (body.monitor_labels !== undefined) {
            if (!Array.isArray(body.monitor_labels) || body.monitor_labels.length > 8 || body.monitor_labels.some((label) => typeof label !== "string" || !label.trim() || label.length > 32))
                return res.status(400).json({ message: "Use up to 8 labels, each between 1 and 32 characters." });
            component.monitor_labels = body.monitor_labels.map((label) => label.trim());
        }
        if (body.monitor_method !== undefined) {
            if (!["GET", "HEAD"].includes(body.monitor_method)) return res.status(400).json({ message: "Monitor method must be GET or HEAD." });
            component.monitor_method = body.monitor_method;
        }
        if (body.monitor_interval_seconds !== undefined) {
            if (!Number.isInteger(body.monitor_interval_seconds) || body.monitor_interval_seconds < 30 || body.monitor_interval_seconds > 3600)
                return res.status(400).json({ message: "Monitor interval must be between 30 and 3600 seconds." });
            component.monitor_interval_seconds = body.monitor_interval_seconds;
        }
        if (body.monitor_timeout_ms !== undefined) {
            if (!Number.isInteger(body.monitor_timeout_ms) || body.monitor_timeout_ms < 1000 || body.monitor_timeout_ms > 30000)
                return res.status(400).json({ message: "Monitor timeout must be between 1000 and 30000 milliseconds." });
            component.monitor_timeout_ms = body.monitor_timeout_ms;
        }
        if (body.monitor_accepted_status_codes !== undefined) {
            if (!Array.isArray(body.monitor_accepted_status_codes) || body.monitor_accepted_status_codes.length > 30 || body.monitor_accepted_status_codes.some((code) => !Number.isInteger(code) || code < 100 || code > 599))
                return res.status(400).json({ message: "Accepted status codes must be HTTP codes from 100 to 599 (up to 30 codes)." });
            component.monitor_accepted_status_codes = [...new Set(body.monitor_accepted_status_codes)];
        }
        if (body.monitor_failure_window !== undefined) {
            if (!Number.isInteger(body.monitor_failure_window) || body.monitor_failure_window < 1 || body.monitor_failure_window > 20)
                return res.status(400).json({ message: "The failure window must be between 1 and 20 checks." });
            component.monitor_failure_window = body.monitor_failure_window;
        }
        if (body.monitor_failure_threshold !== undefined) {
            if (!Number.isInteger(body.monitor_failure_threshold) || body.monitor_failure_threshold < 1 || body.monitor_failure_threshold > 100)
                return res.status(400).json({ message: "The failure threshold must be between 1 and 100 percent." });
            component.monitor_failure_threshold = body.monitor_failure_threshold;
        }
        component.updated_at = new Date();
        await component.save();
        res.json(serializeComponent(component));
    },
);

router.delete(
    "/",
    route({
        right: "OPERATOR",
        spacebarOnly: true,
        description: "Remove a status page component",
        responses: { 204: {} },
    }),
    async (req: Request, res: Response) => {
        const id = req.params.component_id as string;
        await StatusComponent.findOneOrFail({ where: { id }, select: { id: true } });
        await StatusIncident.query(`UPDATE "status_incidents" SET "component_ids" = array_remove("component_ids", $1::int8)`, [id]);
        await StatusComponent.delete({ id });
        res.sendStatus(204);
    },
);

export default router;
