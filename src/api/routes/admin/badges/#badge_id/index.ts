import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { Badge, User } from "@spacebar/database";
import { AdminBadgeUpdateSchema } from "@spacebar/schemas";
import { isModeratorAlumniBadge, syncModeratorAlumni } from "@spacebar/api/util";
import { resolveBadgeIcon, serializeBadge } from "../index";

const router = Router({ mergeParams: true });

router.patch(
    "/",
    route({
        right: "OPERATOR",
        spacebarOnly: true,
        requestBody: "AdminBadgeUpdateSchema",
        description: "Edit a profile badge",
    }),
    async (req: Request, res: Response) => {
        const body = req.body as AdminBadgeUpdateSchema;
        const badge = await Badge.findOneOrFail({ where: { id: req.params.badge_id as string } });

        const icon = await resolveBadgeIcon(body);
        if (icon) badge.icon = icon;
        if (body.description !== undefined) badge.description = body.description.trim();
        if (body.link !== undefined) Object.assign(badge, { link: body.link?.trim() || null });
        if (body.detail_description !== undefined) badge.detail_description = body.detail_description?.trim() || null;
        if (body.detail_subtitle !== undefined) badge.detail_subtitle = body.detail_subtitle?.trim() || null;
        if (body.rarity !== undefined) badge.rarity = body.rarity?.trim() || null;
        if (body.accessory_text !== undefined) badge.accessory_text = body.accessory_text?.filter((item) => item.trim()).map((item) => item.trim()) ?? null;
        if (body.detail_label !== undefined) badge.detail_label = body.detail_label?.trim() || null;
        if (body.is_legacy !== undefined) badge.is_legacy = body.is_legacy === true;
        if (body.is_unavailable !== undefined) badge.is_unavailable = body.is_unavailable === true;
        await badge.save();

        res.json(serializeBadge(badge));
    },
);

router.delete(
    "/",
    route({
        right: "OPERATOR",
        spacebarOnly: true,
        description: "Delete a profile badge and take it off everyone who has it",
        responses: { 204: {} },
    }),
    async (req: Request, res: Response) => {
        const id = req.params.badge_id as string;
        const badge = await Badge.findOneOrFail({ where: { id }, select: { id: true, icon: true } });
        const holders: { id: string }[] = isModeratorAlumniBadge(badge) ? await User.query(`SELECT "id" FROM "users" WHERE $1::int8 = ANY("badge_ids")`, [id]) : [];
        await User.query(`UPDATE "users" SET "badge_ids" = array_remove("badge_ids", $1::int8) WHERE $1::int8 = ANY("badge_ids")`, [id]);
        await Badge.delete({ id });
        await syncModeratorAlumni(holders.map((holder) => String(holder.id)));
        res.sendStatus(204);
    },
);

export default router;
