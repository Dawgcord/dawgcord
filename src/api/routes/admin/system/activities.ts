/* SPDX-License-Identifier: AGPL-3.0-only */
import { lookup } from "node:dns/promises";
import https from "node:https";
import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { EmbeddedActivity } from "@spacebar/database";
import { activityHostBase, activityInstanceHost } from "@spacebar/api/activities/ActivityHost";

const router = Router({ mergeParams: true });

const reach = (hostname: string) =>
    new Promise<{ ok: boolean; status: number | null; error: string | null }>((resolve) => {
        const request = https.get({ hostname, path: "/.discord/prewarm", timeout: 5000, headers: { "user-agent": "Dawgcord activity host check" } }, (response) => {
            response.resume();
            const status = response.statusCode ?? 0;
            resolve({ ok: status === 204, status, error: status === 204 ? null : `The activity host answered ${status} instead of 204, so the request reached another server or site.` });
        });
        request.once("timeout", () => request.destroy(new Error("No answer within 5 seconds")));
        request.once("error", (error: NodeJS.ErrnoException) => resolve({ ok: false, status: null, error: `${error.code ? `${error.code}: ` : ""}${error.message}` }));
    });

router.get("/", route({ right: "OPERATOR", spacebarOnly: true, description: "Whether the activity host resolves and serves the built-in activities" }), async (req: Request, res: Response) => {
    const base = activityHostBase() || activityInstanceHost();
    const whiteboard = await EmbeddedActivity.findOne({ where: { builtin: "whiteboard" }, select: { application_id: true } });
    if (!base || !whiteboard) return res.json({ base, hostname: null, dns: null, https: null, wildcard: `*.${base}` });
    const hostname = `${whiteboard.application_id}.${base}`;
    const dns = await lookup(hostname, { all: true }).then(
        (addresses) => ({ ok: addresses.length > 0, addresses: addresses.map((a) => a.address), error: null as string | null }),
        (error: NodeJS.ErrnoException) => ({ ok: false, addresses: [] as string[], error: error.code === "ENOTFOUND" ? `${hostname} has no DNS record` : `${error.code ?? "DNS"}: ${error.message}` }),
    );
    res.json({ base, hostname, wildcard: `*.${base}`, dns, https: dns.ok ? await reach(hostname) : null });
});

export default router;
