import { Request, Response, Router } from "express";
import { HTTPError } from "lambert-server/HTTPError";
import { route } from "@spacebar/api/middlewares";
import { AutomodRule, Channel, Guild } from "@spacebar/database";
import { AutomodKeywordPresetType, AutomodRuleActionType, AutomodRuleEventType, AutomodRuleTriggerType, ChannelType } from "@spacebar/schemas";
import { emitEvent } from "@spacebar/util";
import { validateAutomodRule } from "@spacebar/api/util";

const router = Router({ mergeParams: true });

// Reserved names keep the one-click controls separate from any rules server staff
// have created themselves. These are the platform's existing moderation engines.
const presets = {
    slurs: { name: "Dawgcord: hateful slurs", trigger_type: AutomodRuleTriggerType.KEYWORD_PRESET, trigger_metadata: { presets: [AutomodKeywordPresetType.SLURS], allow_list: [] } },
    spam: { name: "Dawgcord: repeated spam", trigger_type: AutomodRuleTriggerType.SPAM, trigger_metadata: {} },
    mentions: { name: "Dawgcord: mention spam", trigger_type: AutomodRuleTriggerType.MENTION_SPAM, trigger_metadata: { mention_total_limit: 5, mention_raid_protection_enabled: true } },
} as const;

type Preset = keyof typeof presets;

router.get(
    "/",
    route({ right: "MANAGE_GUILDS", spacebarOnly: true, description: "Show the server's quick moderation settings" }),
    async (req: Request, res: Response) => {
        const guild_id = req.params.guild_id as string;
        await Guild.findOneOrFail({ where: { id: guild_id }, select: { id: true } });
        const rules = await AutomodRule.find({ where: { guild_id }, order: { position: "ASC" } });
        res.json({
            presets: Object.fromEntries(Object.entries(presets).map(([key, def]) => {
                const rule = rules.find((r) => r.name === def.name && r.trigger_type === def.trigger_type);
                return [key, { enabled: rule?.enabled ?? false, rule_id: rule?.id ?? null, alert_channel_id: (rule?.actions as { type: number; metadata?: { channel_id?: string } }[] | undefined)?.find((a) => a.type === AutomodRuleActionType.SEND_ALERT_MESSAGE)?.metadata?.channel_id ?? null }];
            })),
            other_rules: rules.filter((r) => !Object.values(presets).some((def) => r.name === def.name && r.trigger_type === def.trigger_type)).map((r) => ({ id: r.id, name: r.name, enabled: r.enabled })),
        });
    },
);

router.put(
    "/:preset",
    route({ right: "MANAGE_GUILDS", spacebarOnly: true, description: "Enable or disable an anti-abuse rule for this server" }),
    async (req: Request, res: Response) => {
        const guild_id = req.params.guild_id as string;
        const preset = req.params.preset as Preset;
        if (!Object.hasOwn(presets, preset)) throw new HTTPError("Unknown moderation preset", 404);
        if (typeof req.body?.enabled !== "boolean") throw new HTTPError("enabled must be a boolean", 400);
        if (req.body.alert_channel_id != null && (typeof req.body.alert_channel_id !== "string" || !/^\d{1,20}$/.test(req.body.alert_channel_id)))
            throw new HTTPError("Invalid alert channel ID", 400);
        await Guild.findOneOrFail({ where: { id: guild_id }, select: { id: true } });
        const def = presets[preset];
        const existing = await AutomodRule.findOne({ where: { guild_id, name: def.name, trigger_type: def.trigger_type } });
        // For disabled rules, don't create a new disabled entry. Re-enable later if desired.
        if (!existing && !req.body.enabled) return res.json({ enabled: false });
        const alert_channel_id: string | undefined = req.body.alert_channel_id || undefined;
        if (alert_channel_id) {
            const channel = await Channel.findOne({ where: { guild_id, id: alert_channel_id }, select: { id: true, type: true } });
            if (!channel || ![ChannelType.GUILD_TEXT, ChannelType.GUILD_NEWS].includes(channel.type)) throw new HTTPError("Choose a text channel in this server for alerts", 400);
        }
        const actions = [
            { type: AutomodRuleActionType.BLOCK_MESSAGE, metadata: {} },
            ...(alert_channel_id ? [{ type: AutomodRuleActionType.SEND_ALERT_MESSAGE, metadata: { channel_id: alert_channel_id } }] : []),
        ];
        const data = await validateAutomodRule(guild_id, {
            name: def.name,
            trigger_type: def.trigger_type,
            event_type: AutomodRuleEventType.MESSAGE_SEND,
            trigger_metadata: def.trigger_metadata,
            actions,
            enabled: req.body.enabled,
        }, existing ?? undefined);
        const rule = existing ?? AutomodRule.create({ guild_id, creator_id: null, position: await AutomodRule.count({ where: { guild_id } }) });
        Object.assign(rule, data);
        await rule.save();
        await emitEvent({ event: existing ? "AUTO_MODERATION_RULE_UPDATE" : "AUTO_MODERATION_RULE_CREATE", guild_id, data: rule.toJSON() });
        res.json({ enabled: rule.enabled, rule_id: rule.id });
    },
);

export default router;
