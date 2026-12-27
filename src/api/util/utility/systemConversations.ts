/* SPDX-License-Identifier: AGPL-3.0-only */
import { In, IsNull, Not } from "typeorm";
import imageSize from "image-size";
import { Attachment, Channel, Message, Recipient, SYSTEM_CONVERSATION_USERNAMES, User } from "@spacebar/database";
import { ChannelType } from "@spacebar/schemas";
import { emitEvent, MessageFlags, MessageUpdateEvent } from "@spacebar/util";
import { storage } from "@spacebar/cdn/util/Storage";
import { getSystemAccount, plainSystemConversation } from "./systemAccounts";
import { decryptSystemConversation, OfficialMessagePayload } from "./officialConversations";
import { decryptSystemFile } from "./systemEncryption";

const SAFETY_CARDS = ["safety_system_notification", "safety_policy_notice"];

async function plainAttachments(message: Message, payload: OfficialMessagePayload) {
    const stored = await Attachment.find({ where: { message_id: message.id } });
    for (const meta of payload.attachments ?? []) {
        const attachment = stored.find((candidate) => candidate.filename === meta.name);
        if (!attachment) continue;
        const previous = attachment.filename;
        const from = `attachments/${message.channel_id}/${attachment.id}/${previous}`;
        const sealed = await storage.get(from);
        if (!sealed) continue;
        const data = decryptSystemFile(meta, sealed);
        const filename = (meta.filename || "file").replace(/[/\\?%*:|"<>\s]+/g, "_").slice(0, 200) || "file";
        await storage.set(`attachments/${message.channel_id}/${attachment.id}/${filename}`, data);
        let size: { width?: number; height?: number } = {};
        if (meta.content_type?.startsWith("image/")) {
            try {
                size = imageSize(data);
            } catch {
                size = {};
            }
        }
        await Attachment.update(
            { id: attachment.id },
            {
                filename,
                size: data.length,
                content_type: meta.content_type || "application/octet-stream",
                ...(size.width && size.height ? { width: size.width, height: size.height } : {}),
            },
        );
        if (filename !== previous) await storage.delete(from).catch(() => undefined);
    }
}

async function plainMessages(channel: Channel, system: User) {
    let converted = 0;
    let failed = 0;
    const skipped: string[] = [];
    for (;;) {
        const pending = await Message.find({
            where: { channel_id: channel.id, encrypted: Not(IsNull()), ...(skipped.length ? { id: Not(In(skipped)) } : {}) },
            order: { id: "ASC" },
            take: 20,
        });
        if (!pending.length) break;
        const results = await decryptSystemConversation(pending, system);
        for (const [index, message] of pending.entries()) {
            const result = results[index];
            if (result.status !== "fulfilled") {
                skipped.push(message.id);
                failed++;
                continue;
            }
            const payload = result.value;
            try {
                await plainAttachments(message, payload);
                const embeds = (payload.embeds ?? []).filter((embed) => SAFETY_CARDS.includes(String(embed.type)));
                await Message.update(
                    { id: message.id },
                    {
                        content: payload.content,
                        embeds: embeds as Message["embeds"],
                        encrypted: null,
                        flags: Number(BigInt(message.flags ?? 0) & ~MessageFlags.FLAGS.SUPPRESS_EMBEDS),
                    },
                );
                const fresh = await Message.findOne({ where: { id: message.id }, relations: { author: true, attachments: true } });
                if (fresh)
                    await emitEvent({
                        event: "MESSAGE_UPDATE",
                        channel_id: message.channel_id,
                        data: { ...fresh.toJSON(), encrypted: null, nonce: undefined } as unknown as MessageUpdateEvent["data"],
                    } satisfies MessageUpdateEvent);
                converted++;
            } catch (error) {
                skipped.push(message.id);
                failed++;
                console.error(`[System] couldn't convert message ${message.id}`, error);
            }
        }
    }
    return { converted, failed };
}

export async function convertSystemConversations() {
    const keyed = await Promise.all([getSystemAccount("official"), getSystemAccount("appeals")]);
    const others = await User.find({
        where: [{ system: true }, { username: In(SYSTEM_CONVERSATION_USERNAMES) }],
        select: { id: true, username: true, flags: true, system: true },
    });
    const accounts = [...keyed, ...others.filter((user) => !keyed.some((known) => known.id === user.id))];
    let channels = 0;
    let converted = 0;
    let failed = 0;
    for (const account of accounts) {
        const canOpen = keyed.some((known) => known.id === account.id);
        const recipients = await Recipient.find({ where: { user_id: account.id }, select: { channel_id: true } });
        for (let index = 0; index < recipients.length; index += 200) {
            const found = await Channel.find({
                where: { id: In(recipients.slice(index, index + 200).map((r) => r.channel_id)), type: In([ChannelType.DM, ChannelType.GROUP_DM]) },
                relations: { recipients: true },
            });
            for (const channel of found) {
                if (await plainSystemConversation(channel)) channels++;
                if (!canOpen || channel.type !== ChannelType.DM) continue;
                const result = await plainMessages(channel, account).catch((error) => {
                    console.error(`[System] couldn't convert the conversation ${channel.id}`, error);
                    return { converted: 0, failed: 1 };
                });
                converted += result.converted;
                failed += result.failed;
            }
        }
    }
    if (channels || converted || failed)
        console.log(`[System] system conversations are plain now: ${channels} conversations, ${converted} messages converted${failed ? `, ${failed} couldn't be opened` : ""}`);
    return { channels, converted, failed };
}
