/* SPDX-License-Identifier: AGPL-3.0-only */
import { AiModerationGuild, AiModerationSettingsRow, getDatabase, Guild, User } from "@spacebar/database";
import { isStaffAccount, loadStaffRoles } from "@spacebar/util/util/StaffRoles";
import { AiModerationSettings, DEFAULT_AI_SETTINGS, ExemptionReason, exemptionReason, nameCandidates, normalizeSettings } from "./aiModerationPolicy";

const CACHE_MS = 10_000;
let settingsCache: { at: number; value: AiModerationSettings } | undefined;
let guildCache: { at: number; disabled: Set<string> } | undefined;

export function invalidateAiSettings() {
    settingsCache = undefined;
    guildCache = undefined;
}

export async function getAiSettings(force = false): Promise<AiModerationSettings> {
    if (!force && settingsCache && Date.now() - settingsCache.at < CACHE_MS) return settingsCache.value;
    let value = DEFAULT_AI_SETTINGS;
    try {
        const row = await AiModerationSettingsRow.findOne({ where: { id: "global" } });
        if (row) value = normalizeSettings(row.settings);
    } catch (error) {
        // A missing table (migration not run yet) must not stop moderation: keep the defaults.
        console.warn("[AI Moderation] settings could not be read, using defaults", error instanceof Error ? error.message : error);
    }
    settingsCache = { at: Date.now(), value };
    return value;
}

export async function saveAiSettings(patch: unknown, userId?: string) {
    const next = normalizeSettings(patch, await getAiSettings(true));
    await AiModerationSettingsRow.upsert({ id: "global", settings: JSON.parse(JSON.stringify(next)), updated_at: new Date(), updated_by: userId ?? null }, ["id"]);
    invalidateAiSettings();
    return next;
}

async function disabledGuilds(force = false) {
    if (!force && guildCache && Date.now() - guildCache.at < CACHE_MS) return guildCache.disabled;
    const disabled = new Set<string>();
    try {
        for (const row of await AiModerationGuild.find({ where: { enabled: false } })) disabled.add(String(row.guild_id));
    } catch (error) {
        console.warn("[AI Moderation] server switches could not be read", error instanceof Error ? error.message : error);
    }
    guildCache = { at: Date.now(), disabled };
    return disabled;
}

/** Whether staff left scanning on for this server. Servers without a row are scanned. */
export async function guildScanEnabled(guild_id: string) {
    return !(await disabledGuilds()).has(String(guild_id));
}

export async function disabledGuildIds() {
    return disabledGuilds(true);
}

export async function setGuildScanEnabled(guild_id: string, enabled: boolean, userId?: string) {
    await AiModerationGuild.upsert({ guild_id, enabled, updated_at: new Date(), updated_by: userId ?? null }, ["guild_id"]);
    invalidateAiSettings();
}

/**
 * Why this author's messages aren't scanned, or null when they are. Read from the live account each time, so someone made
 * staff after a message was queued is still skipped when the scan runs.
 */
export async function exemptionFor(author_id: string | null | undefined, guild_id: string | null | undefined, settings?: AiModerationSettings): Promise<ExemptionReason | null> {
    if (!author_id) return null;
    const config = settings ?? (await getAiSettings());
    const user = await User.findOne({ where: { id: author_id }, select: { id: true, bot: true, rights: true } });
    if (!user) return null;
    await loadStaffRoles();
    let isServerOwner = false;
    if (config.exemptServerOwners && guild_id) {
        const guild = await Guild.findOne({ where: { id: guild_id }, select: { id: true, owner_id: true } });
        isServerOwner = !!guild?.owner_id && String(guild.owner_id) === String(author_id);
    }
    return exemptionReason({ isStaff: isStaffAccount({ id: user.id, rights: user.rights }), isBot: !!user.bot, isServerOwner, userId: user.id }, config);
}

/**
 * Usernames, display names and nicknames of this server's members that appear in the text (whole words only), so they can be
 * hidden from the classifier. Only names that actually occur are looked up.
 */
export async function memberNamesIn(guild_id: string, text: string): Promise<string[]> {
    const candidates = nameCandidates(text);
    if (!candidates.length) return [];
    const database = getDatabase();
    if (!database) return [];
    const rows: { username: string | null; global_name: string | null; nick: string | null }[] = await database.query(
        `SELECT u.username, u.global_name, m.nick FROM members m JOIN users u ON u.id = m.id
         WHERE m.guild_id = $1 AND (lower(u.username) = ANY($2) OR lower(u.global_name) = ANY($2) OR lower(m.nick) = ANY($2)) LIMIT 60`,
        [guild_id, candidates],
    );
    const lowered = new Set(candidates);
    const names: string[] = [];
    for (const row of rows) for (const name of [row.username, row.global_name, row.nick]) if (name && lowered.has(name.toLowerCase())) names.push(name);
    return names;
}
