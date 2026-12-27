/* SPDX-License-Identifier: AGPL-3.0-only */
import { Request, Response, Router } from "express";
import { HTTPError } from "lambert-server/HTTPError";
import { route } from "@spacebar/api/middlewares";
import { APP_ERROR_PLATFORMS, deleteAppError, isAppErrorId, isAppErrorLevel, isAppErrorPlatform, listAppErrors, readAppError } from "@spacebar/api/util";

const router = Router({ mergeParams: true });

const platformOf = (value: unknown) => {
    if (!isAppErrorPlatform(value)) throw new HTTPError("Unknown platform", 404);
    return value;
};

router.get(
    "/",
    route({
        right: "OPERATOR",
        spacebarOnly: true,
        description: "Crashes, errors and warnings the apps reported, newest first. Filter by `platform` and `level`, page with `before` (an id).",
        query: {
            platform: { type: "string", required: false },
            level: { type: "string", required: false },
            before: { type: "string", required: false },
            limit: { type: "number", required: false },
        },
    }),
    async (req: Request, res: Response) => {
        const { platform, level, before, limit } = req.query;
        if (platform !== undefined && platform !== "" && !isAppErrorPlatform(platform)) throw new HTTPError("Unknown platform", 400);
        if (level !== undefined && level !== "" && !isAppErrorLevel(level)) throw new HTTPError("Unknown level", 400);
        if (before !== undefined && before !== "" && !isAppErrorId(before)) throw new HTTPError("before must be an error id", 400);
        const result = await listAppErrors({
            platform: isAppErrorPlatform(platform) ? platform : undefined,
            level: isAppErrorLevel(level) ? level : undefined,
            before: isAppErrorId(before) ? before : undefined,
            limit: Number(limit) || undefined,
        });
        res.json({ ...result, platforms: APP_ERROR_PLATFORMS });
    },
);

router.get("/:platform/:id", route({ right: "OPERATOR", spacebarOnly: true, description: "One app error report in full" }), async (req: Request, res: Response) => {
    const platform = platformOf(req.params.platform);
    const text = await readAppError(platform, String(req.params.id));
    if (text === null) throw new HTTPError("Report not found", 404);
    res.json({ id: req.params.id, platform, text });
});

router.delete("/:platform/:id", route({ right: "OPERATOR", spacebarOnly: true, description: "Delete one app error report" }), async (req: Request, res: Response) => {
    const platform = platformOf(req.params.platform);
    if (!(await deleteAppError(platform, String(req.params.id)))) throw new HTTPError("Report not found", 404);
    res.sendStatus(204);
});

export default router;
