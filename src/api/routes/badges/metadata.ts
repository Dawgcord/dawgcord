import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { Badge } from "@spacebar/database";
import { badgeDisplayName, badgeMetadata, resolveBadgeRarity } from "@spacebar/api/util/utility/badgeMetadata";

const router = Router({ mergeParams: true });
const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
const staffLink = () => {
    const configured = process.env.STAFF_BADGE_LINK?.trim() || "https://dawgcord.lol";
    try {
        const url = new URL(configured);
        if (url.protocol === "https:" || url.protocol === "http:") return url.toString();
    } catch {
        // Use the instance website if the configured destination is invalid.
    }
    return "https://dawgcord.lol";
};

// Authenticated, read-only presentation data for the client badge details panel.
// Admin overrides win; empty fields fall back to the instance's built-in defaults.
router.get(
    "/",
    route({
        // Badge metadata contains instance-configured presentation data, so do not
        // expose the full catalogue to unauthenticated callers. The client patch
        // supplies its existing session token in the Authorization header.
        authentication: "required",
        responses: { 200: {} },
        description: "Return profile badge presentation metadata for the client",
    }),
    async (req: Request, res: Response) => {
        const requestedName = typeof req.query.name === "string" ? normalize(req.query.name) : "";
        if (!requestedName) {
            return res.status(400).json({ message: "A badge name is required." });
        }

        const allBadges = await Badge.find({ order: { description: "ASC" } });
        const badge = allBadges.find((candidate) =>
            normalize(candidate.description) === requestedName ||
            normalize(badgeDisplayName(candidate.description)) === requestedName
        );
        if (!badge) {
            return res.status(404).json({ message: "Badge metadata was not found." });
        }

        res.set("Cache-Control", "no-store").json(
            [badge].map((badge) => {
                const metadata = badgeMetadata(badge.description);
                const name = badgeDisplayName(badge.description);
                const defaultAccessories = metadata.accessory_text ?? [];
                const subtitle = badge.detail_subtitle?.trim() || metadata.subtitle || defaultAccessories[0] || null;
                const hasAccessoryOverride = Array.isArray(badge.accessory_text) && badge.accessory_text.length > 0;
                const sourceAccessories = hasAccessoryOverride ? badge.accessory_text! : defaultAccessories;
                const accessoryText = [
                    ...(subtitle ? [subtitle] : []),
                    ...sourceAccessories.filter((item, index) => {
                        const normalized = normalize(item);
                        if (normalized === normalize(subtitle ?? "")) return false;
                        // Built-in accessory arrays use their first entry as the subtitle.
                        if (!hasAccessoryOverride && index === 0 && metadata.subtitle) return false;
                        return true;
                    }),
                ];
                const isStaff = ["staff", "discord staff", "dawgcord staff"].includes(normalize(badge.description));
                return {
                    id: badge.id,
                    name,
                    aliases: [badge.description],
                    icon: badge.icon,
                    link: badge.link?.trim() || (isStaff ? staffLink() : null),
                    subtitle,
                    accessory_text: [...new Set(accessoryText)],
                    rarity: resolveBadgeRarity(badge.description, badge.rarity),
                    detail_label:
                        (badge.is_legacy ? "Legacy Badge" : badge.detail_label?.trim() && String(badge.detail_label).trim().toLowerCase() !== "legacy badge" ? badge.detail_label.trim() : (metadata.detail_label === "Legacy Badge" ? null : metadata.detail_label || null)),
                    detail_description: badge.detail_description?.trim() || metadata.description || null,
                    is_legacy: badge.is_legacy === true,
                    is_unavailable: badge.is_unavailable === true,
                    notice: badge.is_unavailable ? (metadata.notice ?? "This badge is no longer available, but others are waiting. View your badges to see what you can unlock.") : null,
                    milestone_months: metadata.milestone_months ?? null,
                };
            }),
        );
    },
);

export default router;
