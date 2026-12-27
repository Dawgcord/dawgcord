import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { WhatsNewPost } from "@spacebar/database";
import { Snowflake } from "@spacebar/util";
import { parseWhatsNewInput, serializeWhatsNewPost } from "@spacebar/api/util/utility/whatsNew";

const router = Router({ mergeParams: true });

router.get(
    "/",
    route({ right: "OPERATOR", spacebarOnly: true, description: "List What's New posts and drafts" }),
    async (_req: Request, res: Response) => {
        const posts = await WhatsNewPost.find({ order: { created_at: "DESC" }, take: 100 });
        res.json({ posts: posts.map((post) => serializeWhatsNewPost(post, true)) });
    },
);

router.post(
    "/",
    route({ right: "OPERATOR", spacebarOnly: true, description: "Create a What's New post" }),
    async (req: Request, res: Response) => {
        const input = parseWhatsNewInput(req.body);
        const now = new Date();
        const published = input.published === true;
        const post = await WhatsNewPost.create({
            id: Snowflake.generate(),
            title: input.title!,
            subtitle: input.subtitle ?? null,
            banner_url: input.banner_url ?? null,
            body: input.body!,
            social_links: input.social_links ?? [],
            published,
            created_by: req.user_id,
            published_at: published ? now : null,
            created_at: now,
        }).save();
        res.status(201).json(serializeWhatsNewPost(post, true));
    },
);

export default router;
