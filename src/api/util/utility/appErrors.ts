/* SPDX-License-Identifier: AGPL-3.0-only */
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { ASSETS_FOLDER } from "@spacebar/util";

export const APP_ERROR_PLATFORMS = ["android", "ios", "desktop", "web"] as const;
export const DESKTOP_OS_PLATFORMS = ["windows", "macos", "linux"] as const;
export const APP_ERROR_LEVELS = ["crash", "error", "warning"] as const;
export type AppErrorPlatform = (typeof APP_ERROR_PLATFORMS)[number];
export type AppErrorLevel = (typeof APP_ERROR_LEVELS)[number];

export interface AppErrorReport {
    platform: AppErrorPlatform;
    level: AppErrorLevel;
    message: string;
    details: string;
    appVersion: string;
    device: string;
    os: string;
    occurredAt: string;
    userId: string | null;
}

export interface AppErrorSummary {
    id: string;
    platform: AppErrorPlatform;
    level: AppErrorLevel;
    message: string;
    app_version: string;
    device: string;
    os: string;
    occurred_at: string;
    received_at: string;
    user_id: string | null;
    size: number;
}

const MAX_PER_PLATFORM = 2000;
const ID = /^\d{13}-(crash|error|warning)-[0-9a-f]{8}$/;
const HEADER_BYTES = 4096;

export const appErrorsFolder = () => path.resolve(process.env.APP_ERRORS_DIR || path.join(ASSETS_FOLDER, "..", "apperrors"));

export const appErrorsFallbackFolder = () => path.resolve(process.env.APP_ERRORS_FALLBACK_DIR || path.join(process.cwd(), "apperrors"));

const folders = () => [...new Set([appErrorsFolder(), appErrorsFallbackFolder()])];

const NOT_WRITABLE = new Set(["EACCES", "EPERM", "EROFS"]);
let warnedNotWritable = false;

export const isAppErrorPlatform = (value: unknown): value is AppErrorPlatform => APP_ERROR_PLATFORMS.includes(value as AppErrorPlatform);

export const appErrorPlatformOf = (value: unknown): AppErrorPlatform | null =>
    isAppErrorPlatform(value) ? value : DESKTOP_OS_PLATFORMS.includes(value as (typeof DESKTOP_OS_PLATFORMS)[number]) ? "desktop" : null;

const SECRET_KEY = String.raw`[\w.-]*(?:token|password|passwd|secret|authorization|cookie|ticket|api[_ -]?key|session|mfa|otp)[\w.-]*`;

export function redactAppErrorText(text: string) {
    return text
        .replace(/\b(Bot|Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/g, "$1 [redacted]")
        .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, "[redacted-token]")
        .replace(/\b[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{16,}\b/g, "[redacted-token]")
        .replace(new RegExp(String.raw`(["']?${SECRET_KEY}["']?\s*[=:]\s*)("[^"]*"|'[^']*'|[^\s,;&}]+)`, "gi"), "$1[redacted]")
        .replace(/([?&#](?:token|code|state|ticket|discord_proxy_ticket|password|secret|key|signature)=)[^&#\s"']*/gi, "$1[redacted]")
        .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]")
        .replace(/(?<![\w.\/])(?!(?:10|127)\.)(?!192\.168\.)(?!172\.(?:1[6-9]|2\d|3[01])\.)(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\w.])/g, "[ip]");
}

async function moveLegacyDesktopReports() {
    for (const legacy of DESKTOP_OS_PLATFORMS) {
        const from = path.join(appErrorsFolder(), legacy);
        const names = await fs.readdir(from).catch(() => [] as string[]);
        if (!names.length) continue;
        const to = path.join(appErrorsFolder(), "desktop");
        await fs.mkdir(to, { recursive: true });
        for (const name of names) if (name.endsWith(".txt")) await fs.rename(path.join(from, name), path.join(to, name)).catch(() => undefined);
        await fs.rmdir(from).catch(() => undefined);
    }
}

let legacyMoved: Promise<void> | undefined;
const ready = () => (legacyMoved ??= moveLegacyDesktopReports().catch(() => undefined));
export const isAppErrorLevel = (value: unknown): value is AppErrorLevel => APP_ERROR_LEVELS.includes(value as AppErrorLevel);
export const isAppErrorId = (value: unknown): value is string => typeof value === "string" && ID.test(value);

const oneLine = (value: string, max: number) =>
    value
        .replace(/[\r\n\t]+/g, " ")
        .trim()
        .slice(0, max);

const fileOf = (root: string, platform: AppErrorPlatform, id: string) => path.join(root, platform, `${id}.txt`);

async function findFile(platform: AppErrorPlatform, id: string) {
    for (const root of folders()) {
        const file = fileOf(root, platform, id);
        if (await fs.stat(file).then((stat) => stat.isFile(), () => false)) return file;
    }
    return null;
}

async function writeReport(root: string, platform: AppErrorPlatform, id: string, text: string) {
    const folder = path.join(root, platform);
    await fs.mkdir(folder, { recursive: true });
    await fs.writeFile(fileOf(root, platform, id), text, { mode: 0o640 });
    await prune(folder);
}

export function formatAppError(report: AppErrorReport, receivedAt: Date) {
    return [
        `Level: ${report.level}`,
        `Platform: ${report.platform}`,
        `App: ${oneLine(report.appVersion, 100) || "-"}`,
        `Device: ${oneLine(report.device, 120) || "-"}`,
        `OS: ${oneLine(report.os, 120) || "-"}`,
        `User: ${report.userId ?? "-"}`,
        `Occurred: ${oneLine(report.occurredAt, 40) || "-"}`,
        `Received: ${receivedAt.toISOString()}`,
        `Message: ${oneLine(report.message, 2000) || "-"}`,
        "",
        report.details,
        "",
    ].join("\n");
}

export function parseAppError(id: string, platform: AppErrorPlatform, text: string, size: number): AppErrorSummary {
    const header: Record<string, string> = {};
    for (const line of text.split("\n")) {
        if (!line) break;
        const at = line.indexOf(": ");
        if (at > 0) header[line.slice(0, at)] = line.slice(at + 2);
    }
    const level = id.split("-")[1] as AppErrorLevel;
    const value = (key: string) => (header[key] && header[key] !== "-" ? header[key] : "");
    return {
        id,
        platform,
        level,
        message: value("Message"),
        app_version: value("App"),
        device: value("Device"),
        os: value("OS"),
        occurred_at: value("Occurred"),
        received_at: value("Received") || new Date(Number(id.split("-")[0])).toISOString(),
        user_id: value("User") || null,
        size,
    };
}

async function prune(folder: string) {
    const names = (await fs.readdir(folder).catch(() => [] as string[])).filter((name) => name.endsWith(".txt")).sort();
    for (const name of names.slice(0, Math.max(0, names.length - MAX_PER_PLATFORM))) await fs.rm(path.join(folder, name), { force: true }).catch(() => undefined);
}

export async function saveAppError(input: AppErrorReport, now = new Date()) {
    await ready();
    const report = {
        ...input,
        message: redactAppErrorText(input.message),
        details: redactAppErrorText(input.details),
        device: redactAppErrorText(input.device),
        os: redactAppErrorText(input.os),
    };
    const id = `${now.getTime()}-${report.level}-${crypto.randomBytes(4).toString("hex")}`;
    const text = formatAppError(report, now);
    try {
        await writeReport(appErrorsFolder(), report.platform, id, text);
    } catch (error) {
        const code = (error as NodeJS.ErrnoException).code ?? "";
        if (!NOT_WRITABLE.has(code) || appErrorsFallbackFolder() === appErrorsFolder()) throw error;
        if (!warnedNotWritable) {
            warnedNotWritable = true;
            console.error(`[AppErrors] ${appErrorsFolder()} is not writable (${code}), keeping reports in ${appErrorsFallbackFolder()} instead. Give the server's user write access to it.`);
        }
        await writeReport(appErrorsFallbackFolder(), report.platform, id, text);
    }
    return id;
}

export async function listAppErrors(options: { platform?: AppErrorPlatform; level?: AppErrorLevel; limit?: number; before?: string } = {}) {
    await ready();
    const limit = Math.min(Math.max(options.limit ?? 100, 1), 500);
    const platforms = options.platform ? [options.platform] : [...APP_ERROR_PLATFORMS];
    const entries: { platform: AppErrorPlatform; id: string; file: string }[] = [];
    const seen = new Set<string>();
    for (const root of folders())
        for (const platform of platforms) {
            const names = await fs.readdir(path.join(root, platform)).catch(() => [] as string[]);
            for (const name of names) {
                const id = name.replace(/\.txt$/, "");
                if (!isAppErrorId(id) || seen.has(`${platform}/${id}`) || (options.level && id.split("-")[1] !== options.level) || (options.before && id >= options.before)) continue;
                seen.add(`${platform}/${id}`);
                entries.push({ platform, id, file: fileOf(root, platform, id) });
            }
        }
    entries.sort((a, b) => (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
    const page = entries.slice(0, limit);
    const errors = await Promise.all(
        page.map(async ({ platform, id, file }) => {
            const handle = await fs.open(file, "r").catch(() => null);
            if (!handle) return null;
            try {
                const { size } = await handle.stat();
                const buffer = Buffer.alloc(Math.min(size, HEADER_BYTES));
                await handle.read(buffer, 0, buffer.length, 0);
                return parseAppError(id, platform, buffer.toString("utf8"), size);
            } finally {
                await handle.close();
            }
        }),
    );
    const counts: Record<string, number> = {};
    for (const entry of entries) counts[entry.platform] = (counts[entry.platform] ?? 0) + 1;
    return { errors: errors.filter((entry): entry is AppErrorSummary => !!entry), total: entries.length, counts };
}

export async function readAppError(platform: AppErrorPlatform, id: string) {
    if (!isAppErrorId(id)) return null;
    const file = await findFile(platform, id);
    return file ? fs.readFile(file, "utf8").catch(() => null) : null;
}

export async function deleteAppError(platform: AppErrorPlatform, id: string) {
    if (!isAppErrorId(id)) return false;
    let removed = false;
    for (const root of folders()) if (await fs.rm(fileOf(root, platform, id)).then(() => true, () => false)) removed = true;
    return removed;
}
