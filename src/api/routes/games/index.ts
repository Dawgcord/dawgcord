import { route } from "@spacebar/api/middlewares";
import { DetectableGames } from "@spacebar/api/util";
import { DiscordApplications } from "@spacebar/api/util/utility/discordApplications";
import { Request, Response, Router } from "express";

const router: Router = Router({ mergeParams: true });

router.get("/", route({ responses: { 200: {} } }), async (req: Request, res: Response) => {
    const { game_ids } = req.query;
    const ids = [game_ids]
        .flat()
        .flatMap((x) => (typeof x === "string" ? x.split(",") : []))
        .slice(0, 100);
    const games = await DetectableGames.resolve(ids);
    const found = new Set(games.map((game) => game.id));

    // Profiles can contain game/application IDs that aren't in the local detectable-game
    // snapshot. Resolve those IDs directly so they still get their name, icon and details.
    const missingIds = ids.filter((id) => !found.has(id));
    if (missingIds.length) {
        const known = await DiscordApplications.get(missingIds);
        for (const id of missingIds) {
            const app = known.get(id);
            if (!app) continue;
            games.push({
                id,
                name: app.name,
                aliases: app.aliases,
                icon_hash: app.icon,
                cover_image_hash: app.cover_image,
                description: app.description,
                summary: app.summary,
                flags: app.flags,
                hook: app.hook,
            });
        }
    }

    // Keep the response in the same order as game_ids, regardless of which data source
    // provided each game.
    const byResolvedId = new Map(games.map((game) => [game.id, game]));
    const ordered = ids.flatMap((id) => (byResolvedId.has(id) ? [byResolvedId.get(id)!] : []));
    res.json((await DetectableGames.withDiscordMedia(ordered)).map((game) => DetectableGames.toGame(game)));
});

export default router;
