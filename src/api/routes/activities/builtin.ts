/* SPDX-License-Identifier: AGPL-3.0-only */
import { Request, Response, Router } from "express";
import { In } from "typeorm";
import { route } from "@spacebar/api/middlewares";
import { BUILTIN_ACTIVITIES } from "@spacebar/api/activities";
import { activityHostBase, activityInstanceHost } from "@spacebar/api/activities/ActivityHost";
import { EmbeddedActivity } from "@spacebar/database";

const router = Router({ mergeParams: true });

router.get("/", route({ description: "The activities bundled with this instance, for the developer portal library" }), async (req: Request, res: Response) => {
    const keys = Object.keys(BUILTIN_ACTIVITIES);
    const rows = await EmbeddedActivity.find({ where: { builtin: In(keys) }, relations: { application: true } });
    const host = activityHostBase() || activityInstanceHost();
    res.json(
        Object.values(BUILTIN_ACTIVITIES)
            .sort((a, b) => a.shelfRank - b.shelfRank)
            .map((builtin) => {
                const row = rows.find((r) => r.builtin === builtin.key);
                return {
                    key: builtin.key,
                    name: builtin.name,
                    description: builtin.description,
                    tags: builtin.tags,
                    target: `builtin://${builtin.key}`,
                    application_id: row?.application_id ?? null,
                    icon: row?.application.icon ?? null,
                    cover_image: row?.application.cover_image ?? null,
                    on_shelf: row?.on_shelf ?? false,
                    host: row && host ? `${row.application_id}.${host}` : null,
                };
            }),
    );
});

export default router;
