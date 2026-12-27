/* SPDX-License-Identifier: AGPL-3.0-only */
import { Request, Response, Router } from "express";
import { Config } from "@spacebar/util";

const router = Router({ mergeParams: true });

const TTL = 600_000;
const MAX_ENTRIES = 64;
const cache = new Map<string, { body: Buffer; type: string; expires: number }>();
const revision = (value: unknown) => (typeof value === "string" && /^\d{1,10}$/.test(value) ? value : null);

router.get("/", async (req: Request, res: Response) => {
    const from = revision(req.query.revision);
    const to = revision(req.query.targetRevision);
    res.set("Cache-Control", "public, max-age=600");
    if (!from || !to || !Config.get().externalRequests.discordBadDomains) return res.status(204).end();
    const key = `${from}:${to}`;
    let entry = cache.get(key);
    if (!entry || entry.expires < Date.now()) {
        const upstream = await fetch(`https://discord.com/bad-hash-delta?revision=${from}&targetRevision=${to}`, {
            signal: AbortSignal.timeout(10000),
            redirect: "error",
        }).catch(() => undefined);
        if (upstream?.ok) {
            if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value!);
            entry = { body: Buffer.from(await upstream.arrayBuffer()), type: upstream.headers.get("content-type") ?? "application/octet-stream", expires: Date.now() + TTL };
            cache.set(key, entry);
        }
    }
    if (!entry) return res.status(204).end();
    res.set("Content-Type", entry.type);
    return res.send(entry.body);
});

export default router;
