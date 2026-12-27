import { Badge, User } from "@spacebar/database";
import { instanceName, loadStaffRoles, moderatorBadgeRole, staffBadgeRole } from "@spacebar/util";
import { isModeratorAlumniBadge, moderatorRoleBadgeRow } from "./moderatorBadge";
import { In } from "typeorm";
import { prideBadges } from "./prideBadges";
import { isSubscriptionBadge } from "./profile";
import { ensureStaffBadge, STAFF_BADGE_ID } from "./staffBadge";

export type ProfileBadgeSource = Pick<User, "id" | "badge_ids" | "pride_badges">;

// Every badge a user owns in the default order: staff role, stored badges, pride flags.
// Profile responses omit subscription badges because those are represented separately by premium_type;
// the badge directory can opt into them so Nitro badges still have a details page.
export async function localProfileBadges(user: ProfileBadgeSource, includeSubscriptionBadges = false) {
    const badges: { id: string; description: string; icon: string; link?: string; detail_description?: string | null; detail_subtitle?: string | null; rarity?: string | null; accessory_text?: string[] | null; detail_label?: string | null; is_legacy?: boolean; is_unavailable?: boolean }[] = [];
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
    return includeSubscriptionBadges ? badges : badges.filter((badge) => !isSubscriptionBadge(badge));
}
