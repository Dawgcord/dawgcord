/* SPDX-License-Identifier: AGPL-3.0-only */
import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { User } from "@spacebar/database";
import { FieldErrors } from "@spacebar/util";
import { isProfilePrivacy, profilePrivacy } from "@spacebar/api/util/utility/profilePrivacy";

const router: Router = Router({ mergeParams: true });

const load = (id: string) => User.findOneOrFail({ where: { id }, select: { id: true, account_preferences: true } });

router.get(
    "/",
    route({
        description: "Who sees your full profile: 0 friends and all servers, 1 friends and servers of up to 200 members, 2 friends only.",
    }),
    async (req: Request, res: Response) => {
        res.json({ level: profilePrivacy(await load(req.user_id)) });
    },
);

router.patch(
    "/",
    route({
        description: "Change who sees your full profile. Everyone else sees your avatar, banner, names, server tag and what you have in common.",
    }),
    async (req: Request, res: Response) => {
        const level = (req.body as { level?: unknown })?.level;
        if (!isProfilePrivacy(level)) throw FieldErrors({ level: { code: "BASE_TYPE_CHOICES", message: "Level must be 0, 1 or 2" } });
        const user = await load(req.user_id);
        await User.update({ id: user.id }, { account_preferences: { ...user.account_preferences, profile_privacy: level } });
        res.json({ level });
    },
);

export default router;
