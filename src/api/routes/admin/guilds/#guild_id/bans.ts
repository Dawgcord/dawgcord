import { Request, Response, Router } from "express";
import { HTTPError } from "lambert-server/HTTPError";
import { route } from "@spacebar/api/middlewares";
import { Ban, Guild, User } from "@spacebar/database";
import { emitEvent, GuildBanRemoveEvent } from "@spacebar/util";

const router = Router({ mergeParams: true });

// The instance panel is not subject to membership/role hierarchy, but is strictly
// restricted to accounts with the instance-wide MANAGE_GUILDS right.
router.get(
    "/",
    route({ right: "MANAGE_GUILDS", spacebarOnly: true, description: "List bans in a server for instance administrators" }),
    async (req: Request, res: Response) => {
        const guild_id = req.params.guild_id as string;
        await Guild.findOneOrFail({ where: { id: guild_id }, select: { id: true } });
        const limit = 100;
        const cursor = typeof req.query.after === "string" && /^\d{1,20}$/.test(req.query.after) ? req.query.after : null;
        if (req.query.after !== undefined && !cursor) throw new HTTPError("Invalid ban cursor", 400);
        const query = Ban.createQueryBuilder("ban")
            .leftJoinAndSelect("ban.user", "user")
            .where("ban.guild_id = :guild_id", { guild_id })
            .andWhere("ban.user_id IS DISTINCT FROM ban.executor_id")
            .orderBy("ban.user_id", "ASC")
            .take(limit + 1);
        if (cursor) query.andWhere("ban.user_id > :cursor", { cursor });
        const rows = await query.getMany();
        const more = rows.length > limit;
        const bans = rows.slice(0, limit).map((ban) => ({
            user_id: ban.user_id,
            username: ban.user?.username ?? null,
            global_name: ban.user?.global_name ?? null,
            discriminator: ban.user?.discriminator ?? null,
            avatar: ban.user?.avatar ?? null,
            reason: ban.reason ?? null,
            banned_by: ban.executor_id ?? null,
        }));
        res.json({ bans, next_cursor: more ? bans[bans.length - 1]?.user_id : null });
    },
);

router.delete(
    "/:user_id",
    route({ right: "MANAGE_GUILDS", spacebarOnly: true, description: "Remove a server ban from the instance admin panel", responses: { 204: {} } }),
    async (req: Request, res: Response) => {
        const { guild_id, user_id } = req.params as { guild_id: string; user_id: string };
        if (!/^\d{1,20}$/.test(user_id)) throw new HTTPError("Invalid user ID", 400);
        await Guild.findOneOrFail({ where: { id: guild_id }, select: { id: true } });
        const ban = await Ban.findOne({ where: { guild_id, user_id } });
        if (!ban || ban.user_id === ban.executor_id) throw new HTTPError("Ban not found", 404);
        const user = await User.getPublicUser(user_id);
        const result = await Ban.delete({ guild_id, user_id, id: ban.id });
        if (!result.affected) throw new HTTPError("Ban has already been removed", 404);
        await emitEvent({ event: "GUILD_BAN_REMOVE", guild_id, data: { guild_id, user } } satisfies GuildBanRemoveEvent);
        console.info(`[Admin/Moderation] ${req.user_id} unbanned ${user_id} from server ${guild_id}`);
        res.sendStatus(204);
    },
);

export default router;
