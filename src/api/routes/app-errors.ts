/* SPDX-License-Identifier: AGPL-3.0-only */
import { Request, Response, Router } from "express";
import { HTTPError } from "lambert-server/HTTPError";
import { route } from "@spacebar/api/middlewares";
import { appErrorPlatformOf, isAppErrorLevel, saveAppError } from "@spacebar/api/util";

const router = Router({ mergeParams: true });

const WINDOW_MS = 10 * 60_000;
const PER_WINDOW = 30;
const seen = new Map<string, { count: number; until: number }>();

const field = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : "");

function allow(key: string, now = Date.now()) {
    if (seen.size > 10_000) for (const [k, v] of seen) if (v.until <= now) seen.delete(k);
    const entry = seen.get(key);
    if (!entry || entry.until <= now) {
        seen.set(key, { count: 1, until: now + WINDOW_MS });
        return true;
    }
    entry.count++;
    return entry.count <= PER_WINDOW;
}

router.post(
    "/",
    route({
        authentication: "optional",
        description: "A crash, error or warning from a Dawgcord app, kept for the instance's operators (Admin → App errors).",
    }),
    async (req: Request, res: Response) => {
        const body = (req.body ?? {}) as Record<string, unknown>;
        const platform = appErrorPlatformOf(body.platform);
        if (!platform) throw new HTTPError("platform must be one of android, ios, desktop, web (windows, macos and linux count as desktop)", 400);
        if (!isAppErrorLevel(body.level)) throw new HTTPError("level must be crash, error or warning", 400);
        const message = field(body.message, 2000).trim();
        const details = field(body.details, 64 * 1024);
        if (!message && !details.trim()) throw new HTTPError("message or details is required", 400);
        if (!allow(req.user_id || req.ip || "unknown")) return res.status(429).json({ message: "Too many reports, try again later.", retry_after: 600 });
        const id = await saveAppError({
            platform,
            level: body.level,
            message,
            details,
            appVersion: field(body.app_version, 100),
            device: field(body.device, 120),
            os: field(body.os, 120) || (platform === "desktop" && typeof body.platform === "string" && body.platform !== "desktop" ? body.platform : ""),
            occurredAt: field(body.occurred_at, 40),
            userId: req.user_id ?? null,
        });
        return res.status(201).json({ id });
    },
);

export default router;
