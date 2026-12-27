/* SPDX-License-Identifier: AGPL-3.0-only */
import path from "node:path";
import { NextFunction, Request, Response } from "express";
import { In } from "typeorm";
import { ActivityInstance, ActivityInstanceParticipant, ActivityInstances, Channel, Member, User } from "@spacebar/database";
import { Config, getPermission, Snowflake, uploadMessageFiles } from "@spacebar/util";
import { MessageCreateSchema } from "@spacebar/schemas";
import { publishUserMessage } from "@spacebar/api/util/handlers/UserMessage";
import { isAppErrorLevel, saveAppError } from "@spacebar/api/util/utility/appErrors";
import { ACTIVITY_ASSETS, BuiltinActivity, readProxyTicket } from "./common";
import { createRoomEngine, GameModule, Person } from "./rooms/engine";

const ACCESS_TTL = 5_000;
const access = new Map<string, number>();
const diagnosticRates = new Map<string, { count: number; until: number }>();

export async function activityPeople(instanceId: string): Promise<Person[]> {
    const rows = await ActivityInstances.participants(instanceId);
    const ids = [...new Set(rows.map((r) => r.user_id))];
    const users = ids.length
        ? await User.find({
              where: { id: In(ids) },
              select: { id: true, username: true, global_name: true, avatar: true },
          })
        : [];
    const guildId = (
        await ActivityInstance.findOne({
            where: { id: instanceId },
            select: { id: true, guild_id: true },
        })
    )?.guild_id;
    const members =
        guildId && ids.length
            ? await Member.find({
                  where: { guild_id: guildId, id: In(ids) },
                  select: { id: true, nick: true },
              })
            : [];
    const cdn = (Config.get().cdn.endpointPublic ?? "").replace(/\/$/, "");
    return ids.flatMap((id) => {
        const user = users.find((u) => u.id === id);
        if (!user) return [];
        const avatar = user.avatar
            ? `${cdn}/avatars/${user.id}/${user.avatar}.${user.avatar.startsWith("a_") ? "gif" : "png"}?size=64`
            : `${cdn}/embed/avatars/${Number((BigInt(user.id) >> 22n) % 6n)}.png`;
        return [{ id: user.id, name: members.find((m) => m.id === user.id)?.nick || user.global_name || user.username, avatar }];
    });
}

export const authorizeActivity = async (req: Request, res: Response, next: NextFunction) => {
    const applicationId = res.locals.applicationId as string;
    const ticket = readProxyTicket(req.get("x-proxy-ticket") ?? req.query.ticket, applicationId);
    if (!ticket) return res.status(401).json({ message: "Invalid proxy ticket" });
    const instance = await ActivityInstances.find(applicationId, req.params.instance_id as string);
    if (!instance) return res.status(404).json({ message: "Unknown activity instance" });
    const key = `${instance.id}:${ticket.uid}`;
    if ((access.get(key) ?? 0) < Date.now()) {
        if (!(await ActivityInstanceParticipant.exists({ where: { instance_id: instance.id, user_id: ticket.uid } })))
            return res.status(403).json({ message: "You are not in this activity" });
        if (access.size > 50_000) access.clear();
        access.set(key, Date.now() + ACCESS_TTL);
    }
    res.locals.userId = ticket.uid;
    res.locals.instanceId = instance.id;
    res.locals.client = String(req.get("x-client-id") ?? req.query.client ?? "");
    next();
};

export const activityDiagnostics = (activityName: string) => async (req: Request, res: Response) => {
    const { instanceId, userId } = res.locals as { instanceId: string; userId: string };
    const body = (req.body ?? {}) as Record<string, unknown>;
    const level = body.level;
    if (!isAppErrorLevel(level)) return res.status(400).json({ message: "level must be crash, error or warning" });
    const message = typeof body.message === "string" ? body.message.slice(0, 2000).trim() : "";
    const details = typeof body.details === "string" ? body.details.slice(0, 16 * 1024) : "";
    if (!message && !details.trim()) return res.status(400).json({ message: "message or details is required" });

    const key = `${instanceId}:${userId}`;
    const now = Date.now();
    if (diagnosticRates.size > 10_000) for (const [entry, value] of diagnosticRates) if (value.until <= now) diagnosticRates.delete(entry);
    const rate = diagnosticRates.get(key);
    if (rate && rate.until > now && rate.count >= 15) return res.status(429).json({ message: `Too many ${activityName} diagnostics, try again later.` });
    if (!rate || rate.until <= now) diagnosticRates.set(key, { count: 1, until: now + 10 * 60_000 });
    else rate.count++;

    const userAgent = String(req.get("user-agent") ?? "unknown browser").slice(0, 120);
    const id = await saveAppError({
        platform: "web",
        level,
        message: message || `${activityName} browser diagnostic`,
        details: `Source: ${activityName} activity\nInstance: ${instanceId}\nBrowser: ${userAgent}\n\n${details}`.slice(0, 16 * 1024),
        appVersion: `Web ${activityName}`,
        device: userAgent,
        os: "web",
        occurredAt: typeof body.occurred_at === "string" ? body.occurred_at.slice(0, 40) : "",
        userId,
    });
    res.status(201).json({ id });
};

export interface RoomActivityDefinition<S> {
    key: string;
    name: string;
    description: string;
    tags: string[];
    shelfRank: number;
    game: GameModule<S>;
    meta?: Record<string, unknown>;
}

export function createRoomActivity<S>(definition: RoomActivityDefinition<S>): BuiltinActivity {
    const engine = createRoomEngine({
        game: definition.game,
        authorize: authorizeActivity,
        people: activityPeople,
        staticDir: path.join(ACTIVITY_ASSETS, definition.key),
        sharedDir: path.join(ACTIVITY_ASSETS, "_shared"),
        meta: { activity: definition.key, ...definition.meta },
        diagnostics: activityDiagnostics(definition.name),
        share: shareHandler(`${definition.key}.png`),
    });
    ActivityInstances.onChange((instance, participants) => {
        if (!engine.has(instance.id)) return;
        if (participants.length) void engine.refreshPeople(instance.id);
        else engine.end(instance.id);
    });
    return {
        key: definition.key,
        name: definition.name,
        description: definition.description,
        tags: definition.tags,
        shelfRank: definition.shelfRank,
        icon: "icon.png",
        assets: [
            { name: "embedded_cover", file: "cover.png" },
            { name: "embedded_background", file: "cover.png" },
        ],
        router: engine.router,
    };
}

export async function shareImageToChannel(userId: string, instanceId: string, buffer: Buffer, filename: string, content = "") {
    const instance = await ActivityInstance.findOne({ where: { id: instanceId }, select: { id: true, channel_id: true } });
    if (!instance) return { status: 404, message: "Unknown activity instance" };
    const channel = await Channel.findOne({ where: { id: instance.channel_id }, relations: { recipients: true } });
    if (!channel) return { status: 404, message: "Unknown channel" };
    if (channel.e2ee_enabled_at) return { status: 409, message: "Encrypted chats can't receive images from activities. Download the image instead." };
    const permission = await getPermission(userId, channel.guild_id ?? undefined, channel);
    if (!permission.has("SEND_MESSAGES") || (channel.guild_id && !permission.has("ATTACH_FILES"))) return { status: 403, message: "You can't send images in this chat." };
    const messageId = Snowflake.generate();
    const attachments = await uploadMessageFiles(`/attachments/${channel.id}/${messageId}`, [{ fieldname: "files[0]", mimetype: "image/png", originalname: filename, buffer }], []);
    await publishUserMessage({ channel, user_id: userId, body: { content } as MessageCreateSchema, message_id: messageId, attachments, permission });
    return { status: 201, message: "Sent" };
}

export const shareHandler = (filename: string) => async (req: Request, res: Response) => {
    const { instanceId, userId } = res.locals as { instanceId: string; userId: string };
    if (!Buffer.isBuffer(req.body) || req.body.length < 8 || req.body.readUInt32BE(0) !== 0x89504e47) return res.status(400).json({ message: "Expected a PNG image" });
    try {
        const content = typeof req.query.caption === "string" ? req.query.caption.slice(0, 500) : "";
        const result = await shareImageToChannel(userId, instanceId, req.body, filename, content);
        res.status(result.status).json({ message: result.message });
    } catch (error) {
        console.error("[Activities] Sharing an image failed:", error);
        res.status(500).json({ message: "Could not send the image" });
    }
};
