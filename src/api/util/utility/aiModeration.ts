/* SPDX-License-Identifier: AGPL-3.0-only */
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { EntityManager, Raw } from "typeorm";
import { AiModerationJob, Attachment, getDatabase, Message, Report, ReportSnapshot } from "@spacebar/database";
import { MessageFlags } from "@spacebar/util/util/MessageFlags";
import { ProcessLifecycle } from "@spacebar/util/util/ProcessLifecycle";
import { aiModerationConfig, classifyModeration, ModerationImage, ModerationVerdict } from "./aiModerationProvider";
import { applyThresholds, maskNames } from "./aiModerationPolicy";
import { exemptionFor, getAiSettings, guildScanEnabled, memberNamesIn } from "./aiModerationSettings";

export const aiActivity = {
    since: new Date().toISOString(),
    queued: 0,
    scanned: 0,
    flagged: 0,
    belowThreshold: 0,
    failed: 0,
    skipped: { not_configured: 0, scanning_off: 0, exempt: 0, encrypted_or_ephemeral: 0, empty: 0, already_reported: 0 } as Record<string, number>,
    lastScanAt: null as string | null,
    lastFlagAt: null as string | null,
    lastError: null as string | null,
};

const skip = (reason: keyof typeof aiActivity.skipped) => {
    aiActivity.skipped[reason] = (aiActivity.skipped[reason] ?? 0) + 1;
};

export function moderationRevision(message: Pick<Message, "id" | "content" | "attachments">) {
    return crypto
        .createHash("sha256")
        .update(JSON.stringify([message.id, message.content ?? "", (message.attachments ?? []).map((attachment) => attachment.id).sort()]))
        .digest("hex");
}

export async function enqueueAiModeration(message: Message, manager?: EntityManager) {
    if (!message.guild_id || !message.channel_id || ProcessLifecycle.shutdownRequested) return;
    if (!aiModerationConfig().configured) return skip("not_configured");
    if (message.encrypted || (message.flags & Number(MessageFlags.FLAGS.EPHEMERAL)) !== 0) return skip("encrypted_or_ephemeral");
    if (!message.content?.trim() && !message.attachments?.length) return skip("empty");
    if (!(await guildScanEnabled(message.guild_id))) return skip("scanning_off");
    if (await exemptionFor(message.author_id, message.guild_id)) return skip("exempt");
    const store = manager ?? getDatabase()?.manager;
    if (!store) return;
    const revision = moderationRevision(message);
    if (await store.exists(Report, { where: { type: "ai_message", elements: Raw((alias) => `${alias} ->> 'ai_revision' = :revision`, { revision }) } })) return skip("already_reported");
    aiActivity.queued++;
    const snapshot: ReportSnapshot = {
        content: (message.content ?? "").slice(0, 20000),
        author_id: message.author_id,
        author: message.author ? { id: message.author.id, username: message.author.username, global_name: message.author.global_name ?? null } : undefined,
        sent_at: message.timestamp?.toISOString(),
        attachments: (message.attachments ?? []).map((attachment) => ({
            id: attachment.id,
            filename: attachment.filename,
            url: attachment.toJSON().url,
            content_type: attachment.content_type ?? null,
        })),
    };
    await store
        .createQueryBuilder()
        .insert()
        .into(AiModerationJob)
        .values({
            id: revision,
            message_id: message.id,
            guild_id: message.guild_id,
            channel_id: message.channel_id,
            author_id: message.author_id ?? null,
            snapshot,
        })
        .orIgnore()
        .execute();
}

function runMediaCommand(command: string, args: string[], input?: Buffer, maxOutput = 5 * 1024 * 1024): Promise<Buffer> {
    return new Promise((resolve, reject) => {
        let child: ReturnType<typeof spawn>;
        try {
            child = spawn(command, args, { stdio: [input === undefined ? "ignore" : "pipe", "pipe", "ignore"] });
        } catch {
            reject(new Error("MEDIA_TOOL_UNAVAILABLE"));
            return;
        }
        const chunks: Buffer[] = [];
        let size = 0;
        let finished = false;
        const finish = (error?: Error, data?: Buffer) => {
            if (finished) return;
            finished = true;
            clearTimeout(timer);
            if (error) reject(error);
            else resolve(data ?? Buffer.alloc(0));
        };
        const timer = setTimeout(() => {
            child.kill("SIGKILL");
            finish(new Error("MEDIA_TOOL_TIMEOUT"));
        }, 8000);
        if (!child.stdout) {
            child.kill("SIGKILL");
            finish(new Error("MEDIA_TOOL_UNAVAILABLE"));
            return;
        }
        child.stdout.on("data", (chunk: Buffer) => {
            size += chunk.length;
            if (size > maxOutput) {
                child.kill("SIGKILL");
                finish(new Error("MEDIA_OUTPUT_TOO_LARGE"));
                return;
            }
            chunks.push(Buffer.from(chunk));
        });
        child.once("error", () => finish(new Error("MEDIA_TOOL_UNAVAILABLE")));
        child.once("close", (code) => {
            if (code !== 0) finish(new Error("MEDIA_TOOL_FAILED"));
            else finish(undefined, Buffer.concat(chunks));
        });
        if (input !== undefined) {
            if (!child.stdin) {
                child.kill("SIGKILL");
                finish(new Error("MEDIA_TOOL_UNAVAILABLE"));
                return;
            }
            child.stdin.on("error", () => {});
            child.stdin.end(input);
        }
    });
}

async function sampleVideoFrames(data: Buffer): Promise<Buffer[]> {
    // A private temporary file is necessary for MP4s whose moov atom is at the end;
    // ffprobe/ffmpeg cannot reliably seek those containers through a non-seekable pipe.
    const directory = await mkdtemp(join(tmpdir(), "dawgcord-ai-media-"));
    const inputPath = join(directory, "attachment.bin");
    try {
        await writeFile(inputPath, data, { mode: 0o600, flag: "wx" });
        const durationOutput = await runMediaCommand(
            "ffprobe",
            ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", inputPath],
            undefined,
            1024,
        );
        const duration = Number(durationOutput.toString("utf8").trim());
        if (!Number.isFinite(duration) || duration <= 0 || duration > 3600) throw new Error("VIDEO_PROBE_FAILED");
        const times = [...new Set([Math.min(0.1, duration / 2), duration / 2, Math.max(0, duration - Math.min(0.1, duration / 2))].map((time) => Number(time.toFixed(3))))];
        const frames: Buffer[] = [];
        for (const time of times) {
            const frame = await runMediaCommand(
                "ffmpeg",
                ["-hide_banner", "-loglevel", "error", "-nostdin", "-ss", String(time), "-i", inputPath, "-frames:v", "1", "-vf", "scale=1024:1024:force_original_aspect_ratio=decrease", "-threads", "1", "-f", "image2pipe", "-vcodec", "png", "pipe:1"],
                undefined,
            );
            if (frame.length) frames.push(frame);
            if (frames.length >= 3) break;
        }
        if (!frames.length) throw new Error("VIDEO_FRAME_EXTRACTION_FAILED");
        return frames;
    } finally {
        await rm(directory, { recursive: true, force: true }).catch(() => undefined);
    }
}
async function moderationImages(job: AiModerationJob) {
    const images: ModerationImage[] = [];
    let unscanned = 0;
    if (!job.snapshot.attachments?.length) return { images, unscanned };
    let render: typeof import("sharp");
    try {
        render = require("sharp");
    } catch {
        return { images, unscanned: job.snapshot.attachments.length };
    }
    const { storage } = require("../../../cdn/util/Storage") as typeof import("../../../cdn/util/Storage");
    for (const entry of job.snapshot.attachments ?? []) {
        const contentType = (entry.content_type ?? "").toLowerCase();
        const filename = entry.filename ?? "";
        const isVideo = /^video\//.test(contentType) || /\.(mp4|webm|mov|m4v|mkv|avi|mpeg|mpg)$/i.test(filename);
        const isImage = /^image\/(png|jpeg|gif|webp)$/.test(contentType) || /\.(png|jpe?g|gif|webp)$/i.test(filename);
        if (!entry.id || images.length >= 3 || (!isImage && !isVideo)) {
            unscanned++;
            continue;
        }
        const attachment = await Attachment.findOne({ where: { id: entry.id, message_id: job.message_id, channel_id: job.channel_id } });
        const maxBytes = isVideo ? 20 * 1024 * 1024 : 8 * 1024 * 1024;
        if (
            !attachment ||
            attachment.size > maxBytes ||
            /[/\\]/.test(attachment.filename) ||
            attachment.filename.includes(String.fromCharCode(0)) ||
            !/^\d{1,20}$/.test(attachment.id)
        ) {
            unscanned++;
            continue;
        }
        const path = "attachments/" + job.channel_id + "/" + attachment.id + "/" + attachment.filename;
        const read = await storage.openRead?.(path, AbortSignal.timeout(10000));
        if (!read) throw new Error("IMAGE_READ_FAILED");
        if (read.size > maxBytes) {
            read.stream.destroy();
            unscanned++;
            continue;
        }
        const chunks: Buffer[] = [];
        let size = 0;
        try {
            for await (const chunk of read.stream) {
                const buffer = Buffer.from(chunk);
                size += buffer.length;
                if (size > maxBytes) throw new Error(isVideo ? "VIDEO_TOO_LARGE" : "IMAGE_TOO_LARGE");
                chunks.push(buffer);
            }
        } finally {
            read.stream.destroy();
        }
        const data = Buffer.concat(chunks);
        if (isVideo) {
            try {
                const frames = await sampleVideoFrames(data);
                const available = 3 - images.length;
                for (const frame of frames.slice(0, available)) {
                    const normalized = await render(frame, { limitInputPixels: 16000000, animated: false })
                        .resize(1024, 1024, { fit: "inside", withoutEnlargement: true })
                        .png()
                        .toBuffer();
                    images.push({ mime: "image/png", data: normalized.toString("base64") });
                }
                if (frames.length > available) unscanned++;
            } catch {
                unscanned++;
            }
            continue;
        }
        const normalized = await render(data, { limitInputPixels: 16000000, animated: false })
            .rotate()
            .resize(1024, 1024, { fit: "inside", withoutEnlargement: true })
            .png()
            .toBuffer();
        images.push({ mime: "image/png", data: normalized.toString("base64") });
        if (contentType === "image/gif" || /\.gif$/i.test(filename)) unscanned++;
    }
    return { images, unscanned };
}
export function suppressTrustedLinkOnlyFalsePositive(content: string, verdict: ModerationVerdict): ModerationVerdict {
    if (!verdict.flagged || !verdict.categories.length || !verdict.categories.every((category) => category === "scam" || category === "illegal_activity")) return verdict;
    const urlPattern = /https?:\/\/[^\s<>"'()\]]+/gi;
    const urls = [...content.matchAll(urlPattern)].map((match) => match[0].replace(/[.,!?;:]+$/, ""));
    if (!urls.length) return verdict;
    const remainder = content.replace(urlPattern, "").replace(/[\s\[\]\(\)\{\}<>|*_~"'.,!?;:–—-]/g, "");
    if (remainder.length) return verdict;
    const domains = (process.env.AI_MODERATION_TRUSTED_DOMAINS ?? "dawgcord.lol,invite.dawgcord.lol")
        .split(",")
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean)
        .map((item) => ({ domain: item.replace(/^\*\./, "").replace(/\.$/, ""), wildcard: item.startsWith("*.") }));
    const trusted = urls.every((raw) => {
        try {
            const host = new URL(raw).hostname.toLowerCase().replace(/\.$/, "");
            return domains.some(({ domain, wildcard }) => host === domain || (wildcard && host.endsWith("." + domain)));
        } catch {
            return false;
        }
    });
    if (!trusted) return verdict;
    return {
        ...verdict,
        flagged: false,
        categories: [],
        confidence: Math.min(verdict.confidence, 0.25),
        reason: "A trusted Dawgcord invite or first-party link alone is not evidence of phishing or illegal activity.",
    };
}

async function processModerationJob(job: AiModerationJob) {
    const database = getDatabase();
    if (!database) return;
    try {
        const message = await Message.findOne({ where: { id: job.message_id, channel_id: job.channel_id, guild_id: job.guild_id } });
        if (!message || message.encrypted || (message.flags & Number(MessageFlags.FLAGS.EPHEMERAL)) !== 0) {
            await AiModerationJob.update({ id: job.id, state: "running", attempts: job.attempts }, { state: "complete", snapshot: {} });
            return;
        }
        const config = aiModerationConfig();
        const settings = await getAiSettings();
        // Checked again here, not just when queued: a server can be switched off, or an author made staff, while the job waits.
        if (!(await guildScanEnabled(job.guild_id)) || (await exemptionFor(job.author_id, job.guild_id, settings))) {
            await AiModerationJob.update({ id: job.id, state: "running", attempts: job.attempts }, { state: "complete", snapshot: {} });
            return;
        }
        const { images, unscanned } = await moderationImages(job);
        const messageText = job.snapshot.content ?? "";
        const filenames = job.snapshot.attachments?.map((attachment) => attachment.filename) ?? [];
        // Member names and the words staff marked as safe are hidden from the classifier: it sees "[name]", not "blackhu".
        const hidden = [...settings.safeTerms, ...(settings.maskMemberNames ? await memberNamesIn(job.guild_id, `${messageText}\n${filenames.join("\n")}`) : [])];
        const text = JSON.stringify({ content: maskNames(messageText, hidden).text, filenames: filenames.map((name) => maskNames(name, hidden).text) });
        const raw = await classifyModeration(text, images);
        const classified = applyThresholds(raw, settings);
        aiActivity.scanned++;
        aiActivity.lastScanAt = new Date().toISOString();
        if (raw.flagged && !classified.flagged) aiActivity.belowThreshold++;
        const verdict = suppressTrustedLinkOnlyFalsePositive(messageText, classified);
        if (unscanned) {
            verdict.flagged = true;
            verdict.categories.push("unscanned_media");
            verdict.reason = `${verdict.reason} ${unscanned} attachment(s) or animation remainder were not fully scanned; human review required.`.slice(0, 1000);
        }
        await database.transaction(async (manager) => {
            const locked = await manager.findOne(AiModerationJob, { where: { id: job.id }, lock: { mode: "pessimistic_write" } });
            if (locked?.state !== "running" || locked.attempts !== job.attempts) return;
            if (verdict.flagged) {
                const report = await manager.save(
                    Report.create({
                        type: "ai_message",
                        reported_user_id: job.author_id,
                        guild_id: job.guild_id,
                        channel_id: job.channel_id,
                        message_id: job.message_id,
                        reason: `AI review: ${verdict.categories.join(", ")}`,
                        snapshot: job.snapshot,
                        elements: {
                            ai_revision: job.id,
                            provider: config.provider,
                            model: config.model,
                            categories: verdict.categories,
                            confidence: String(verdict.confidence),
                            language: verdict.language,
                            explanation: verdict.reason,
                            images_scanned: String(images.length),
                            unscanned_media: String(unscanned),
                        },
                    }),
                );
                locked.report_id = report.id;
                aiActivity.flagged++;
                aiActivity.lastFlagAt = new Date().toISOString();
            }
            locked.state = "complete";
            locked.snapshot = {};
            locked.error_code = null;
            await manager.save(locked);
        });
    } catch (error) {
        const message = error instanceof Error ? error.message : "AI_SCAN_FAILED";
        const code = /^(AI_[A-Z_0-9]+|INVALID_AI_RESPONSE|IMAGE_[A-Z_]+)$/.test(message) ? message : "AI_SCAN_FAILED";
        await AiModerationJob.update(
            { id: job.id, state: "running", attempts: job.attempts },
            {
                state: job.attempts >= 3 ? "failed" : "pending",
                error_code: code,
                next_attempt_at: new Date(Date.now() + Math.min(60000, 10000 * 2 ** job.attempts)),
            },
        );
        aiActivity.failed++;
        aiActivity.lastError = `${new Date().toISOString()} ${code}`;
        console.warn(`[AI Moderation] Job ${job.id.slice(0, 12)}: ${code}`);
    }
}

export async function runAiModerationBatch() {
    if (!aiModerationConfig().configured || ProcessLifecycle.shutdownRequested) return;
    const database = getDatabase();
    if (!database) return;
    const jobs: AiModerationJob[] = await database.query(`WITH due AS (
        SELECT id FROM ai_moderation_jobs WHERE (state = 'pending' AND next_attempt_at <= now())
            OR (state = 'running' AND next_attempt_at <= now())
        ORDER BY created_at LIMIT 2 FOR UPDATE SKIP LOCKED
    ), claimed AS (UPDATE ai_moderation_jobs AS job SET state = 'running', attempts = job.attempts + 1,
        next_attempt_at = now() + interval '3 minutes' FROM due WHERE job.id = due.id RETURNING job.*) SELECT * FROM claimed`);
    await Promise.all(jobs.map(processModerationJob));
    await database.query(`DELETE FROM ai_moderation_jobs WHERE id IN (SELECT id FROM ai_moderation_jobs
        WHERE state = 'complete' AND created_at < now() - interval '7 days' ORDER BY created_at LIMIT 100)`);
}

let timer: ReturnType<typeof setInterval> | undefined;
let active: Promise<void> | undefined;

export function startAiModerationWorker() {
    if (timer || ProcessLifecycle.shutdownRequested) return;
    const config = aiModerationConfig();
    if (config.configured) console.log(`[AI Moderation] On: ${config.provider} (${config.model}). Staff, bots and exempt users aren't scanned; change that in the admin panel.`);
    else if (!config.enabled) console.log("[AI Moderation] Off: set AI_MODERATION_ENABLED=true and an API key to scan server messages.");
    else if (!config.validProvider) console.warn(`[AI Moderation] Off: unknown AI_MODERATION_PROVIDER "${config.provider}" (use groq or gemini).`);
    else console.warn(`[AI Moderation] Off: ${config.provider === "gemini" ? "GEMINI_API_KEY" : "GROQ_API_KEY"} is empty.`);
    const tick = () => {
        if (active || ProcessLifecycle.shutdownRequested) return;
        active = runAiModerationBatch()
            .catch(() => console.error("[AI Moderation] Worker failed; jobs remain queued"))
            .finally(() => {
                active = undefined;
            });
    };
    timer = setInterval(tick, 5000).unref();
    ProcessLifecycle.eventEmitter.once("shutdownRequested", () => {
        clearInterval(timer);
        timer = undefined;
    });
    ProcessLifecycle.eventEmitter.once("stopping", async () => {
        await active;
    });
    tick();
}
