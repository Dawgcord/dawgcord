/* SPDX-License-Identifier: AGPL-3.0-only */

import { Request, Response, Router } from "express";
import { HTTPError } from "lambert-server/HTTPError";
import { route } from "@spacebar/api/middlewares";
import { Member, User } from "@spacebar/database";
import { getPermission } from "@spacebar/util";
import { clydeEnabledIn, clydeUserId, setClydeEnabled } from "@spacebar/api/util/utility/clydeAutoJoin";

const router = Router({ mergeParams: true });

const status = async (guild_id: string, user_id: string) => {
    const id = clydeUserId();
    const available = !!id && (await User.exists({ where: { id } }));
    const permission = await getPermission(user_id, guild_id);
    return {
        available,
        user_id: available ? id : null,
        enabled: await clydeEnabledIn(guild_id),
        in_server: available ? await Member.exists({ where: { id, guild_id } }) : false,
        can_manage: permission.has("MANAGE_GUILD"),
    };
};

router.get(
    "/",
    route({
        spacebarOnly: true,
        description: "Whether Clyde is turned on in this server",
    }),
    async (req: Request, res: Response) => {
        const { guild_id } = req.params as { guild_id: string };
        if (!(await Member.exists({ where: { id: req.user_id, guild_id } }))) throw new HTTPError("Unknown Guild", 404);
        res.json(await status(guild_id, req.user_id));
    },
);

router.patch(
    "/",
    route({
        spacebarOnly: true,
        permission: "MANAGE_GUILD",
        description: "Turn Clyde on or off in this server. Off makes Clyde leave, and he stays out until it is turned on again.",
    }),
    async (req: Request, res: Response) => {
        const { guild_id } = req.params as { guild_id: string };
        const enabled = (req.body ?? {}).enabled;
        if (typeof enabled !== "boolean") throw new HTTPError("enabled must be true or false", 400);
        await setClydeEnabled(guild_id, enabled, req.user_id);
        res.json(await status(guild_id, req.user_id));
    },
);

export default router;
