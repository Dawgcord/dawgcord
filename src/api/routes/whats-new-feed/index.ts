/* SPDX-License-Identifier: AGPL-3.0-only */
import { Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { WhatsNewPost } from "@spacebar/database";
import { serializeWhatsNewPost } from "@spacebar/api/util/utility/whatsNew";

const router = Router({ mergeParams: true });

router.get(
    "/",
    route({
        authentication: "never",
        description: "List the latest published What's New posts for the public website blog",
    }),
    async (_req, res: Response) => {
        const posts = await WhatsNewPost.find({
            where: { published: true },
            order: { published_at: "DESC", created_at: "DESC" },
            take: 24,
        });
        res.set("Cache-Control", "public, max-age=60").json({ posts: posts.map((post) => serializeWhatsNewPost(post)) });
    },
);

export default router;
