/* SPDX-License-Identifier: AGPL-3.0-only */

import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { Guild, Member } from "@spacebar/database";
import { Config } from "@spacebar/util";

const router = Router({ mergeParams: true });

router.get(
    "/",
    route({
        spacebarOnly: true,
        description: "The instance's official server, featured at the top of Discovery",
    }),
    async (req: Request, res: Response) => {
        const id = Config.get().guild.discovery.officialGuildId?.trim();
        const guild = id
            ? await Guild.findOne({
                  where: { id },
                  select: { id: true, name: true, icon: true, banner: true, splash: true, discovery_splash: true, description: true, member_count: true, features: true },
              })
            : null;
        if (!guild) return res.json({ guild: null, joined: false });
        const [joined, online] = await Promise.all([Member.existsBy({ id: req.user_id, guild_id: guild.id }), Guild.countOnlineMembers(guild.id)]);
        res.json({
            guild: {
                id: guild.id,
                name: guild.name,
                icon: guild.icon ?? null,
                banner: guild.banner ?? null,
                splash: guild.discovery_splash ?? guild.splash ?? null,
                description: guild.description ?? null,
                features: guild.features,
                approximate_member_count: guild.member_count ?? 0,
                approximate_presence_count: online,
            },
            joined,
        });
    },
);

export default router;
