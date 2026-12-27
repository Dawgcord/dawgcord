export interface AdminSettingsUpdateSchema {
    externalRequests?: {
        discordDecorations?: boolean;
        discordAssetFallback?: boolean;
        discordClientAssets?: boolean;
        discordGames?: boolean;
        discordTemplates?: boolean;
        discordStickerPacks?: boolean;
        discordBadDomains?: boolean;
        thirdParty?: boolean;
    };

    user?: { identityBlockedTerms?: string[] };

    limits?: AdminResourceLimitsSchema;
    guild?: {
        defaultFeatures?: string[];
        publicThreadsInvitable?: boolean;
        discovery?: { hideJoinedGuilds?: boolean; officialGuildId?: string | null };
    };

    general?: {
        instanceName?: string;
        instanceDescription?: string | null;
        image?: string | null;
        frontPage?: string | null;
        tosPage?: string | null;
        privacyPage?: string | null;
        guidelinesPage?: string | null;
        correspondenceEmail?: string | null;
        correspondenceUserID?: string | null;
        /** Seasonal theme for public website pages. */
        siteSeason?: "none" | "christmas" | "halloween" | "summer";
        /** Appearance of the web admin panel for every staff member. */
        adminDesign?: "classic" | "material";
    };
    client?: {
        /**
         * @maxLength 100
         */
        instanceName?: string;
        icon?: string | null;
        logo?: string | null;
        helpUrl?: string | null;
        activityApplicationHost?: string | null;
        /** Hide Equicord settings and keep the instance plugin selection for everyone without admin panel access. */
        equicordStaffOnly?: boolean;
        loadingTips?: string[] | null;
        loadingSvg?: string | null;
    };
    register?: {
        disabled?: boolean;
        allowNewRegistration?: boolean;
        requireInvite?: boolean;
        guestsRequireInvite?: boolean;
        instanceInvites?: {
            /**
             * @TJS-type integer
             * @minimum 0
             * @maximum 10000
             */
            perUser?: number;
            /**
             * @TJS-type integer
             * @minimum 0
             * @maximum 3650
             */
            minAccountAgeDays?: number;
            /**
             * @TJS-type integer
             * @minimum 1
             * @maximum 1000
             */
            maxUsesPerInvite?: number;
            /**
             * 0 lets invites last forever
             * @TJS-type integer
             * @minimum 0
             * @maximum 365
             */
            maxAgeDays?: number;
        };
        requireCaptcha?: boolean;
        allowMultipleAccounts?: boolean;
        incrementingDiscriminators?: boolean;
        /**
         * Usernames nobody can register or change to, case-insensitive. `*` matches any run of characters
         * @maxItems 1000
         */
        blacklistedUsernames?: string[];
        email?: { required?: boolean };
        /** Check sign-ups against ipdata.co and refuse the blocked threat types and ASNs */
        enableIpData?: boolean;
        /**
         * ipdata.co threat flags without the is_ prefix, e.g. tor, proxy, anonymous, datacenter, icloud_relay
         * @maxItems 32
         */
        blockIpDataCoThreatTypes?: string[];
        /**
         * ipdata.co ASN types, e.g. hosting, business
         * @maxItems 16
         */
        blockAsnTypes?: string[];
        /**
         * ASNs like AS9009
         * @maxItems 2000
         */
        blockAsns?: string[];
        dateOfBirth?: {
            /**
             * @minimum 0
             * @maximum 100
             */
            minimum?: number;
        };
        password?: {
            /**
             * @minimum 1
             * @maximum 72
             */
            minLength?: number;
            /**
             * @minimum 0
             */
            minNumbers?: number;
            /**
             * @minimum 0
             */
            minUpperCase?: number;
            /**
             * @minimum 0
             */
            minSymbols?: number;
        };
    };
    login?: {
        requireCaptcha?: boolean;
        requireVerification?: boolean;
        /** Refuse sign-ins from networks that fail the sign-up IP reputation check */
        blockVpn?: boolean;
        /** Let staff accounts sign in through a VPN when blockVpn is on */
        vpnStaffExempt?: boolean;
    };
    ipdata?: {
        /**
         * Write only. An empty string keeps the current key, null removes it.
         * @maxLength 256
         */
        apiKey?: string | null;
    };
    defaults?: { user?: { verified?: boolean } };
    passwordReset?: { requireCaptcha?: boolean };
    captcha?: {
        capMode?: "core" | "standalone";
        enabled?: boolean;
        sitekey?: string | null;
        /**
         * Write only. An empty string keeps the current secret.
         */
        secret?: string | null;
        /**
         * Base URL of a Cap Standalone server
         */
        instance?: string | null;
        /**
         * Refuse Cap core solves from headless and automated browsers
         */
        blockAutomatedBrowsers?: boolean;
        challenges?: {
            register?: AdminCapChallengeSchema;
            login?: AdminCapChallengeSchema;
            passwordReset?: AdminCapChallengeSchema;
        };
    };
    rate?: {
        enabled?: boolean;
        ip?: AdminRateLimitSchema;
        global?: AdminRateLimitSchema;
        error?: AdminRateLimitSchema;
        login?: AdminRateLimitSchema;
        register?: AdminRateLimitSchema;
    };
    e2ee?: {
        trustServerByDefault?: boolean;
        /**
         * @minimum 1024
         */
        maxEnvelopeBytes?: number;
        /**
         * @minimum 1
         */
        maxEnvelopeDevices?: number;
        /**
         * @minimum 1
         */
        pendingDeviceTtlHours?: number;
        /**
         * @minimum 1
         */
        deviceRegistrationsPerHour?: number;
        /**
         * @minimum 1
         */
        deviceUpdatesPerHour?: number;
        /**
         * @minimum 1
         */
        keyQueriesPerMinute?: number;
    };
}

export interface AdminRateLimitSchema {
    /**
     * @minimum 1
     */
    count: number;
    /**
     * Seconds
     * @minimum 1
     */
    window: number;
}

export interface AdminUserUpdateSchema {
    avatar_decoration_sku_id?: string | null;
    nameplate_sku_id?: string | null;
    collectibles_sku_ids?: string[] | null;

    /** @minLength 2
     * @maxLength 32 */
    username?: string;
    /** @maxLength 40 */
    pronouns?: string;
    /** @pattern ^data:image/ */
    avatar?: string | null;
    /** @pattern ^data:image/ */
    banner?: string | null;
    /** @minimum 0
     * @maximum 16777215 */
    accent_color?: number | null;
    theme_colors?: number[] | null;
    /**
     * @maxLength 32
     */
    global_name?: string | null;
    bio?: string;
    disabled?: boolean;
    verified?: boolean;
    /**
     * @minimum 0
     * @maximum 3
     */
    premium_type?: number;
    /**
     * Leave the premium badge off their profile without touching their premium itself
     */
    hide_premium_badge?: boolean;
    /**
     * Bitfield of instance rights, as a decimal string. Requires OPERATOR to change.
     */
    rights?: string;
    /**
     * The tag shown next to the user's name. BOT tags only render for bot accounts; AI, OFFICIAL and SYSTEM tags render for anyone.
     */
    tag?: AdminUserTag;
    /**
     * Instance badges shown on the user's profile, in display order
     */
    badge_ids?: string[];
    /**
     * Overrides the standing shown on the user's account standing page (AccountStandingState: 100 all good, 200 limited,
     * 300 very limited, 400 at risk, 500 suspended); null works it out from their active violations
     */
    account_standing?: 100 | 200 | 300 | 400 | 500 | null;
}

export interface AdminViolationActionSchema {
    /**
     * ClassificationActionType
     * @minimum 0
     */
    action_type: number;
    descriptions?: string[];
}

export interface AdminViolationCreateSchema {
    /**
     * ClassificationType, what the user broke (spam, harassment, ...)
     * @minimum 1
     */
    classification_type: number;
    /**
     * Shown to the user on their account standing page
     * @minLength 1
     * @maxLength 2000
     */
    description: string;
    actions?: AdminViolationActionSchema[];
    /**
     * How long it counts against the user; omit or null for permanent
     * @minimum 1
     */
    expires_in_days?: number | null;
}

export interface AdminViolationUpdateSchema {
    /**
     * Resolve an appeal: 2 upheld, 3 overturned (stops counting against the user); null clears the appeal
     */
    appeal_status?: 2 | 3 | null;
    /**
     * New expiry as an ISO timestamp
     */
    expires_at?: string;
}

export type AdminUserTag = "none" | "verified_bot" | "ai" | "verified_ai" | "official" | "system";

export interface AdminBadgeCreateSchema {
    /**
     * Tooltip text shown when hovering the badge
     * @minLength 1
     * @maxLength 120
     */
    description: string;
    /**
     * An existing icon hash (served from /badge-icons/<icon>.png; unknown hashes fall back to discord's CDN)
     */
    icon?: string;
    /**
     * A data: URI image to upload as the icon instead
     */
    icon_data?: string;
    link?: string | null;
    /** Optional details-page description; leave empty to use built-in badge metadata.
     * @maxLength 2000
     */
    detail_description?: string | null;
    /** Optional subtitle shown under the badge title. @maxLength 160 */
    detail_subtitle?: string | null;
    /** Optional rarity label such as Common, Uncommon, Rare, Epic, Legendary, Mythic, or None to hide rarity. @maxLength 32 */
    rarity?: string | null;
    /** Optional accessory labels shown beside the subtitle. */
    accessory_text?: string[] | null;
    /** Optional heading above the detail description. @maxLength 80 */
    detail_label?: string | null;
    /** Display the Legacy Badge label in the detail card. */
    is_legacy?: boolean;
    /** Display the standard no-longer-available notice. */
    is_unavailable?: boolean;
}

export interface AdminBadgeUpdateSchema {
    /**
     * @minLength 1
     * @maxLength 120
     */
    description?: string;
    icon?: string;
    icon_data?: string;
    link?: string | null;
    /** Optional details-page description; leave empty to use built-in badge metadata.
     * @maxLength 2000
     */
    detail_description?: string | null;
    /** Optional subtitle shown under the badge title. @maxLength 160 */
    detail_subtitle?: string | null;
    /** Optional rarity label such as Common, Uncommon, Rare, Epic, Legendary, Mythic, or None to hide rarity. @maxLength 32 */
    rarity?: string | null;
    /** Optional accessory labels shown beside the subtitle. */
    accessory_text?: string[] | null;
    /** Optional heading above the detail description. @maxLength 80 */
    detail_label?: string | null;
    /** Display the Legacy Badge label in the detail card. */
    is_legacy?: boolean;
    /** Display the standard no-longer-available notice. */
    is_unavailable?: boolean;
}

export interface AdminGuildUpdateSchema {
    /** @pattern ^data:image/ */
    icon?: string | null;
    /** @pattern ^data:image/ */
    banner?: string | null;
    /** @pattern ^data:image/ */
    splash?: string | null;
    /** @pattern ^data:image/ */
    discovery_splash?: string | null;
    /** @minimum 0
     * @maximum 4 */
    verification_level?: number;
    /** @minimum 0
     * @maximum 2 */
    explicit_content_filter?: number;
    /** @minimum 0
     * @maximum 1 */
    default_message_notifications?: number;
    /** @minimum 0
     * @maximum 3 */
    premium_tier?: number;
    nsfw?: boolean;
    preferred_locale?: string;
    afk_timeout?: 60 | 300 | 900 | 1800 | 3600;
    /**
     * @minLength 2
     * @maxLength 100
     */
    name?: string;
    description?: string | null;
    features?: string[];
    owner_id?: string;
    /**
     * The server tag. Unlike the regular guild profile route there's no length or character limit here; null removes it
     */
    tag?: string | null;
    /**
     * Server tag badge type: one of the client's (0-40) or the instance's own (10000 and up, some staff only)
     * @minimum 0
     * @maximum 99999
     */
    badge?: number;
    /**
     * Badge colours as #rrggbb; null uses the badge's own colours
     * @pattern ^#[0-9a-fA-F]{6}$
     */
    badge_color_primary?: string | null;
    /**
     * @pattern ^#[0-9a-fA-F]{6}$
     */
    badge_color_secondary?: string | null;
}

export type AdminStatusComponentState = "operational" | "degraded_performance" | "partial_outage" | "major_outage" | "under_maintenance";

export interface AdminStatusComponentSchema {
    /**
     * @minLength 1
     * @maxLength 100
     */
    name: string;
    description?: string | null;
    status?: AdminStatusComponentState;
    position?: number;
    /** Public HTTP(S) URL to probe. Private and local network addresses are rejected. */
    monitor_url?: string | null;
    monitor_enabled?: boolean;
    /** Display labels, for example ["HTTP(S)", "API"]. */
    monitor_labels?: string[];
    monitor_method?: "GET" | "HEAD";
    /** Allowed range: 30–3600 seconds. */
    monitor_interval_seconds?: number;
    /** Allowed range: 1000–30000 milliseconds. */
    monitor_timeout_ms?: number;
    /** Additional HTTP response codes accepted as successful, alongside all 2xx and 3xx responses. */
    monitor_accepted_status_codes?: number[];
    /** Number of recent checks used for status evaluation. Allowed range: 1–20. */
    monitor_failure_window?: number;
    /** Percentage of failed checks required to mark the component down. Allowed range: 1–100. */
    monitor_failure_threshold?: number;
}

export interface AdminStatusComponentUpdateSchema {
    /**
     * @minLength 1
     * @maxLength 100
     */
    name?: string;
    description?: string | null;
    status?: AdminStatusComponentState;
    position?: number;
    monitor_url?: string | null;
    monitor_enabled?: boolean;
    monitor_labels?: string[];
    monitor_method?: "GET" | "HEAD";
    monitor_interval_seconds?: number;
    monitor_timeout_ms?: number;
    monitor_accepted_status_codes?: number[];
    monitor_failure_window?: number;
    monitor_failure_threshold?: number;
}

export type AdminStatusIncidentImpact = "none" | "minor" | "major" | "critical" | "maintenance";
export type AdminStatusIncidentState = "investigating" | "identified" | "monitoring" | "resolved" | "scheduled" | "in_progress" | "verifying" | "completed";

export interface AdminStatusIncidentCreateSchema {
    /**
     * @minLength 1
     * @maxLength 200
     */
    name: string;
    impact: AdminStatusIncidentImpact;
    status: AdminStatusIncidentState;
    /**
     * @minLength 1
     */
    body: string;
    component_ids?: string[];
    /**
     * Status to set the affected components to while the incident is open
     */
    component_status?: AdminStatusComponentState;
    scheduled_for?: string | null;
    scheduled_until?: string | null;
}

export interface AdminStatusIncidentUpdateSchema {
    name?: string;
    impact?: AdminStatusIncidentImpact;
    component_ids?: string[];
    scheduled_for?: string | null;
    scheduled_until?: string | null;
}

export interface AdminStatusIncidentPostUpdateSchema {
    status: AdminStatusIncidentState;
    /**
     * @minLength 1
     */
    body: string;
}

export interface AdminStorePackCreateSchema {
    /**
     * @minLength 1
     * @maxLength 100
     */
    name: string;
    /**
     * @maxLength 500
     */
    summary?: string;
    /**
     * Wide banner shown at the top of the pack in the shop, as a data: URI image
     */
    banner_data?: string;
    /**
     * Logo shown on the banner, as a data: URI image
     */
    logo_data?: string;
    position?: number;
}

export interface AdminStorePackUpdateSchema {
    /**
     * @minLength 1
     * @maxLength 100
     */
    name?: string;
    /**
     * @maxLength 500
     */
    summary?: string;
    /**
     * New banner as a data: URI image, or null to remove it
     */
    banner_data?: string | null;
    /**
     * New logo as a data: URI image, or null to remove it
     */
    logo_data?: string | null;
    position?: number;
}

export interface AdminStoreBuiltinPackUpdateSchema {
    /**
     * Take the pack out of the shop; people who already have its items keep them
     */
    hidden?: boolean;
    /**
     * @minLength 1
     * @maxLength 100
     */
    name?: string | null;
    /**
     * @maxLength 500
     */
    summary?: string | null;
    /**
     * @TJS-type integer
     * @minimum -2147483648
     * @maximum 2147483647
     */
    position?: number | null;
    banner_data?: string | null;
    logo_data?: string | null;
    reset?: boolean;
}

/**
 * Art for a store item, each a data: URI to upload or null to remove. Which ones apply depends on the type:
 * avatar decorations use image; nameplates static (a still image) and motion (a webm/mp4 video or an animated image);
 * profile effects effect (an animated image drawn over the profile card), thumbnail and reduced (shown instead when
 * animations are reduced); profile frames front_top, front_bottom, back_top and back_bottom (1312px wide layers)
 */
export interface AdminStoreItemArt {
    image?: string | null;
    static?: string | null;
    motion?: string | null;
    effect?: string | null;
    thumbnail?: string | null;
    reduced?: string | null;
    front_top?: string | null;
    front_bottom?: string | null;
    back_top?: string | null;
    back_bottom?: string | null;
}

export interface AdminStoreItemCreateSchema {
    /**
     * 0 avatar decoration, 1 profile effect, 2 nameplate, 3 profile frame
     */
    type: 0 | 1 | 2 | 3;
    /**
     * @minLength 1
     * @maxLength 100
     */
    name: string;
    /**
     * @maxLength 500
     */
    summary?: string;
    /**
     * What it looks like, read out by screen readers
     * @maxLength 500
     */
    label?: string;
    /**
     * Nameplates: the color behind the name
     */
    palette?: string;
    /**
     * Profile effects: how long one play of the animation lasts, in milliseconds
     * @minimum 100
     * @maximum 60000
     */
    duration?: number;
    /**
     * Profile effects: play the animation on repeat
     */
    loop?: boolean;
    /**
     * Profile frames: how far the top layers reach above the profile card, in pixels at 1200px wide
     * @minimum 0
     * @maximum 2000
     */
    overflow_top?: number;
    /**
     * Profile frames: how far the bottom layers reach below the profile card
     * @minimum 0
     * @maximum 2000
     */
    overflow_bottom?: number;
    position?: number;
    art?: AdminStoreItemArt;
}

export interface AdminStoreItemUpdateSchema {
    /** @pattern ^[0-9]{1,20}$ */
    pack_id?: string;
    /**
     * @minLength 1
     * @maxLength 100
     */
    name?: string;
    /**
     * @maxLength 500
     */
    summary?: string;
    /**
     * @maxLength 500
     */
    label?: string;
    palette?: string;
    /**
     * @minimum 100
     * @maximum 60000
     */
    duration?: number;
    loop?: boolean;
    /**
     * @minimum 0
     * @maximum 2000
     */
    overflow_top?: number;
    /**
     * @minimum 0
     * @maximum 2000
     */
    overflow_bottom?: number;
    position?: number;
    art?: AdminStoreItemArt;
}

export interface AdminStickerPackCreateSchema {
    /** @minLength 1 @maxLength 100 */
    name: string;
    /** @maxLength 500 */
    description?: string;
    /** Packs with a lower number come first in the sticker picker. @TJS-type integer @minimum -2147483648 @maximum 2147483647 */
    position?: number;
    /** Keeps the pack out of the sticker picker. */
    hidden?: boolean;
}

export interface AdminStickerPackUpdateSchema {
    /** @minLength 1 @maxLength 100 */
    name?: string;
    /** @maxLength 500 */
    description?: string;
    /** @TJS-type integer @minimum -2147483648 @maximum 2147483647 */
    position?: number;
    hidden?: boolean;
    /** The picker icon sticker in this pack, or null to use its first sticker. @pattern ^[0-9]{1,20}$ */
    cover_sticker_id?: string | null;
}

export interface AdminStickerCreateSchema {
    /** @minLength 2 @maxLength 30 */
    name: string;
    /** @maxLength 100 */
    description?: string;
    /** @maxLength 200 */
    tags?: string;
    /** Sticker image/animation as a data URI. */
    file_data: string;
    /** Stickers with a lower number come first. @TJS-type integer @minimum -2147483648 @maximum 2147483647 */
    sort_value?: number;
}

export interface AdminStickerUpdateSchema {
    /** Moves the sticker to another pack. @pattern ^[0-9]{1,20}$ */
    pack_id?: string;
    /** @minLength 2 @maxLength 30 */
    name?: string;
    /** @maxLength 100 */
    description?: string;
    /** @maxLength 200 */
    tags?: string;
    /** Replacement artwork as a data URI. */
    file_data?: string;
    /** @TJS-type integer @minimum -2147483648 @maximum 2147483647 */
    sort_value?: number;
}

export interface AdminCustomGameCreateSchema {
    /**
     * @minLength 1
     * @maxLength 100
     */
    name: string;
    /**
     * Other names people search it by
     * @maxItems 20
     */
    aliases?: string[];
    /**
     * Square icon as a data: URI image
     */
    icon_data?: string;
    /**
     * Cover art as a data: URI image
     */
    cover_data?: string;
}

export interface AdminCustomGameUpdateSchema {
    /**
     * @minLength 1
     * @maxLength 100
     */
    name?: string;
    /**
     * @maxItems 20
     */
    aliases?: string[];
    /**
     * New icon as a data: URI image, or null to remove it
     */
    icon_data?: string | null;
    /**
     * New cover art as a data: URI image, or null to remove it
     */
    cover_data?: string | null;
}

export interface AdminOfficialAccountUpdateSchema {
    /**
     * New profile picture as a data: URI image, or null for the default one
     */
    avatar?: string | null;
}

export interface AdminAnnouncementCreateSchema {
    /**
     * Markdown, sent as the message's text
     * @minLength 1
     * @maxLength 4000
     */
    body: string;
    /**
     * everyone: every user on the instance; staff: only people with admin panel access
     */
    audience: "everyone" | "staff" | "selected";
    /**
     * Required for selected; numeric user IDs, checked for existence before delivery is queued.
     * @minItems 1
     * @maxItems 100
     * @uniqueItems true
     */
    recipient_ids?: string[];
}

export interface AdminReportUpdateSchema {
    status?: "open" | "resolved" | "dismissed";
    /**
     * @maxLength 2000
     */
    resolution_note?: string | null;
    /**
     * Also delete the reported message. Needs the MANAGE_MESSAGES right.
     */
    delete_message?: boolean;
    /**
     * Give every other open report on the same message, or against the same user when the report isn't about a message, the same outcome
     */
    include_related?: boolean;
}

export interface AdminPasswordResetSchema {
    /**
     * Also email the link, when the user has an email address and the instance can send email
     */
    send_email?: boolean;
    /**
     * Sign the user out of every session
     */
    revoke_sessions?: boolean;
}

export interface AdminUsersBulkSchema {
    /**
     * The accounts to act on, at most 500 per request
     * @minItems 1
     * @maxItems 500
     */
    user_ids: string[];
    action: "delete" | "disable";
    /**
     * Also delete every message the accounts sent. Needs the MANAGE_MESSAGES right. Deleting an account always removes its messages.
     */
    delete_messages?: boolean;
    /**
     * When deleting, keep an instance ban on each account id, the same as the single-account delete
     */
    ban?: boolean;
    /**
     * @maxLength 512
     */
    reason?: string;
}

export interface AdminIpBanCreateSchema {
    /**
     * @maxLength 64
     */
    ip: string;
    /**
     * @maxLength 512
     */
    reason?: string;
}

export interface AdminSessionsRevokeSchema {
    /**
     * The sessions to end; omit to end all of them
     */
    session_ids?: string[];
}

export interface AdminResourceLimitsSchema {
    user?: {
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxGuilds?: number;
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxUsername?: number;
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxFriends?: number;
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxBio?: number;
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxPronouns?: number;
    };
    guild?: {
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxRoles?: number;
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxEmojis?: number;
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxStickers?: number;
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxMembers?: number;
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxChannels?: number;
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxBulkBanUsers?: number;
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxChannelsInCategory?: number;
    };
    message?: {
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxCharacters?: number;
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxTTSCharacters?: number;
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxReactions?: number;
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxAttachments?: number;
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxAttachmentSize?: number;
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxBulkDelete?: number;
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxEmbedDownloadSize?: number;
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxPreloadCount?: number;
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxEmbeds?: number;
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxEmbedCharacters?: number;
    };
    channel?: {
        allowSlowmodeBypass?: boolean;
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxPins?: number;
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxTopic?: number;
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxWebhooks?: number;
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxName?: number;
        /** @minimum 1
         * @maximum 2147483647
         * @TJS-type integer */
        maxGroupDmRecipients?: number;
    };
}

export interface AdminChannelUpdateSchema {
    /** @minLength 1
     * @maxLength 100 */
    name?: string;
    /** @maxLength 4096 */
    topic?: string | null;
    nsfw?: boolean;
    /** @minimum 0
     * @maximum 21600
     * @TJS-type integer */
    rate_limit_per_user?: number;
    parent_id?: string | null;
}
export interface AdminRoleUpdateSchema {
    /** @minLength 1
     * @maxLength 100 */
    name?: string;
    /** @minimum 0
     * @maximum 16777215
     * @TJS-type integer */
    color?: number;
    /** @pattern ^[0-9]{1,20}$ */
    permissions?: string;
    hoist?: boolean;
    mentionable?: boolean;
}

export interface AdminOfficialMessageCreateSchema {
    content: string;
}

export interface AdminCapChallengeSchema {
    /**
     * Proofs a browser has to find
     * @TJS-type integer
     * @minimum 1
     * @maximum 500
     */
    count?: number;
    /**
     * Length of each salt in characters
     * @TJS-type integer
     * @minimum 16
     * @maximum 64
     */
    size?: number;
    /**
     * Leading hex characters each hash has to match. Every step multiplies the work by 16
     * @TJS-type integer
     * @minimum 1
     * @maximum 8
     */
    difficulty?: number;
}

export interface AdminInstanceInviteCreateSchema {
    /**
     * 0 means unlimited
     * @TJS-type integer
     * @minimum 0
     * @maximum 10000
     */
    max_uses?: number;
    /**
     * Seconds until the invite expires, 0 means never
     * @TJS-type integer
     * @minimum 0
     * @maximum 31536000
     */
    max_age_seconds?: number;
    /**
     * @maxLength 200
     */
    note?: string | null;
}

export interface AdminInstanceInviteRevokeSchema {
    /**
     * none revokes only the code, joined also disables the accounts that used it, branch disables everyone below it in the invite tree
     */
    disable?: "none" | "joined" | "branch";
}

export interface AdminUserInvitesUpdateSchema {
    /**
     * Invites on top of the instance default, negative takes some away
     * @TJS-type integer
     * @minimum -1000
     * @maximum 10000
     */
    bonus_invites: number;
}

export interface AdminUserInviteBranchSchema {
    /**
     * Also disable the account itself, not only the people it brought in
     */
    include_user?: boolean;
}
