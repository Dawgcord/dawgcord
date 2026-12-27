import { Request, Response, Router } from "express";
import { HTTPError } from "lambert-server/HTTPError";
import { route } from "@spacebar/api/middlewares";
import { Guild, Member } from "@spacebar/database";

const router = Router({ mergeParams: true });

const PAGE_SIZE = 50;

router.get(
    "/",
    route({ right: "MANAGE_GUILDS", spacebarOnly: true, description: "List the members of a server for instance administrators. `q` matches an exact id, a username, a display name or a nickname." }),
    async (req: Request, res: Response) => {
        const guild_id = req.params.guild_id as string;
        const guild = await Guild.findOneOrFail({ where: { id: guild_id }, select: { id: true, owner_id: true } });
        const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
        if (req.query.q !== undefined && typeof req.query.q !== "string") throw new HTTPError("q must be supplied once as a string", 400);
        if (q.length > 100) throw new HTTPError("q must be no longer than 100 characters", 400);
        const after = typeof req.query.after === "string" && /^\d{1,20}$/.test(req.query.after) ? req.query.after : null;
        if (req.query.after !== undefined && !after) throw new HTTPError("Invalid member cursor", 400);

        const base = () => {
            const query = Member.createQueryBuilder("member").leftJoin("member.user", "user").where("member.guild_id = :guild_id", { guild_id });
            if (/^\d{15,20}$/.test(q)) {
                if (BigInt(q) > 9223372036854775807n) throw new HTTPError("The user id is outside the supported range", 400);
                query.andWhere("member.id = :id", { id: q });
            } else if (q) {
                const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
                query.andWhere("(user.username ILIKE :like OR user.global_name ILIKE :like OR member.nick ILIKE :like)", { like });
            }
            return query;
        };

        const query = base()
            .select([
                "member.index",
                "member.id",
                "member.nick",
                "member.joined_at",
                "member.communication_disabled_until",
                "user.id",
                "user.username",
                "user.discriminator",
                "user.global_name",
                "user.avatar",
                "user.bot",
            ])
            .orderBy("member.id", "ASC")
            .limit(PAGE_SIZE + 1);
        if (after) query.andWhere("member.id > :after", { after });

        const [rows, total] = await Promise.all([query.getMany(), base().getCount()]);
        const page = rows.slice(0, PAGE_SIZE);
        res.json({
            total,
            members: page.map((member) => ({
                user_id: member.id,
                username: member.user?.username ?? null,
                discriminator: member.user?.discriminator ?? null,
                global_name: member.user?.global_name ?? null,
                avatar: member.user?.avatar ?? null,
                bot: !!member.user?.bot,
                nick: member.nick ?? null,
                joined_at: member.joined_at,
                owner: member.id === guild.owner_id,
                timed_out_until: member.communication_disabled_until && new Date(member.communication_disabled_until) > new Date() ? member.communication_disabled_until : null,
            })),
            next_cursor: rows.length > PAGE_SIZE ? page[page.length - 1]?.id : null,
        });
    },
);

export default router;
