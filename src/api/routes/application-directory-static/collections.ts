import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { DIRECTORY_CATEGORIES, listDirectoryApplications } from "@spacebar/api/util/handlers/Application";

const router = Router({ mergeParams: true });

const DESCRIPTIONS = {
    activities: "Games and things to do together in a call: draw, play and watch with your friends.",
    bots: "Bots you can add to your servers for moderation, music, utilities and more.",
};

router.get("/", route({}), async (_req: Request, res: Response) => {
    const sections = await Promise.all(DIRECTORY_CATEGORIES.map(async (category) => ({ category, ...(await listDirectoryApplications("", 0, 24, category.kind)) })));
    res.json(
        sections
            .filter(({ applications }) => applications.length)
            .map(({ category, applications }, position) => ({
                id: String(category.id),
                type: 1,
                position,
                platforms: 0,
                active_state: 1,
                flags: 0,
                title: category.name,
                description: DESCRIPTIONS[category.kind],
                application_directory_collection_items: applications.map((application, index) => ({
                    id: application.id,
                    type: 1,
                    position: index,
                    flags: 0,
                    image_hash: null,
                    application,
                })),
            })),
    );
});

export default router;
