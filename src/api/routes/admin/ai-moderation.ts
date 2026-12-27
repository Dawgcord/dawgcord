/* SPDX-License-Identifier: AGPL-3.0-only */
import { Request, Response, Router } from "express";
import { HTTPError } from "lambert-server/HTTPError";
import { route } from "@spacebar/api/middlewares";
import { MoreThanOrEqual } from "typeorm";
import { AiModerationJob, Channel, getDatabase, Guild, Message } from "@spacebar/database";
import { aiModerationConfig, classifyModeration } from "../../util/utility/aiModerationProvider";
import { aiActivity, enqueueAiModeration, suppressTrustedLinkOnlyFalsePositive } from "../../util/utility/aiModeration";
import { applyThresholds, ExemptionReason, maskNames, SAFE_TERM_LIMIT } from "../../util/utility/aiModerationPolicy";
import { disabledGuildIds, exemptionFor, getAiSettings, guildScanEnabled, memberNamesIn, saveAiSettings, setGuildScanEnabled } from "../../util/utility/aiModerationSettings";

const ID = /^\d{1,20}$/;
const TEXT_CHANNEL_TYPES = [0, 5, 10, 11, 12, 15, 16];

/** The messages a scan covers: one server, optionally one channel and a time window, newest first. */
async function scanMessages(body: Record<string, unknown> | undefined) {
    const guild_id = body?.guild_id;
    if (typeof guild_id !== "string" || !ID.test(guild_id)) throw new HTTPError("Valid server ID required", 400);
    const channel_id = body?.channel_id;
    if (channel_id != null && channel_id !== "" && (typeof channel_id !== "string" || !ID.test(channel_id))) throw new HTTPError("Invalid channel ID", 400);
    const limit = Math.min(500, Math.max(1, Math.floor(Number(body?.limit ?? 100)) || 100));
    const hours = body?.since_hours == null || body.since_hours === "" ? undefined : Math.min(24 * 30, Math.max(1, Math.floor(Number(body.since_hours)) || 0));
    await Guild.findOneOrFail({ where: { id: guild_id }, select: { id: true } });
    if (channel_id) {
        const channel = await Channel.findOne({ where: { id: channel_id as string, guild_id }, select: { id: true } });
        if (!channel) throw new HTTPError("That channel isn't in this server", 400);
    }
    const messages = await Message.find({
        where: { guild_id, ...(channel_id ? { channel_id: channel_id as string } : {}), ...(hours ? { timestamp: MoreThanOrEqual(new Date(Date.now() - hours * 3600_000)) } : {}) },
        relations: { author: true, attachments: true },
        order: { id: "DESC" },
        take: limit,
    });
    const settings = await getAiSettings();
    const exemptCache = new Map<string, ExemptionReason | null>();
    const exempt: Record<string, number> = {};
    const eligible: Message[] = [];
    let unscannable = 0;
    for (const message of messages) {
        if (message.encrypted || (!message.content?.trim() && !message.attachments?.length)) {
            unscannable++;
            continue;
        }
        const author = message.author_id ? String(message.author_id) : "";
        if (!exemptCache.has(author)) exemptCache.set(author, await exemptionFor(author, guild_id, settings));
        const reason = exemptCache.get(author);
        if (reason) exempt[reason] = (exempt[reason] ?? 0) + 1;
        else eligible.push(message);
    }
    return { guild_id, messages, eligible, exempt, unscannable, enabled: await guildScanEnabled(guild_id) };
}

const router = Router({ mergeParams: true });

router.get(
    "/",
    route({ right: "VIEW_MODERATION", spacebarOnly: true, description: "AI moderation configuration status and failed scans; credentials are never returned" }),
    async (_req: Request, res: Response) => {
        const config = aiModerationConfig();
        const [counts, failures] = await Promise.all([
            AiModerationJob.createQueryBuilder("job")
                .select("job.state", "state")
                .addSelect("COUNT(*)", "count")
                .groupBy("job.state")
                .getRawMany<{ state: string; count: string }>(),
            AiModerationJob.find({
                where: { state: "failed" },
                select: { id: true, message_id: true, guild_id: true, error_code: true, attempts: true, created_at: true },
                order: { created_at: "DESC" },
                take: 20,
            }),
        ]);
        res.json({
            enabled: config.enabled,
            configured: config.configured,
            valid_provider: config.validProvider,
            provider: config.provider,
            model: config.model,
            counts: Object.fromEntries(counts.map((item) => [item.state, Number(item.count)])),
            failures,
            activity: aiActivity,
        });
    },
);

router.post("/retry/:job_id", route({ right: "MODERATE_USERS", spacebarOnly: true, description: "Retry one failed AI scan" }), async (req: Request, res: Response) => {
    if (!aiModerationConfig().configured) throw new HTTPError("Configure AI moderation in the server environment first", 400);
    const id = req.params.job_id as string;
    if (!/^[a-f0-9]{64}$/.test(id)) throw new HTTPError("Invalid job ID", 400);
    const result = await AiModerationJob.update({ id, state: "failed" }, { state: "pending", attempts: 0, next_attempt_at: new Date(), error_code: null });
    if (!result.affected) throw new HTTPError("Failed scan no longer exists or was already retried", 409);
    res.sendStatus(204);
});

router.post(
    "/scan-recent",
    route({ right: "MANAGE_USERS", spacebarOnly: true, description: "Queue unencrypted messages of one server or channel, newest first, up to 500" }),
    async (req: Request, res: Response) => {
        if (!req.rights.has("MANAGE_GUILDS")) throw new HTTPError("Scanning a server requires MANAGE_GUILDS", 403);
        if (!aiModerationConfig().configured) throw new HTTPError("Configure AI moderation in the server environment first", 400);
        const scan = await scanMessages(req.body);
        if (!scan.enabled) throw new HTTPError("AI scanning is switched off for this server", 409);
        for (const message of scan.eligible) await enqueueAiModeration(message);
        res.json({ eligible: scan.eligible.length, examined: scan.messages.length, exempt: scan.exempt, unscannable: scan.unscannable });
    },
);

router.get(
    "/settings",
    route({ right: "VIEW_MODERATION", spacebarOnly: true, description: "AI moderation settings: exemptions, safe words and confidence thresholds" }),
    async (_req: Request, res: Response) => {
        res.json(await getAiSettings(true));
    },
);

router.put(
    "/settings",
    route({ right: "MANAGE_USERS", spacebarOnly: true, description: "Change AI moderation exemptions, safe words and confidence thresholds" }),
    async (req: Request, res: Response) => {
        res.json(await saveAiSettings(req.body, req.user_id));
    },
);

router.post(
    "/safe-terms",
    route({ right: "MODERATE_USERS", spacebarOnly: true, description: "Add or remove one word the AI should treat as safe, such as a member's name" }),
    async (req: Request, res: Response) => {
        const term = typeof req.body?.term === "string" ? req.body.term.trim().replace(/\s+/g, " ") : "";
        if (term.length < 2 || term.length > 64 || /[\n\r]/.test(term)) throw new HTTPError("A safe word is 2 to 64 characters on one line", 400);
        const current = await getAiSettings(true);
        const remove = req.body?.remove === true;
        const exists = current.safeTerms.some((item) => item.toLowerCase() === term.toLowerCase());
        if (!remove && !exists && current.safeTerms.length >= SAFE_TERM_LIMIT) throw new HTTPError("The safe word list is full", 400);
        const safeTerms = remove ? current.safeTerms.filter((item) => item.toLowerCase() !== term.toLowerCase()) : exists ? current.safeTerms : [...current.safeTerms, term];
        res.json(await saveAiSettings({ safeTerms }, req.user_id));
    },
);

router.get(
    "/stats",
    route({ right: "VIEW_MODERATION", spacebarOnly: true, description: "AI moderation results of the last days: scans, flags and how many flags staff dismissed" }),
    async (req: Request, res: Response) => {
        const days = Math.min(30, Math.max(1, Math.floor(Number(req.query.days ?? 7)) || 7));
        const database = getDatabase();
        if (!database) throw new HTTPError("The database isn't ready", 503);
        const [byStatus, byCategory, scans] = await Promise.all([
            database.query(`SELECT status, count(*)::int AS count FROM reports WHERE type = 'ai_message' AND created_at > now() - make_interval(days => $1) GROUP BY status`, [days]),
            database.query(
                `SELECT c AS category, r.status, count(*)::int AS count FROM reports r,
                 jsonb_array_elements_text(CASE WHEN jsonb_typeof(r.elements -> 'categories') = 'array' THEN r.elements -> 'categories' ELSE '[]'::jsonb END) c
                 WHERE r.type = 'ai_message' AND r.created_at > now() - make_interval(days => $1) GROUP BY c, r.status`,
                [days],
            ),
            database.query(`SELECT count(*)::int AS count FROM ai_moderation_jobs WHERE state = 'complete' AND created_at > now() - make_interval(days => $1)`, [days]),
        ]);
        const status = Object.fromEntries((byStatus as { status: string; count: number }[]).map((row) => [row.status, row.count]));
        const decided = (status.resolved ?? 0) + (status.dismissed ?? 0);
        const categories: Record<string, { open: number; resolved: number; dismissed: number }> = {};
        for (const row of byCategory as { category: string; status: "open" | "resolved" | "dismissed"; count: number }[]) {
            categories[row.category] ??= { open: 0, resolved: 0, dismissed: 0 };
            categories[row.category][row.status] = row.count;
        }
        res.json({
            days,
            scanned: (scans as { count: number }[])[0]?.count ?? 0,
            scanned_note: "Finished scans are kept 7 days, so longer ranges count flags only",
            flagged: Object.values(status).reduce((sum: number, count) => sum + (count as number), 0),
            open: status.open ?? 0,
            resolved: status.resolved ?? 0,
            dismissed: status.dismissed ?? 0,
            false_positive_rate: decided ? Number(((status.dismissed ?? 0) / decided).toFixed(3)) : null,
            categories,
        });
    },
);

router.get(
    "/guilds",
    route({ right: "VIEW_MODERATION", spacebarOnly: true, description: "Servers with their AI scanning switch, searchable by name or ID" }),
    async (req: Request, res: Response) => {
        const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
        const offset = Math.max(0, Math.floor(Number(req.query.offset ?? 0)) || 0);
        const limit = Math.min(100, Math.max(1, Math.floor(Number(req.query.limit ?? 25)) || 25));
        const query = Guild.createQueryBuilder("guild").select(["guild.id", "guild.name", "guild.icon"]).orderBy("guild.name", "ASC").skip(offset).take(limit);
        if (q) query.where(ID.test(q) ? "CAST(guild.id AS text) = :id OR guild.name ILIKE :like" : "guild.name ILIKE :like", { id: q, like: `%${q.replace(/[%_\\]/g, "\\$&")}%` });
        const [guilds, total] = await query.getManyAndCount();
        const disabled = await disabledGuildIds();
        const ids = guilds.map((guild) => guild.id);
        const flagged: { guild_id: string; count: number }[] = ids.length
            ? await getDatabase()!.query(`SELECT guild_id::text AS guild_id, count(*)::int AS count FROM reports WHERE type = 'ai_message' AND status = 'open' AND guild_id = ANY($1::bigint[]) GROUP BY guild_id`, [ids])
            : [];
        const open = new Map(flagged.map((row) => [row.guild_id, row.count]));
        res.json({
            total,
            guilds: guilds.map((guild) => ({ id: guild.id, name: guild.name, icon: guild.icon ?? null, enabled: !disabled.has(String(guild.id)), open_flags: open.get(String(guild.id)) ?? 0 })),
        });
    },
);

router.put(
    "/guilds/:guild_id",
    route({ right: "MODERATE_USERS", spacebarOnly: true, description: "Switch AI scanning on or off for one server" }),
    async (req: Request, res: Response) => {
        const guild_id = req.params.guild_id as string;
        if (!ID.test(guild_id) || typeof req.body?.enabled !== "boolean") throw new HTTPError("A server ID and enabled true or false are required", 400);
        await Guild.findOneOrFail({ where: { id: guild_id }, select: { id: true } });
        await setGuildScanEnabled(guild_id, req.body.enabled, req.user_id);
        res.json({ id: guild_id, enabled: req.body.enabled });
    },
);

router.get(
    "/guilds/:guild_id/channels",
    route({ right: "VIEW_MODERATION", spacebarOnly: true, description: "Text channels of one server, for choosing what to scan" }),
    async (req: Request, res: Response) => {
        const guild_id = req.params.guild_id as string;
        if (!ID.test(guild_id)) throw new HTTPError("Invalid server ID", 400);
        const channels = await Channel.find({ where: { guild_id }, select: { id: true, name: true, type: true }, order: { position: "ASC" }, take: 500 });
        res.json(channels.filter((channel) => TEXT_CHANNEL_TYPES.includes(Number(channel.type))).map((channel) => ({ id: channel.id, name: channel.name ?? channel.id })));
    },
);

router.post(
    "/scan-preview",
    route({ right: "MANAGE_USERS", spacebarOnly: true, description: "Count what a scan would queue, without queueing anything" }),
    async (req: Request, res: Response) => {
        const scan = await scanMessages(req.body);
        res.json({ enabled: scan.enabled, examined: scan.messages.length, eligible: scan.eligible.length, exempt: scan.exempt, unscannable: scan.unscannable });
    },
);

router.post(
    "/test",
    route({ right: "MODERATE_USERS", spacebarOnly: true, description: "Check a message against the AI moderation rules without storing it or creating a report" }),
    async (req: Request, res: Response) => {
        const content = typeof req.body?.content === "string" ? req.body.content.slice(0, 4000) : "";
        if (!content.trim()) throw new HTTPError("Type a message to test", 400);
        const guild_id = typeof req.body?.guild_id === "string" && ID.test(req.body.guild_id) ? req.body.guild_id : undefined;
        const author_id = typeof req.body?.author_id === "string" && ID.test(req.body.author_id) ? req.body.author_id : undefined;
        const settings = await getAiSettings(true);
        const extra = Array.isArray(req.body?.names) ? (req.body.names as unknown[]).filter((name): name is string => typeof name === "string").slice(0, 20) : [];
        const exempt = author_id ? await exemptionFor(author_id, guild_id, settings) : null;
        const names = [...settings.safeTerms, ...extra, ...(settings.maskMemberNames && guild_id ? await memberNamesIn(guild_id, content) : [])];
        const { text, masked } = maskNames(content, names);
        const result: Record<string, unknown> = { exempt, masked_text: text, masked_terms: masked, settings_applied: { maskMemberNames: settings.maskMemberNames } };
        if (req.body?.classify !== false && !exempt) {
            if (!aiModerationConfig().configured) throw new HTTPError("Configure AI moderation in the server environment first", 400);
            const raw = await classifyModeration(JSON.stringify({ content: text, filenames: [] }), []);
            result.model_verdict = raw;
            result.verdict = suppressTrustedLinkOnlyFalsePositive(content, applyThresholds(raw, settings));
        }
        res.json(result);
    },
);

export default router;
