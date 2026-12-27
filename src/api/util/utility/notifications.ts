import { In } from "typeorm";
import { Channel, Guild, Member, PrivateCalls, PushDevice, Role, ThreadMember, ThreadMemberFlags, WebPushKeys } from "@spacebar/database";
import { Config, MessageFlags, onPresenceBroadcast, Permissions, PRESENCE_STALE_AFTER_MS } from "@spacebar/util";
import { ChannelOverride, ChannelType, DefaultUserGuildSettings, MuteConfig, RelationshipType, UserGuildSettings } from "@spacebar/schemas";
import { sendWebPush, vapidPublicKey } from "./webPush";
import { fcmEnabled, sendFcm } from "./fcmPush";
import { apnsEnabled, sendApns } from "./apnsPush";

export interface AudienceMember {
    id: string;
    roles: string[];
    settings: Partial<UserGuildSettings> | null;
}

export interface MentionTarget {
    channel: Channel;
    author_id?: string;
    user_ids: string[];
    role_ids: string[];
    everyone: boolean;
    here: boolean;
}

export const loadAudienceMembers = (guild_id: string, filter: { all: boolean; ids: string[]; roles: string[] }): Promise<AudienceMember[]> =>
    Member.query(
        `SELECT m.id::text AS id, m.settings, COALESCE(array_agg(mr.role_id::text) FILTER (WHERE mr.role_id IS NOT NULL), '{}') AS roles
         FROM members m LEFT JOIN member_roles mr ON mr.index = m.index
         WHERE m.guild_id = $1 AND ($2::boolean OR m.id = ANY($3::bigint[]) OR m.index IN (SELECT index FROM member_roles WHERE role_id = ANY($4::bigint[])))
         GROUP BY m.index`,
        [guild_id, filter.all, filter.ids, filter.roles],
    );

export async function channelViewChecker(channel: Channel) {
    const guild_id = channel.guild_id!;
    const [guild, roles, source] = await Promise.all([
        Guild.findOne({ where: { id: guild_id }, select: { id: true, owner_id: true } }),
        Role.find({ where: { guild_id }, select: { id: true, permissions: true } }),
        channel.isThread() && channel.parent_id
            ? Channel.findOne({
                  where: { id: channel.parent_id },
                  select: { id: true, permission_overwrites: true },
              })
            : channel,
    ]);
    return (member: AudienceMember) =>
        Permissions.finalPermission({
            user: {
                id: member.id,
                roles: [guild_id, ...member.roles],
                communication_disabled_until: null,
                flags: 0,
            },
            guild: { id: guild_id, owner_id: guild?.owner_id ?? "", roles },
            channel: { overwrites: source?.permission_overwrites ?? [] },
        }).has("VIEW_CHANNEL");
}

export async function usersBlocking(author_id: string | undefined, ids: string[]) {
    if (!author_id || !ids.length) return new Set<string>();
    const rows: { id: string }[] = await Member.query(
        `SELECT from_id::text AS id FROM relationships WHERE to_id = $1 AND (type = $2 OR user_ignored) AND from_id = ANY($3::bigint[])`,
        [author_id, RelationshipType.BLOCKED, ids],
    );
    return new Set(rows.map((r) => r.id));
}

export async function onlineUsers(ids: string[]) {
    if (!ids.length) return new Set<string>();
    const rows: { user_id: string }[] = await Member.query(
        `SELECT DISTINCT user_id::text AS user_id FROM sessions WHERE user_id = ANY($1::bigint[]) AND status <> 'offline' AND NOT is_admin_session AND last_seen > $2`,
        [ids, new Date(Date.now() - PRESENCE_STALE_AFTER_MS)],
    );
    return new Set(rows.map((r) => r.user_id));
}

export async function threadMemberIds(thread_id: string) {
    return new Set((await ThreadMember.find({ where: { id: thread_id }, select: { user_id: true } })).map((m) => m.user_id));
}

export async function getMentionedUsers(target: MentionTarget) {
    const { channel, author_id } = target;
    if (channel.isDm()) {
        const ids = (channel.recipients ?? []).map((r) => r.user_id).filter((id) => id !== author_id);
        const blocked = await usersBlocking(author_id, ids);
        return new Set(ids.filter((id) => !blocked.has(id)));
    }

    const broad = target.everyone || target.here;
    if (!channel.guild_id || (!broad && !target.user_ids.length && !target.role_ids.length)) return new Set<string>();

    const threadMembers = channel.isThread() ? await threadMemberIds(channel.id) : null;
    const members = await loadAudienceMembers(channel.guild_id, {
        all: broad && !threadMembers,
        ids: [...target.user_ids, ...(broad && threadMembers ? threadMembers : [])],
        roles: target.role_ids,
    });
    const online = target.here ? await onlineUsers(members.map((m) => m.id)) : new Set<string>();
    const canView = await channelViewChecker(channel);

    const mentioned = members
        .filter((member) => {
            if (member.id === author_id) return false;
            const direct = target.user_ids.includes(member.id);
            if (channel.isPrivateThread() && !direct && !threadMembers?.has(member.id)) return false;
            const role = !member.settings?.suppress_roles && member.roles.some((id) => target.role_ids.includes(id));
            const everyone = !member.settings?.suppress_everyone && (!threadMembers || threadMembers.has(member.id)) && (target.everyone || (target.here && online.has(member.id)));
            return (direct || role || everyone) && canView(member);
        })
        .map((member) => member.id);
    const blocked = await usersBlocking(author_id, mentioned);
    return new Set(mentioned.filter((id) => !blocked.has(id)));
}

interface PushMessage {
    id: string;
    channel_id: string;
    guild_id?: string | null;
    author?: { id: string; username: string; global_name?: string | null; avatar?: string | null };
    member?: { nick?: string | null } | null;
    content?: string;
    flags?: number | string;
    mentions?: { id: string; username: string; global_name?: string | null }[];
    mention_roles?: string[];
    mention_everyone?: boolean;
    attachments?: unknown[];
    embeds?: unknown[];
    sticker_items?: { name: string }[];
    envelope?: unknown;
    type?: number;
}

interface PushDeviceRow {
    id: string;
    user_id: string;
    session_id: string | null;
    provider: string;
    token: string;
    keys: WebPushKeys | null;
    options?: Record<string, unknown> | null;
}

const APNS_PROVIDERS = ["apns", "apns_sandbox"];

export const isMobileProvider = (provider: string) => provider === "gcm" || APNS_PROVIDERS.includes(provider);

export function mobileProviders() {
    return [...(fcmEnabled() ? ["gcm"] : []), ...(apnsEnabled() ? APNS_PROVIDERS : [])];
}

const mobileEnabled = () => mobileProviders().length > 0;

const apnsText = (data: Record<string, string | number | boolean | null | undefined>) => {
    const title = String(data.title ?? data.author_name ?? "Dawgcord");
    if (data.kind === "call_ring") return { title: String(data.author_name ?? "Someone"), body: data.group ? `Calling you in ${data.group}` : "Incoming call" };
    if (data.encrypted && !data.body) return { title, body: data.kind === "reaction" ? "Reacted to your message" : "Sent an encrypted message" };
    return { title, body: String(data.body ?? "") };
};

export async function sendMobilePush(
    device: { provider: string; token: string; options?: { apns_topic?: unknown } | null },
    data: Record<string, string | number | boolean | null | undefined>,
    collapseKey?: string,
) {
    if (device.provider === "gcm") return sendFcm(device.token, data, collapseKey);
    if (data.kind === "call_ring_stop") return { status: 204, gone: false };
    const topic = typeof device.options?.apns_topic === "string" ? device.options.apns_topic : undefined;
    const text = apnsText(data);
    return sendApns(
        device.token,
        {
            ...text,
            thread: typeof data.channel_id === "string" ? data.channel_id : undefined,
            collapseId: data.kind === "message" ? undefined : collapseKey,
            category: typeof data.kind === "string" ? data.kind : undefined,
            data: { kind: data.kind, channel_id: data.channel_id, guild_id: data.guild_id, message_id: data.message_id, author_id: data.author_id },
        },
        device.provider === "apns_sandbox",
        topic,
    );
}

const ALL_MESSAGES = 0;
const NO_MESSAGES = 2;
const INHERIT = 3;
const SILENT = Number(MessageFlags.FLAGS.SUPPRESS_NOTIFICATIONS | MessageFlags.FLAGS.EPHEMERAL);

const isMuted = (
    target?: {
        muted?: boolean;
        mute_config?: MuteConfig | { end_time?: string | Date | null } | null;
    } | null,
) => !!target?.muted && (!target.mute_config?.end_time || new Date(target.mute_config.end_time).getTime() > Date.now());

async function activeUsers(ids: string[]) {
    if (!ids.length) return new Set<string>();
    const rows: { user_id: string }[] = await Member.query(
        `SELECT DISTINCT user_id::text AS user_id FROM sessions WHERE user_id = ANY($1::bigint[]) AND status = 'online' AND NOT is_admin_session AND last_seen > $2
           AND COALESCE(client_info->>'platform', 'web') <> 'mobile' AND COALESCE(client_info->>'afk', 'false') <> 'true'`,
        [ids, new Date(Date.now() - PRESENCE_STALE_AFTER_MS)],
    );
    return new Set(rows.map((r) => r.user_id));
}

async function connectedSessions(sessionIds: string[]) {
    if (!sessionIds.length) return new Set<string>();
    const rows: { session_id: string }[] = await Member.query(`SELECT session_id FROM sessions WHERE session_id = ANY($1::text[]) AND status <> 'offline' AND last_seen > $2 AND COALESCE(client_info->>'afk', 'false') <> 'true'`, [
        sessionIds,
        new Date(Date.now() - PRESENCE_STALE_AFTER_MS),
    ]);
    return new Set(rows.map((r) => r.session_id));
}

async function dndUsers(ids: string[]) {
    const rows: { id: string }[] = await Member.query(
        `SELECT u.id::text AS id FROM users u JOIN user_settings s ON s.index = u."settingsIndex" WHERE u.id = ANY($1::bigint[]) AND s.status = 'dnd'`,
        [ids],
    );
    return new Set(rows.map((r) => r.id));
}

async function pushRecipients(channel: Channel, message: PushMessage, candidates: string[]) {
    const author_id = message.author?.id;
    const user_ids = (message.mentions ?? []).map((user) => user.id);
    const role_ids = message.mention_roles ?? [];
    const everyone = !!message.mention_everyone && /@everyone/.test(message.content ?? "");
    const blocked = await usersBlocking(author_id, candidates);
    const allowed = candidates.filter((id) => id !== author_id && !blocked.has(id));

    if (channel.isDm()) {
        const open = new Set((channel.recipients ?? []).filter((r) => !r.message_request_timestamp).map((r) => r.user_id));
        const rows: { id: string; settings: UserGuildSettings | null }[] = await Member.query(
            `SELECT id::text AS id, private_channel_settings AS settings FROM users WHERE id = ANY($1::bigint[])`,
            [allowed],
        );
        return new Set(
            rows
                .filter((row) => {
                    if (!open.has(row.id)) return false;
                    const settings = { ...DefaultUserGuildSettings, ...(row.settings ?? {}) };
                    return settings.mobile_push !== false && (!isMuted(settings.channel_overrides?.[channel.id]) || user_ids.includes(row.id));
                })
                .map((row) => row.id),
        );
    }

    const guild_id = channel.guild_id!;
    const thread = channel.isThread() ? channel : null;
    const [members, canView, guild, parent, threadMembers] = await Promise.all([
        loadAudienceMembers(guild_id, { all: false, ids: allowed, roles: [] }),
        channelViewChecker(channel),
        Guild.findOne({
            where: { id: guild_id },
            select: { id: true, default_message_notifications: true },
        }),
        thread?.parent_id ? Channel.findOne({ where: { id: thread.parent_id }, select: { id: true, parent_id: true } }) : channel,
        thread ? ThreadMember.find({ where: { id: thread.id, user_id: In(allowed) } }) : [],
    ]);
    const threadMember = new Map(threadMembers.map((m) => [m.user_id, m]));

    return new Set(
        members
            .filter((member) => {
                if (!canView(member)) return false;
                const membership = threadMember.get(member.id);
                if (thread && !membership) return false;

                const settings = { ...DefaultUserGuildSettings, ...(member.settings ?? {}) };
                if (settings.mobile_push === false) return false;
                const mentioned =
                    user_ids.includes(member.id) ||
                    ((!!thread || !settings.suppress_roles) && member.roles.some((id) => role_ids.includes(id))) ||
                    ((!!thread || !settings.suppress_everyone) && everyone);

                const overrides: Record<string, ChannelOverride> = settings.channel_overrides ?? {};
                const own = parent ? overrides[parent.id] : undefined;
                const category = parent?.parent_id ? overrides[parent.parent_id] : undefined;
                const muted = isMuted(settings) || isMuted(own) || isMuted(category);
                const level =
                    [own?.message_notifications, category?.message_notifications, settings.message_notifications].find((x) => x != null && x !== INHERIT) ??
                    guild?.default_message_notifications ??
                    1;

                if (membership) {
                    if (isMuted(membership) || membership.flags & ThreadMemberFlags.NO_MESSAGES) return false;
                    if (membership.flags & ThreadMemberFlags.ALL_MESSAGES) return true;
                    if (membership.flags & ThreadMemberFlags.ONLY_MENTIONS) return mentioned;
                    if (muted) return false;
                }
                if (level === NO_MESSAGES) return false;
                return (level === ALL_MESSAGES && !muted) || mentioned;
            })
            .map((member) => member.id),
    );
}

async function pushPayload(channel: Channel, message: PushMessage) {
    const author = message.author;
    const name = message.member?.nick || author?.global_name || author?.username || "Someone";
    const roles = message.mention_roles?.length
        ? await Role.find({
              where: { id: In(message.mention_roles) },
              select: { id: true, name: true },
          })
        : [];
    const content = (message.content ?? "")
        .replace(/<@!?(\d+)>/g, (match, id) => {
            const user = message.mentions?.find((u) => u.id === id);
            return user ? `@${user.global_name || user.username}` : match;
        })
        .replace(/<@&(\d+)>/g, (match, id) => {
            const role = roles.find((r) => r.id === id);
            return role ? `@${role.name}` : match;
        })
        .replace(/<a?(:\w+:)\d+>/g, "$1")
        .trim();
    const fallback = message.attachments?.length
        ? "Sent an attachment"
        : message.sticker_items?.length
          ? `Sent a sticker: ${message.sticker_items[0].name}`
          : message.embeds?.length
            ? "Sent an embed"
            : "";
    const body = content || fallback;
    const guild = channel.guild_id ? await Guild.findOne({ where: { id: channel.guild_id }, select: { id: true, name: true } }) : null;
    const where = channel.isDm() ? (channel.type === ChannelType.GROUP_DM ? channel.name || "Group DM" : null) : `#${channel.name}${guild ? `, ${guild.name}` : ""}`;
    const cdn = Config.get().cdn.endpointPublic || Config.get().api.endpointPublic || "http://localhost/";
    const avatar = author?.avatar ? `avatars/${author.id}/${author.avatar}.png?size=128` : `embed/avatars/${author ? Number((BigInt(author.id) >> 22n) % 6n) : 0}.png`;
    return {
        title: where ? `${name} (${where})` : name,
        body: body.length > 300 ? `${body.slice(0, 299)}…` : body,
        icon: new URL(avatar, cdn.endsWith("/") ? cdn : `${cdn}/`).toString(),
        tag: message.channel_id,
        url: `/channels/${channel.guild_id ?? "@me"}/${message.channel_id}/${message.id}`,
        channel_id: message.channel_id,
        guild_id: channel.guild_id ?? null,
        message_id: message.id,
    };
}

export async function dispatchMessagePush(message: PushMessage) {
    const web = !!vapidPublicKey();
    const mobile = mobileProviders();
    if ((!web && !mobile.length) || !message?.channel_id || Number(message.flags ?? 0) & SILENT) return;
    const author_id = message.author?.id ?? null;
    const providers = [...(web ? ["webpush"] : []), ...mobile];
    const audience = message.guild_id ? `SELECT id FROM members WHERE guild_id = $2` : `SELECT user_id FROM recipients WHERE channel_id = $2`;
    const devices: PushDeviceRow[] = await PushDevice.query(
        `SELECT d.id::text AS id, d.user_id::text AS user_id, d.session_id, d.provider, d.token, d.keys, d.options FROM push_devices d WHERE d.provider = ANY($3::text[]) AND d.user_id IS DISTINCT FROM $1::bigint AND d.user_id IN (${audience})`,
        [author_id, message.guild_id ?? message.channel_id, providers],
    );
    if (!devices.length) return;

    const candidates = [...new Set(devices.map((d) => d.user_id))];
    const [online, active, quiet, openApps] = await Promise.all([
        onlineUsers(candidates),
        activeUsers(candidates),
        dndUsers(candidates),
        connectedSessions(devices.flatMap((d) => (isMobileProvider(d.provider) && d.session_id ? [d.session_id] : []))),
    ]);
    const wants = (device: PushDeviceRow) =>
        !quiet.has(device.user_id) &&
        (isMobileProvider(device.provider) ? !active.has(device.user_id) && !(device.session_id && openApps.has(device.session_id)) : !online.has(device.user_id));
    const eligible = devices.filter(wants);
    if (!eligible.length) return;

    const channel = await Channel.findOne({
        where: { id: message.channel_id },
        relations: { recipients: true },
    });
    if (!channel) return;
    const recipients = await pushRecipients(channel, message, [...new Set(eligible.map((d) => d.user_id))]);
    if (!recipients.size) return;

    const payload = await pushPayload(channel, message);
    const encrypted = !!message.envelope;
    await Promise.all(
        eligible
            .filter((device) => recipients.has(device.user_id) && (isMobileProvider(device.provider) || device.keys))
            .map(async (device) => {
                try {
                    const { gone } = isMobileProvider(device.provider)
                        ? await sendMobilePush(
                              device,
                              {
                                  kind: "message",
                                  ...payload,
                                  body: encrypted ? "" : payload.body,
                                  encrypted,
                                  author_id: message.author?.id,
                                  author_name: message.member?.nick || message.author?.global_name || message.author?.username,
                                  mentioned: (message.mentions ?? []).some((user) => user.id === device.user_id),
                                  dm: channel.isDm(),
                                  sent_at: Date.now(),
                              },
                              message.channel_id,
                          )
                        : await sendWebPush({ endpoint: device.token, keys: device.keys! }, payload);
                    if (gone) await PushDevice.delete({ id: device.id });
                } catch (e) {
                    console.warn(`[Push] delivery to ${device.provider} device ${device.id} failed:`, (e as Error).message);
                }
            }),
    );
}

// ---------------------------------------------------------------- pushes about you (reactions, friends)

type UserPushKind = "reactions" | "friend_requests" | "friend_online";

/** What each kind does on a device that never said: reactions and friend requests on, friends coming online off. */
const USER_PUSH_DEFAULTS: Record<UserPushKind, boolean> = { reactions: true, friend_requests: true, friend_online: false };

/** Last time a (kind, key) push went out, so repeated taps or flapping connections don't spam the phone. */
const recentUserPushes = new Map<string, number>();

function throttled(key: string, windowMs: number) {
    const now = Date.now();
    const last = recentUserPushes.get(key);
    if (last && now - last < windowMs) return true;
    recentUserPushes.set(key, now);
    if (recentUserPushes.size > 5000) for (const [k, at] of recentUserPushes) if (now - at > 3_600_000) recentUserPushes.delete(k);
    return false;
}

const avatarUrl = (user: { id: string; avatar?: string | null }) => {
    const cdn = Config.get().cdn.endpointPublic || Config.get().api.endpointPublic || "http://localhost/";
    const path = user.avatar ? `avatars/${user.id}/${user.avatar}.png?size=128` : `embed/avatars/${Number((BigInt(user.id) >> 22n) % 6n)}.png`;
    return new URL(path, cdn.endsWith("/") ? cdn : `${cdn}/`).toString();
};

/**
 * Sends a notification about the user themself (not a message) to their Android devices that want [kind]. Like
 * message pushes, nothing is sent while they're active elsewhere, have the app open, or are on Do Not Disturb.
 */
export async function dispatchUserPush(user_ids: string[], kind: UserPushKind, data: Record<string, string | number | boolean | null | undefined>, collapseKey: string) {
    if (!mobileEnabled() || !user_ids.length) return;
    const devices: (PushDeviceRow & { options: Record<string, unknown> | null })[] = await PushDevice.query(
        `SELECT d.id::text AS id, d.user_id::text AS user_id, d.session_id, d.provider, d.token, d.keys, d.options FROM push_devices d WHERE d.provider = ANY($2::text[]) AND d.user_id = ANY($1::bigint[])`,
        [user_ids, mobileProviders()],
    );
    const wanted = devices.filter((d) => (typeof d.options?.[kind] === "boolean" ? d.options[kind] : USER_PUSH_DEFAULTS[kind]));
    if (!wanted.length) return;
    const candidates = [...new Set(wanted.map((d) => d.user_id))];
    const [active, quiet, openApps] = await Promise.all([
        activeUsers(candidates),
        dndUsers(candidates),
        connectedSessions(wanted.flatMap((d) => (d.session_id ? [d.session_id] : []))),
    ]);
    await Promise.all(
        wanted
            .filter((d) => !quiet.has(d.user_id) && !active.has(d.user_id) && !(d.session_id && openApps.has(d.session_id)))
            .map(async (device) => {
                try {
                    const { gone } = await sendMobilePush(device, { ...data, sent_at: Date.now() }, collapseKey);
                    if (gone) await PushDevice.delete({ id: device.id });
                } catch (e) {
                    console.warn(`[Push] ${kind} delivery to device ${device.id} failed:`, (e as Error).message);
                }
            }),
    );
}

interface PushUser {
    id: string;
    username: string;
    global_name?: string | null;
    avatar?: string | null;
}

/** "Name reacted 👍 to your message", throttled per message and reactor. */
export async function pushReaction(opts: {
    channel: Channel;
    message: { id: string; author_id?: string | null; content?: string | null; encrypted?: unknown };
    reactor: PushUser;
    nick?: string | null;
    emoji: { id?: string | null; name?: string | null };
}) {
    const { channel, message, reactor, emoji } = opts;
    const owner = message.author_id;
    if (!owner || owner === reactor.id || !mobileEnabled()) return;
    if (throttled(`reaction:${message.id}:${reactor.id}`, 10 * 60_000)) return;
    if ((await usersBlocking(reactor.id, [owner])).has(owner)) return;
    if (channel.guild_id) {
        const [members, canView] = await Promise.all([loadAudienceMembers(channel.guild_id, { all: false, ids: [owner], roles: [] }), channelViewChecker(channel)]);
        if (!members.length || !canView(members[0])) return;
    } else if (!(channel.recipients ?? []).some((r) => r.user_id === owner)) return;

    const name = opts.nick || reactor.global_name || reactor.username;
    const emojiText = emoji.id ? `:${emoji.name ?? "emoji"}:` : (emoji.name ?? "");
    const excerpt = message.encrypted ? "" : (message.content ?? "").replace(/<a?(:\w+:)\d+>/g, "$1").replace(/\s+/g, " ").trim();
    const guild = channel.guild_id ? await Guild.findOne({ where: { id: channel.guild_id }, select: { id: true, name: true } }) : null;
    await dispatchUserPush(
        [owner],
        "reactions",
        {
            kind: "reaction",
            title: name,
            body: excerpt ? `Reacted ${emojiText} to: ${excerpt.length > 120 ? `${excerpt.slice(0, 119)}…` : excerpt}` : `Reacted ${emojiText} to your message`,
            emoji: emojiText,
            emoji_id: emoji.id ?? null,
            icon: avatarUrl(reactor),
            author_id: reactor.id,
            author_name: name,
            channel_id: channel.id,
            guild_id: channel.guild_id ?? null,
            where: channel.isDm() ? null : `#${channel.name}${guild ? `, ${guild.name}` : ""}`,
            message_id: message.id,
            encrypted: !!message.encrypted,
        },
        `reaction-${message.id}`,
    );
}

/** A new friend request, or one you sent being accepted. */
export async function pushFriendRequest(to_id: string, from: PushUser, accepted: boolean) {
    if (!mobileEnabled() || throttled(`friend:${to_id}:${from.id}:${accepted}`, 60 * 60_000)) return;
    const name = from.global_name || from.username;
    await dispatchUserPush(
        [to_id],
        "friend_requests",
        {
            kind: accepted ? "friend_accepted" : "friend_request",
            title: name,
            body: accepted ? "Accepted your friend request." : "Sent you a friend request.",
            icon: avatarUrl(from),
            author_id: from.id,
            author_name: name,
        },
        `friend-${from.id}`,
    );
}

const lastStatus = new Map<string, string>();

/** Tells friends who opted in when someone comes online (at most once every 30 minutes per pair). */
export async function pushFriendOnline(user_id: string, status: string) {
    const previous = lastStatus.get(user_id);
    lastStatus.set(user_id, status);
    if (previous === undefined || previous !== "offline" || status === "offline" || !mobileEnabled()) return;
    const friends: { id: string }[] = await PushDevice.query(
        `SELECT DISTINCT r.from_id::text AS id FROM relationships r JOIN push_devices d ON d.user_id = r.from_id AND d.provider = ANY($3::text[])
         WHERE r.to_id = $1 AND r.type = $2 AND (d.options->>'friend_online')::boolean IS TRUE`,
        [user_id, RelationshipType.FRIEND, mobileProviders()],
    );
    const ids = friends.map((f) => f.id).filter((id) => !throttled(`online:${id}:${user_id}`, 30 * 60_000));
    if (!ids.length) return;
    const user: PushUser | undefined = (
        await Member.query(`SELECT id::text AS id, username, global_name, avatar FROM users WHERE id = $1`, [user_id])
    )[0];
    if (!user) return;
    const name = user.global_name || user.username;
    await dispatchUserPush(
        ids,
        "friend_online",
        { kind: "friend_online", title: name, body: status === "idle" ? "Is now idle." : status === "dnd" ? "Is online (Do Not Disturb)." : "Is now online.", icon: avatarUrl(user), author_id: user.id, author_name: name },
        `online-${user.id}`,
    );
}

onPresenceBroadcast((user_id, status) => {
    pushFriendOnline(user_id, status).catch((e) => console.warn("[Push] friend online push failed:", (e as Error).message));
});


/**
 * DM and group calls ring phones whose app is closed: a high-priority push when someone starts ringing them, and one
 * that takes the ring back when they answer, decline, the call ends or it times out. Apps that are open ring from the
 * gateway's CALL_UPDATE, so their devices are skipped; nobody on Do Not Disturb is rung.
 */
export async function pushCallRing(channelId: string, ringerId: string | null, started: string[], stopped: string[]) {
    if (!mobileEnabled()) return;
    const send = async (user_ids: string[], data: Record<string, string>, skipOpen: boolean) => {
        if (!user_ids.length) return;
        const devices: PushDeviceRow[] = await PushDevice.query(
            `SELECT d.id::text AS id, d.user_id::text AS user_id, d.session_id, d.provider, d.token, d.keys, d.options FROM push_devices d
             WHERE d.provider = ANY($2::text[]) AND d.user_id = ANY($1::bigint[]) AND COALESCE((d.options->>'calls')::boolean, true)`,
            [user_ids, mobileProviders()],
        );
        if (!devices.length) return;
        const [quiet, openApps] = await Promise.all([
            skipOpen ? dndUsers(user_ids) : Promise.resolve(new Set<string>()),
            skipOpen ? connectedSessions(devices.flatMap((d) => (d.session_id ? [d.session_id] : []))) : Promise.resolve(new Set<string>()),
        ]);
        await Promise.all(
            devices
                .filter((d) => !quiet.has(d.user_id) && !(d.session_id && openApps.has(d.session_id)))
                .map(async (device) => {
                    try {
                        const { gone } = await sendMobilePush(device, { ...data, sent_at: Date.now() }, `call-${channelId}`);
                        if (gone) await PushDevice.delete({ id: device.id });
                    } catch (e) {
                        console.warn(`[Push] call delivery to device ${device.id} failed:`, (e as Error).message);
                    }
                }),
        );
    };
    if (started.length && ringerId) {
        const ringer: PushUser | undefined = (await Member.query(`SELECT id::text AS id, username, global_name, avatar FROM users WHERE id = $1`, [ringerId]))[0];
        const channel = await Channel.findOne({ where: { id: channelId }, select: { id: true, type: true, name: true } });
        const name = ringer ? ringer.global_name || ringer.username : "Someone";
        await send(
            started,
            {
                kind: "call_ring",
                channel_id: channelId,
                author_id: ringerId,
                author_name: name,
                icon: ringer ? avatarUrl(ringer) : "",
                group: channel?.type === ChannelType.GROUP_DM ? channel.name || "" : "",
            },
            true,
        );
    }
    // The stop always goes out: the phone that rang may still be showing it even if its app has opened since.
    if (stopped.length) await send(stopped, { kind: "call_ring_stop", channel_id: channelId }, false);
}

PrivateCalls.ringListener = (channelId, ringerId, started, stopped) => {
    pushCallRing(channelId, ringerId, started, stopped).catch((e) => console.warn("[Push] call ring push failed:", (e as Error).message));
};
