import { Request, Response, Router } from "express";
import { HTTPError } from "lambert-server/HTTPError";
import { route } from "@spacebar/api/middlewares";
import { WhatsNewPost, WhatsNewPostRead } from "@spacebar/database";

const router = Router({ mergeParams: true });

router.post(
    "/read",
    route({ authentication: "required", description: "Mark a published What's New post as read by the current user" }),
    async (req: Request, res: Response) => {
        const postId = req.params.post_id as string;
        const post = await WhatsNewPost.findOne({ where: { id: postId, published: true } });
        if (!post) throw new HTTPError("Published What's New post not found", 404);
        await WhatsNewPostRead.query(
            `INSERT INTO "whats_new_reads" ("post_id", "user_id", "read_at") VALUES ($1, $2, now()) ON CONFLICT ("post_id", "user_id") DO NOTHING`,
            [post.id, req.user_id],
        );
        res.sendStatus(204);
    },
);

export default router;
