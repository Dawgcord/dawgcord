import { route } from "@spacebar/api/middlewares";
import { DetectableGames } from "@spacebar/api/util";
import { Request, Response, Router } from "express";

const router: Router = Router({ mergeParams: true });

router.get("/", route({ responses: { 200: {} } }), async (req: Request, res: Response) => {
    const q = typeof req.query.q === "string" ? req.query.q.slice(0, 100) : "";
    const games = await DetectableGames.search(q);
    // Autocomplete should use existing catalog art first, and only look up missing
    // icons/covers. Avoid fetching full app descriptions while the user is typing.
    const withMedia = await DetectableGames.withDiscordMedia(games, 1_000, false);
    res.json(
        withMedia.map((game) => ({
            id: game.id,
            name: game.name,
            icon: game.icon_hash || game.cover_image_hash || null,
            platform_availability: [],
        })),
    );
});

export default router;
