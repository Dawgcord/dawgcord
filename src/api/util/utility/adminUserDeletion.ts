/* SPDX-License-Identifier: AGPL-3.0-only */
import { EntityManager, Not } from "typeorm";
import { Channel, Emoji, getDatabase, Guild, InstanceBan, Member, Message, Recipient, Role, Session, Sticker, User, UserSettingsProtos } from "@spacebar/database";
import { ChannelType } from "@spacebar/schemas";
import { emitEvent, Event, Rights } from "@spacebar/util";
import { HTTPError } from "lambert-server/HTTPError";

export async function detachOptionalReferences(manager: EntityManager, target: typeof User | typeof Guild | typeof Channel, id: string) {
    const table = manager.connection.getMetadata(target).tablePath;
    for (const metadata of manager.connection.entityMetadatas) {
        for (const key of metadata.foreignKeys) {
            if (key.referencedEntityMetadata.tablePath !== table || ["CASCADE", "SET NULL", "SET DEFAULT"].includes(key.onDelete ?? "NO ACTION")) continue;
            if (key.columns.length !== 1 || !key.columns[0].isNullable || key.referencedColumns[0].propertyName !== "id") continue;
            const column = manager.connection.driver.escape(key.columns[0].databaseName);
            await manager
                .createQueryBuilder()
                .update(metadata.target)
                .set({ [key.columns[0].propertyName]: null })
                .where(`${column} = :id`, { id })
                .execute();
        }
    }
}

export async function deleteInstanceUser(userId: string, actorId: string, actorRights: Rights, options: { persistInstanceBan?: boolean; reason?: string } = {}) {
    const database = getDatabase();
    if (!database) throw new HTTPError("Database unavailable", 503);
    const events: Event[] = [];
    await database.transaction(async (manager) => {
        const user = await manager.findOne(User, { where: { id: userId }, lock: { mode: "pessimistic_write" } });
        if (!user) return;
        if (user.id !== actorId && new Rights(user.rights).has("OPERATOR") && !actorRights.has("OPERATOR")) throw new HTTPError("Only operators can delete other operators", 403);
        if ((options.persistInstanceBan ?? true) && !(await manager.findOne(InstanceBan, { where: { user_id: userId } })))
            await manager.save(InstanceBan.create({ user_id: userId, reason: options.reason || "Account removed by instance administrator" }));

        const sessions = await manager.find(Session, { where: { user_id: userId }, select: { session_id: true } });
        const recipients = await manager.find(Recipient, { where: { user_id: userId } });
        const channelIds = new Set(recipients.map((recipient) => recipient.channel_id));
        for (const owned of await manager.find(Channel, { where: { owner_id: userId }, select: { id: true } })) channelIds.add(owned.id);
        for (const id of channelIds) {
            const channel = await manager.findOne(Channel, { where: { id }, lock: { mode: "pessimistic_write" } });
            if (!channel || ![ChannelType.DM, ChannelType.GROUP_DM].includes(channel.type)) continue;
            await manager.delete(Recipient, { channel_id: id, user_id: userId });
            const remaining = await manager.find(Recipient, { where: { channel_id: id }, order: { id: "ASC" } });
            if (channel.type === ChannelType.DM || !remaining.length) {
                await detachOptionalReferences(manager, Channel, id);
                await manager.delete(Message, { channel_id: id });
                await manager.delete(Channel, { id });
                for (const recipient of remaining) events.push({ event: "CHANNEL_DELETE", user_id: recipient.user_id, data: channel.toJSON() } as Event);
            } else {
                if (channel.owner_id === userId) await manager.update(Channel, { id }, { owner_id: remaining[0].user_id });
                events.push({ event: "CHANNEL_RECIPIENT_REMOVE", channel_id: id, data: { user: user.toPublicUser(), channel_id: id } } as Event);
            }
        }

        const ownedGuilds = await manager.find(Guild, { where: { owner_id: userId }, order: { id: "ASC" } });
        for (const owned of ownedGuilds) {
            const guild = await manager.findOneOrFail(Guild, { where: { id: owned.id }, lock: { mode: "pessimistic_write" } });
            const members = await manager.find(Member, {
                where: { guild_id: guild.id, id: Not(userId), user: { deleted: false, disabled: false, bot: false } },
                relations: { roles: true },
            });
            members.sort((a, b) => Math.max(-1, ...b.roles.map((role) => role.position)) - Math.max(-1, ...a.roles.map((role) => role.position)) || a.id.localeCompare(b.id));
            if (!members.length) {
                const channels = await manager.find(Channel, { where: { guild_id: guild.id }, select: { id: true } });
                for (const channel of channels) await detachOptionalReferences(manager, Channel, channel.id);
                await detachOptionalReferences(manager, Guild, guild.id);
                await manager.delete(Message, { guild_id: guild.id });
                await manager.delete(Guild, { id: guild.id });
            } else {
                await manager.update(Guild, { id: guild.id }, { owner_id: members[0].id });
                await manager.update(Emoji, { guild_id: guild.id, user_id: userId }, { user_id: members[0].id });
                await manager.update(Sticker, { guild_id: guild.id, user_id: userId }, { user_id: members[0].id });
                events.push({ event: "GUILD_UPDATE", guild_id: guild.id, data: { id: guild.id, owner_id: members[0].id } } as Event);
            }
        }

        const memberships = await manager.find(Member, { where: { id: userId } });
        for (const member of memberships) {
            const roles = await manager.find(Role, { where: { guild_id: member.guild_id, managed: true } });
            for (const role of roles.filter((role) => role.tags?.bot_id === userId)) {
                await manager.delete(Role, { id: role.id });
                events.push({ event: "GUILD_ROLE_DELETE", guild_id: member.guild_id, data: { guild_id: member.guild_id, role_id: role.id } } as Event);
            }
            await manager.delete(Member, { id: userId, guild_id: member.guild_id });
            await manager.decrement(Guild, { id: member.guild_id }, "member_count", 1);
            events.push({ event: "GUILD_MEMBER_REMOVE", guild_id: member.guild_id, data: { guild_id: member.guild_id, user: user.toPublicUser() } } as Event);
        }
        await manager.delete(UserSettingsProtos, { user_id: userId });
        await detachOptionalReferences(manager, User, userId);
        await manager.delete(User, { id: userId });
        for (const session of sessions) events.push({ event: "SB_SESSION_REMOVE", session_id: session.session_id, origin: "Account deleted" } as Event);
        events.push({ event: "USER_DELETE", user_id: actorId, data: { user_id: userId } } as Event);
    });
    for (const event of events) {
        try {
            await emitEvent(event);
        } catch {
            console.error(`[Admin/Delete] Notification failed after committed deletion of ${userId}: ${event.event}`);
        }
    }
}
