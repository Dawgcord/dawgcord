import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { AuditLog, Channel, Guild, Message, User } from "@spacebar/database";
import { In } from "typeorm";

const router = Router({ mergeParams: true });

// Read-only server moderation timeline. Only guild-scoped messages are included;
// this never reads private DMs or encrypted attachments. Historical deleted text
// cannot be reconstructed: the separate audit log records deletion metadata.
router.get(
    "/",
    route({ right: "MANAGE_GUILDS", spacebarOnly: true, description: "Recent server messages and moderation audit events" }),
    async (req: Request, res: Response) => {
        const guild_id = req.params.guild_id as string;
        await Guild.findOneOrFail({ where: { id: guild_id }, select: { id: true } });
        const [messages, audit] = await Promise.all([
            Message.createQueryBuilder("message")
                .leftJoin("message.author", "author")
                .select(["message.id", "message.channel_id", "message.author_id", "message.content", "message.encrypted", "message.timestamp", "message.edited_timestamp", "author.id", "author.username", "author.global_name"])
                .where("message.guild_id = :guild_id", { guild_id })
                .orderBy("message.id", "DESC")
                .take(40)
                .getMany(),
            AuditLog.find({ where: { guild_id }, order: { id: "DESC" }, take: 200 }),
        ]);
        const channelIds = [...new Set([...messages.map((m) => m.channel_id), ...audit.map((a) => a.options?.channel_id)].filter((x): x is string => !!x))];
        const userIds = [...new Set(audit.flatMap((a) => [a.user_id, a.target_id]).filter((x): x is string => !!x))];
        const [channels, users] = await Promise.all([
            channelIds.length ? Channel.find({ where: { id: In(channelIds), guild_id }, select: { id: true, name: true } }) : [],
            userIds.length ? User.find({ where: { id: In(userIds) }, select: { id: true, username: true, global_name: true } }) : [],
        ]);
        const channelNames = new Map(channels.map((c) => [c.id, c.name]));
        const userNames = new Map(users.map((u) => [u.id, u.global_name || u.username]));
        res.json({
            messages: messages.map((m) => ({
                id: m.id,
                channel_id: m.channel_id,
                channel_name: m.channel_id ? (channelNames.get(m.channel_id) ?? null) : null,
                author_id: m.author_id ?? null,
                author_name: m.author?.global_name || m.author?.username || null,
                // Only a short preview is shown; no full-content archive is created.
                preview: m.encrypted ? "(end-to-end encrypted)" : (m.content ?? "").slice(0, 240),
                timestamp: m.timestamp,
                edited_timestamp: m.edited_timestamp ?? null,
            })),
            events: audit.map((a) => ({
                id: a.id,
                type: a.action_type,
                executor_id: a.user_id,
                executor_name: a.user_id ? (userNames.get(a.user_id) ?? null) : null,
                target_id: a.target_id ?? null,
                target_name: a.target_id ? (userNames.get(a.target_id) ?? null) : null,
                reason: a.reason ?? null,
                channel_name: a.options?.channel_id ? (channelNames.get(a.options.channel_id) ?? null) : null,
                rule_name: a.options?.auto_moderation_rule_name ?? null,
                count: a.options?.count ?? null,
                detail: auditDetail(a.changes),
            })),
        });
    },
);

export default router;

function auditDetail(changes: { key: string; new_value?: unknown; old_value?: unknown }[] | undefined | null) {
    if (!Array.isArray(changes) || !changes.length) return null;
    const names = (value: unknown) => (Array.isArray(value) ? value.map((x) => (x && typeof x === "object" && "name" in x ? String(x.name) : String(x))).join(", ") : String(value));
    const parts = changes.slice(0, 6).map((change) => {
        if (change.key === "$add") return `roles added: ${names(change.new_value)}`;
        if (change.key === "$remove") return `roles removed: ${names(change.new_value)}`;
        if (change.key === "permissions") return `permissions ${change.old_value ?? "0"} → ${change.new_value ?? "0"}`;
        const value = change.new_value ?? change.old_value;
        return `${change.key}: ${typeof value === "object" ? JSON.stringify(value) : String(value)}`.slice(0, 120);
    });
    return parts.join(" · ").slice(0, 500);
}
