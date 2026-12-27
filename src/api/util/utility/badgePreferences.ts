import { Badge, User } from "@spacebar/database";
import { loadStaffRoles, moderatorBadgeRole, staffBadgeRole, instanceName } from "@spacebar/util";
import { isModeratorAlumniBadge, moderatorRoleBadgeRow } from "./moderatorBadge";
import { In } from "typeorm";
import { ensureStaffBadge, STAFF_BADGE_ID } from "./staffBadge";
import { prideBadges } from "./prideBadges";
import { isSubscriptionBadge } from "./profile";

export type BadgePreferences = { order: string[]; hidden: string[] };
export type OwnedBadge = {
    id: string;
    description: string;
    icon: string;
    link?: string;
    detail_description?: string | null;
    detail_subtitle?: string | null;
    rarity?: string | null;
    accessory_text?: string[] | null;
    detail_label?: string | null;
    // Lifecycle flags are present on database-backed badges, but staff/pride
    // badges can be synthesized without these fields. Keep them optional.
    is_legacy?: boolean;
    is_unavailable?: boolean;
};

// every badge a user owns, in the default order: staff role, stored badges, pride flags.
// subscription badges are left out because profiles derive those from premium_type and they always stay visible
export async function ownedBadges(user: Pick<User, "id" | "badge_ids" | "pride_badges">): Promise<OwnedBadge[]> {
    const badges: OwnedBadge[] = [];
    if (user.badge_ids?.length) badges.push(...(await Badge.find({ where: { id: In(user.badge_ids) } })));
    const snap = await loadStaffRoles();
    const moderatorRole = badges.some(isModeratorAlumniBadge) ? null : moderatorBadgeRole(user.id, snap);
    if (moderatorRole) badges.unshift(moderatorRoleBadgeRow(moderatorRole));
    const badgeRole = user.badge_ids?.includes(STAFF_BADGE_ID) ? null : staffBadgeRole(user.id, snap);
    if (badgeRole) {
        const staffBadge = await ensureStaffBadge();
        badges.unshift({ id: `staff-role-${badgeRole.id}`, description: `${instanceName()} ${badgeRole.name}`, icon: staffBadge.icon, link: staffBadge.link });
    }
    badges.push(...prideBadges(user.pride_badges));
    return badges.filter((badge) => !isSubscriptionBadge(badge));
}

// applies the user's saved order; badges they never ordered (newly earned ones) keep their default spot after the ordered ones
export function applyBadgePreferences<T extends { id: string }>(badges: T[], prefs?: BadgePreferences | null) {
    const order = prefs?.order ?? [];
    const hidden = new Set(prefs?.hidden ?? []);
    const rank = (id: string) => {
        const index = order.indexOf(id);
        return index === -1 ? Number.MAX_SAFE_INTEGER : index;
    };
    const sorted = badges.map((badge, index) => ({ badge, index })).sort((a, b) => rank(a.badge.id) - rank(b.badge.id) || a.index - b.index);
    return sorted.map(({ badge }) => ({ badge, hidden: hidden.has(badge.id) }));
}
