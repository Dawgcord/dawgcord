import { route } from "@spacebar/api/middlewares";
import { applyBadgePreferences, ownedBadges } from "@spacebar/api/util/utility/badgePreferences";
import { badgeDisplayName, badgeMetadata, resolveBadgeRarity } from "@spacebar/api/util/utility/badgeMetadata";
import { badgeSettings, mergeBadgeSettings } from "@spacebar/api/util/utility/badgeSettings";
import { User } from "@spacebar/database";
import { BadgePreferencesSchema } from "@spacebar/schemas";
import { FieldErrors } from "@spacebar/util";
import { Request, Response, Router } from "express";

const router: Router = Router({ mergeParams: true });

const load = async (user_id: string) => {
    const user = await User.createQueryBuilder("user")
        .select(["user.id", "user.badge_ids"])
        .addSelect(["user.pride_badges", "user.account_preferences"])
        .where("user.id = :user_id", { user_id })
        .getOneOrFail();
    return { user, badges: await ownedBadges(user) };
};

type BadgePreferencePayload = { order: string[]; hidden: string[] };

const respond = (badges: Awaited<ReturnType<typeof ownedBadges>>, prefs: BadgePreferencePayload) => ({
    badges: applyBadgePreferences(badges, prefs).map(({ badge, hidden }, position) => {
        const metadata = badgeMetadata(badge.description);
        return {
            id: badge.id,
            description: badgeDisplayName(badge.description),
            icon: badge.icon,
            ...(badge.link ? { link: badge.link } : {}),
            subtitle: badge.detail_subtitle?.trim() || metadata.subtitle || metadata.accessory_text?.[0] || (badge.description.toLowerCase() === "staff" || badge.description.toLowerCase() === "dawgcord staff" ? "Professional lurker" : null),
            accessory_text: badge.accessory_text?.length ? badge.accessory_text : metadata.accessory_text ?? [],
            rarity: resolveBadgeRarity(badge.description, badge.rarity),
            detail_label: (badge.is_legacy ? "Legacy Badge" : badge.detail_label?.trim() && String(badge.detail_label).trim().toLowerCase() !== "legacy badge" ? badge.detail_label.trim() : (metadata.detail_label === "Legacy Badge" ? null : metadata.detail_label || null)),
            detail_description: badge.detail_description?.trim() || metadata.description || null,
            is_legacy: badge.is_legacy === true,
            is_unavailable: badge.is_unavailable === true,
            notice: badge.is_unavailable ? (metadata.notice ?? "This badge is no longer available, but others are waiting. View your badges to see what you can unlock.") : null,
            milestone_months: metadata.milestone_months ?? null,
            hidden,
            position,
        };
    }),
});

// every badge the user owns, in their chosen order, with whether they hid it from their profile
router.get("/", route({ responses: { 200: {} } }), async (req: Request, res: Response) => {
    const { user, badges } = await load(req.user_id);
    const settings = badgeSettings(user);
    res.json(respond(badges, { order: settings.display_order, hidden: settings.hidden_badges }));
});

const save = async (req: Request, res: Response) => {
    const { badges: requested } = req.body as BadgePreferencesSchema;
    const { user, badges } = await load(req.user_id);
    const owned = new Set(badges.map((badge) => badge.id));

    if (!Array.isArray(requested) || requested.length > owned.size || requested.some((entry) => typeof entry?.id !== "string" || !owned.has(entry.id) || (entry.hidden !== undefined && typeof entry.hidden !== "boolean")))
        throw FieldErrors({
            badges: { code: "BASE_TYPE_INVALID", message: "Pick from the badges on your profile." },
        });

    const seen = new Set<string>();
    const entries = requested.filter((entry) => !seen.has(entry.id) && !!seen.add(entry.id));
    const current = badgeSettings(user);
    const settings = mergeBadgeSettings(current, badges, {
        display_order: entries.map((entry) => entry.id),
        hidden_badges: entries.filter((entry) => entry.hidden).map((entry) => entry.id),
    });
    const prefs = { order: settings.display_order, hidden: settings.hidden_badges };

    await User.update({ id: user.id }, { account_preferences: { ...user.account_preferences, badge_settings: settings } });
    res.json(respond(badges, prefs));
};

const saveRoute = { requestBody: "BadgePreferencesSchema", responses: { 200: {}, 400: { body: "APIErrorResponse" } } } as const;
router.patch("/", route(saveRoute), save);
router.put("/", route(saveRoute), save);

export default router;
