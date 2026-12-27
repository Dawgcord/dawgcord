import { User } from "@spacebar/database";
import { Config, DiscordApiErrors } from "@spacebar/util";
import { arrangeBadges, badgeSettings, isStaffBadge } from "./badgeSettings";
import { localProfileBadges } from "./localBadges";
import { badgeDisplayName, badgeMetadata, resolveBadgeRarity } from "./badgeMetadata";

// the badge directory knows staff as badge 22
export const DIRECTORY_STAFF_BADGE_ID = 22;

type ProfileBadge = Awaited<ReturnType<typeof localProfileBadges>>[number];
type BadgeOwner = Pick<User, "id" | "badge_ids" | "pride_badges" | "account_preferences">;

const iconUrl = (icon: string) => `${(Config.get().cdn.endpointPublic || Config.get().api.endpointPublic || "").replace(/\/$/, "")}/badge-icons/${icon}.png`;
const DEFAULT_STAFF_BADGE_LINK = "https://dawgcord.lol";

// Override the legacy platform careers link for the Dawgcord Staff badge. Operators can set
// STAFF_BADGE_LINK in the server environment to choose a different destination.
const staffBadgeLink = () => {
    const configured = process.env.STAFF_BADGE_LINK?.trim() || DEFAULT_STAFF_BADGE_LINK;
    try {
        const url = new URL(configured);
        if (url.protocol === "https:" || url.protocol === "http:") return url.toString();
    } catch {
        // Fall back to the instance website for malformed configuration.
    }
    return DEFAULT_STAFF_BADGE_LINK;
};

export const directoryBadge = (badge: ProfileBadge, hidden: boolean) => {
    const metadata = badgeMetadata(badge.description);
    return {
        badge_id: isStaffBadge(badge) ? DIRECTORY_STAFF_BADGE_ID : badge.id,
        name: badgeDisplayName(badge.description),
        description: badge.detail_description?.trim() || metadata.description || badge.description,
        detail_description: badge.detail_description?.trim() || null,
        subtitle: badge.detail_subtitle?.trim() || metadata.subtitle || metadata.accessory_text?.[0] || null,
        accessory_text: badge.accessory_text?.length ? badge.accessory_text : metadata.accessory_text ?? [],
        rarity: resolveBadgeRarity(badge.description, badge.rarity),
        detail_label: (badge.is_legacy ? "Legacy Badge" : badge.detail_label?.trim() && String(badge.detail_label).trim().toLowerCase() !== "legacy badge" ? badge.detail_label.trim() : (metadata.detail_label === "Legacy Badge" ? null : metadata.detail_label || null)),
        is_legacy: badge.is_legacy === true,
        is_unavailable: badge.is_unavailable === true,
        notice: badge.is_unavailable ? (metadata.notice ?? "This badge is no longer available, but others are waiting. View your badges to see what you can unlock.") : null,
        owned: true,
        hidden,
        is_earnable: false,
        simple_icon_url: iconUrl(badge.icon),
        simple_icon_raster_url: iconUrl(badge.icon),
        // Additional details can be included, but lifecycle notices are gated only
        // by the persisted is_unavailable checkbox above. Never re-add a built-in
        // notice after an admin has turned that checkbox off.
        ...(metadata.milestone_months !== undefined ? { milestone_months: metadata.milestone_months } : {}),
        link: isStaffBadge(badge) ? staffBadgeLink() : badge.link ?? null,
        tiers: [],
        current_tier: null,
        next_tier: null,
        requirements: [],
        progress: [],
        obtained_at: null,
        tier_obtained_at: null,
    };
};

// the owner's badges in display order; the owner also gets the ones they hid, marked hidden
export async function badgeDirectory(user: BadgeOwner, includeHidden: boolean) {
    const { visible, hidden } = arrangeBadges(await localProfileBadges(user, true), badgeSettings(user));
    return [...visible.map((badge) => directoryBadge(badge, false)), ...(includeHidden ? hidden.map((badge) => directoryBadge(badge, true)) : [])];
}

export async function loadBadgeOwner(userId: string, viewerId: string) {
    const id = userId === "@me" ? viewerId : userId;
    if (!/^\d{1,20}$/.test(id)) throw DiscordApiErrors.UNKNOWN_USER;
    const user = await User.findOne({
        where: { id },
        select: { id: true, badge_ids: true, pride_badges: true, account_preferences: true },
    });
    if (!user) throw DiscordApiErrors.UNKNOWN_USER;
    return { user, self: user.id === viewerId };
}
