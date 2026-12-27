/**
 * Built-in detail metadata for badges shown in the badge directory.
 *
 * The database stores a badge's tooltip, icon, optional link and optional admin
 * detail override. These defaults let known badges have useful details without
 * requiring an operator to fill in every badge manually.
 */
export interface BadgeMetadata {
    description?: string;
    accessory_text?: string[];
    subtitle?: string;
    rarity?: string;
    detail_label?: string;
    milestone_months?: number;
    notice?: string;
    is_legacy?: boolean;
    is_unavailable?: boolean;
}

const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");

// The web client uses short/native labels for several badges while the admin
// database keeps descriptive labels. Resolve both forms to the same metadata.
const nativeBadgeAliases: Record<string, string> = {
    "nitro": "nitro starter",
    "nitro subscriber": "nitro starter",
    "nitro (subscriber)": "nitro starter",
    "nitro bronze": "nitro 1 month: bronze",
    "nitro silver": "nitro 3 months: silver",
    "nitro gold": "nitro 6 months: gold",
    "nitro platinum": "nitro 1 year: platinum",
    "nitro diamond": "nitro 2 years: diamond",
    "nitro emerald": "nitro 3 years: emerald",
    "nitro ruby": "nitro 5 years: ruby",
    "nitro opal": "nitro 6+ years: opal",
    "last meadow": "level 100 reached (april fools 2026)",
    "level 100 reached": "level 100 reached (april fools 2026)",
    "level 100 reached april fools 2026": "level 100 reached (april fools 2026)",
    "completed level 100": "level 100 reached (april fools 2026)",
    "orb apprentice": "orbs apprentice",
    "orb appearance": "orbs apprentice",
    "orbs appearance": "orbs apprentice",
};
const canonicalMetadataName = (name: string) => {
    const normalized = normalize(name);
    return nativeBadgeAliases[normalized] ?? normalized;
};

const legacyNotice = "This badge is no longer available, but others are waiting. View your badges to see what you can unlock.";

const nitroMilestones: Array<{ label: string; months: number }> = [
    { label: "Starter", months: 0 },
    { label: "Bronze", months: 1 },
    { label: "Silver", months: 3 },
    { label: "Gold", months: 6 },
    { label: "Platinum", months: 12 },
    { label: "Diamond", months: 24 },
    { label: "Emerald", months: 36 },
    { label: "Ruby", months: 60 },
    { label: "Opal", months: 72 },
];

const houseNames = new Set(["hypesquad bravery", "hypesquad brilliance", "hypesquad balance"]);

export function badgeDisplayName(name: string): string {
    const normalized = normalize(name);
    if (normalized === "staff" || normalized === "discord staff" || normalized === "dawgcord staff") return "Dawgcord Staff";
    if (normalized === "discord partner" || normalized === "dawgcord partner" || normalized === "partnered server owner") return "Dawgcord Partner";
    if (normalized === "moderator program alumni" || normalized === "moderator programs alumni") return "Moderator Programs Alumni";
    if (["last meadow", "level 100 reached", "level 100 reached (april fools 2026)", "level 100 reached april fools 2026", "completed level 100"].includes(normalized)) return "Last Meadow";
    return name;
}

/** Pride and Orbs presentation badges are cosmetic and intentionally have no rarity by default. */
export function badgeUsesNoRarityByDefault(name: string): boolean {
    const normalized = normalize(name);
    return normalized === "pride" || normalized.startsWith("pride ") || /\borbs?\b/.test(normalized);
}

/** Resolve an admin override before built-in metadata; "None" explicitly suppresses the rarity chip. */
export function resolveBadgeRarity(name: string, configuredRarity?: string | null): string | null {
    const configured = configuredRarity?.trim();
    if (configured) return configured.toLowerCase() === "none" ? null : configured;

    const builtIn = badgeMetadata(name).rarity;
    if (builtIn) return builtIn.toLowerCase() === "none" ? null : builtIn;
    return badgeUsesNoRarityByDefault(name) ? null : "Common";
}

export function badgeMetadata(name: string): BadgeMetadata {
    const normalized = canonicalMetadataName(name);

    if (normalized === "early supporter") {
        return {
            accessory_text: ["A Nitro original", "Very, very early"],
            subtitle: "A Nitro original",
            rarity: "Mythic",
            detail_label: "Legacy Badge",
            description: "Unlocked by subscribing to Nitro before October 10th, 2018, 7:20:00 PM PDT.",
            notice: legacyNotice,
        };
    }

    if (normalized === "discord partner" || normalized === "dawgcord partner" || normalized === "partnered server owner") {
        return {
            accessory_text: ["Community leader", "Lost to time"],
            subtitle: "Community leader",
            rarity: "Mythic",
            detail_label: "Legacy Badge",
            description: "Unlocked by being part of the Dawgcord Partner Program.",
            notice: legacyNotice,
        };
    }

    if (normalized === "active developer") {
        return {
            detail_label: "Developer Badge",
            rarity: "Common",
            description: "Recognizes developers who maintain an active application and meet the Active Developer badge requirements.",
        };
    }

    if (normalized === "bug hunter") {
        return {
            detail_label: "Legacy Badge",
            rarity: "Rare",
            description: "Recognizes contributions to identifying and reporting bugs on Dawgcord.",
        };
    }

    if (normalized === "gold bug hunter") {
        return {
            detail_label: "Legacy Badge",
            rarity: "Mythic",
            description: "Recognizes top contributions to Dawgcord's bug reporting program.",
        };
    }

    if (normalized === "completed a quest") {
        return {
            detail_label: "Quest Badge",
            rarity: "None",
            description: "Earned by completing an eligible Dawgcord Quest.",
        };
    }

    if (normalized === "early verified bot developer") {
        return {
            detail_label: "Legacy Badge",
            rarity: "Mythic",
            description: "Recognizes developers who participated in Dawgcord's earlier verified bot developer program.",
            notice: legacyNotice,
        };
    }

    if (normalized === "hypesquad bravery") {
        return {
            accessory_text: ["First in, no hesitation", "iykyk"],
            subtitle: "First in, no hesitation",
            rarity: "Rare",
            detail_label: "Legacy Badge",
            description: "Unlocked by taking a HypeSquad house quiz and getting sorted into Bravery.",
        };
    }

    if (houseNames.has(normalized)) {
        const house = normalized.replace("hypesquad ", "");
        const properHouse = house.charAt(0).toUpperCase() + house.slice(1);
        return {
            detail_label: "Legacy Badge",
            rarity: "Rare",
            description: `Unlocked by taking a HypeSquad house quiz and getting sorted into ${properHouse}.`,
            notice: normalized === "hypesquad bravery" ? legacyNotice : undefined,
        };
    }

    if (normalized === "hypesquad events") {
        return {
            accessory_text: ["Boots on the ground", "Lost to time"],
            subtitle: "Boots on the ground",
            detail_label: "Legacy Badge",
            rarity: "Mythic",
            description: "Unlocked by helping Dawgcord at IRL events.",
            notice: legacyNotice,
        };
    }

    if (normalized === "level 100 reached (april fools 2026)" || normalized === "level 100 reached") {
        return {
            accessory_text: ["Level 100 Reached", "April 2026"],
            subtitle: "Level 100 Reached",
            rarity: "None",
            detail_label: "Level 100 Reached",
            description: "Unlocked by participating in the 2026 Last Meadow April Fool's Day experience.",
        };
    }

    if (normalized === "moderator programs alumni" || normalized === "moderator program alumni") {
        return {
            accessory_text: ["Moderator program alumnus", "Unlocked"],
            subtitle: "Moderator program alumnus",
            detail_label: "Legacy Badge",
            rarity: "Mythic",
            description: "Recognizes alumni of Dawgcord's moderator programs.",
            notice: legacyNotice,
        };
    }

    if (normalized === "nitro" || normalized === "nitro (subscriber)" || normalized === "nitro subscriber" || normalized === "nitro starter") {
        return {
            accessory_text: ["Nitro subscriber", "Unlocked"],
            subtitle: "Nitro subscriber",
            detail_label: "Nitro",
            rarity: "None",
            description: "Stay subscribed to Nitro to level up this badge.",
            milestone_months: 0,
        };
    }

    // Badge names in this instance use labels such as "Nitro 1 month: Bronze".
    const nitroTier = normalized.match(/^nitro\s+(1 month|3 months|6 months|1 year|2 years|3 years|5 years|6\+ years):\s*(bronze|silver|gold|platinum|diamond|emerald|ruby|opal)$/);
    if (nitroTier) {
        const [, duration, tierName] = nitroTier;
        const tier = nitroMilestones.find((item) => item.label.toLowerCase() === tierName);
        const subtitle = `${duration} of Nitro`;
        return {
            accessory_text: [subtitle, "Unlocked"],
            subtitle,
            detail_label: "Nitro Subscription Milestone",
            rarity: ({ bronze: "Rare", silver: "Rare", gold: "Rare", platinum: "Rare", diamond: "Epic", emerald: "Epic", ruby: "Mythic", opal: "Mythic" } as Record<string, string>)[tierName.toLowerCase()] ?? "Common",
            description: `Unlocked after ${duration} of an active Nitro subscription. Stay subscribed to Nitro to reach the next tier.`,
            milestone_months: tier?.months,
        };
    }

    if (normalized === "orbs apprentice") {
        return {
            accessory_text: ["This is just the beginning...", "Unlocked"],
            subtitle: "This is just the beginning...",
            detail_label: "Orbs Badge",
            description: "Recognizes participation in Dawgcord's Orbs rewards program.",
        };
    }

    if (normalized === "staff" || normalized === "discord staff" || normalized === "dawgcord staff") {
        return {
            accessory_text: ["Professional lurker", "Unlocked"],
            subtitle: "Professional lurker",
            rarity: "Mythic",
            detail_label: "Staff Badge",
            description: "Unlocked by being a staff member of Dawgcord.",
        };
    }

    if (normalized === "supports commands") {
        return {
            detail_label: "Community Badge",
            description: "Recognizes support for the custom commands available on this instance.",
        };
    }

    return {};
}
