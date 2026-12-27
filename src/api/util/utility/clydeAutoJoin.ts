import { HTTPError } from "lambert-server/HTTPError";
import { AuditLog, Guild, Member, User } from "@spacebar/database";
import { AuditLogEvents } from "@spacebar/schemas";

export const clydeUserId = (): string | undefined => process.env.CLYDE_BOT_USER_ID?.trim() || undefined;

export const isClyde = (user_id: string | undefined | null) => !!user_id && user_id === clydeUserId();

export const clydeProtected = () => new HTTPError("Clyde can't be kicked, banned or timed out. A server admin can turn Clyde off for this server instead.", 403);

export const clydeEnabledIn = async (guild_id: string) =>
    (await Guild.findOne({ where: { id: guild_id }, select: { id: true, clyde_enabled: true } }))?.clyde_enabled !== false;

export async function addClydeToGuild(guild_id: string): Promise<void> {
    const id = clydeUserId();
    if (!id) return;
    try {
        if (!(await clydeEnabledIn(guild_id))) return;
        if (await Member.exists({ where: { id, guild_id } })) return;
        await Member.addToGuild(id, guild_id);
    } catch (e) {
        console.error(`[Clyde] could not add the bot to guild ${guild_id}`, e);
    }
}

export async function setClydeEnabled(guild_id: string, enabled: boolean, actor_id: string) {
    const id = clydeUserId();
    if (!id || !(await User.exists({ where: { id } }))) throw new HTTPError("Clyde isn't set up on this instance", 404);
    await Guild.update({ id: guild_id }, { clyde_enabled: enabled });
    const present = await Member.exists({ where: { id, guild_id } });
    if (enabled && !present) await Member.addToGuild(id, guild_id);
    if (!enabled && present) await Member.removeFromGuild(id, guild_id);
    if (enabled !== present)
        await AuditLog.log({
            guild_id,
            user_id: actor_id,
            action_type: enabled ? AuditLogEvents.BOT_ADD : AuditLogEvents.MEMBER_KICK,
            target_id: id,
            reason: enabled ? "Clyde turned on" : "Clyde turned off",
        });
    return { enabled, member: enabled };
}

export async function ensureClydeInAllGuilds(): Promise<void> {
    const id = clydeUserId();
    const sweep = process.env.CLYDE_ADD_TO_EXISTING_GUILDS === "true";
    console.log(`[Clyde] auto-join: ${id ? `new servers ON (bot ${id})` : "OFF (CLYDE_BOT_USER_ID is empty)"}, sweep of existing servers: ${sweep ? "ON" : "off"}`);
    if (!id) return;
    try {
        if (!(await User.exists({ where: { id } }))) {
            console.error(`[Clyde] CLYDE_BOT_USER_ID=${id} is not a known user`);
            return;
        }
        const disabled = (await Guild.find({ where: { clyde_enabled: false }, select: { id: true } })).map((guild) => guild.id);
        const stale = disabled.length ? await Member.find({ where: disabled.map((guild_id) => ({ id, guild_id })), select: { guild_id: true } }) : [];
        for (const member of stale) await Member.removeFromGuild(id, member.guild_id).catch((e) => console.error(`[Clyde] could not remove the bot from ${member.guild_id}`, e));
        if (stale.length) console.log(`[Clyde] left ${stale.length} servers that turned Clyde off`);
        if (!sweep) return;
        const joined = new Set((await Member.find({ where: { id }, select: { guild_id: true } })).map((m) => m.guild_id));
        const guilds = await Guild.find({ where: { clyde_enabled: true }, select: { id: true } });
        let added = 0;
        for (const guild of guilds) {
            if (joined.has(guild.id)) continue;
            await addClydeToGuild(guild.id);
            added++;
        }
        console.log(`[Clyde] sweep done: ${guilds.length} servers with Clyde on checked, tried to add the bot to ${added}`);
    } catch (e) {
        console.error("[Clyde] sweep failed", e);
    }
}
