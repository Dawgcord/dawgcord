import { Request, Response, Router } from "express";
import { HTTPError } from "lambert-server/HTTPError";
import { route } from "@spacebar/api/middlewares";
import { WhatsNewPost } from "@spacebar/database";
import { parseWhatsNewInput, serializeWhatsNewPost } from "@spacebar/api/util/utility/whatsNew";

const router = Router({ mergeParams: true });

router.patch(
    "/",
    route({ right: "OPERATOR", spacebarOnly: true, description: "Edit or publish a What's New post" }),
    async (req: Request, res: Response) => {
        const post = await WhatsNewPost.findOne({ where: { id: req.params.post_id as string } });
        if (!post) throw new HTTPError("What's New post not found", 404);
        const input = parseWhatsNewInput(req.body, true);
        const wasPublished = post.published;
        Object.assign(post, input);
        if (input.published === true && !wasPublished) post.published_at = new Date();
        else if (input.published === false) post.published_at = null;
        await post.save();
        res.json(serializeWhatsNewPost(post));
    },
);

router.delete(
    "/",
    route({ right: "OPERATOR", spacebarOnly: true, description: "Delete a What's New post" }),
    async (req: Request, res: Response) => {
        const post = await WhatsNewPost.findOne({ where: { id: req.params.post_id as string } });
        if (!post) throw new HTTPError("What's New post not found", 404);
        await WhatsNewPost.delete({ id: post.id });
        res.sendStatus(204);
    },
);

export default router;
