import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { WhatsNewPost, WhatsNewPostRead } from "@spacebar/database";
import { serializeWhatsNewPost } from "@spacebar/api/util/utility/whatsNew";

const router = Router({ mergeParams: true });

router.get(
    "/",
    route({
        authentication: "optional",
        description: "Fetch the latest published What's New post and the authenticated user's read state",
    }),
    async (req: Request, res: Response) => {
        const post = await WhatsNewPost.findOne({
            where: { published: true },
            order: { published_at: "DESC", created_at: "DESC" },
        });
        const hasRead = post && req.user_id
            ? Boolean(await WhatsNewPostRead.findOne({ where: { post_id: post.id, user_id: req.user_id } }))
            : false;
        res.set("Cache-Control", "no-store").json({ post: post ? serializeWhatsNewPost(post) : null, has_read: hasRead });
    },
);

export default router;
