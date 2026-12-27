/* SPDX-License-Identifier: AGPL-3.0-only */
import fs from "node:fs/promises";
import path from "node:path";
import { ASSETS_FOLDER, Config } from "@spacebar/util";

export interface DiscordApplicationInfo {
    id: string;
    name: string;
    icon: string | null;
    cover_image: string | null;
    description: string;
    summary: string;
    flags: number;
    hook: boolean;
    aliases: string[];
}

export interface DiscordApplicationAsset {
    id: string;
    name: string;
    type: number;
}

type Entry<T> = { value: T | null; expires: number };

const API = "https://discord.com/api/v10";
const CACHE_FILE = path.join(ASSETS_FOLDER, "discord-applications.json");
const FOUND_TTL = 7 * 24 * 3_600_000;
const MISSING_TTL = 24 * 3_600_000;
const FAILED_TTL = 10 * 60_000;
const ASSETS_TTL = 6 * 3_600_000;
const MAX_ENTRIES = 20_000;
const CONCURRENCY = 4;
const ID = /^\d{17,20}$/;
const HASH = /^(a_)?[0-9a-f]{32}$/;

const applications = new Map<string, Entry<DiscordApplicationInfo>>();
const assets = new Map<string, Entry<DiscordApplicationAsset[]>>();
const inflight = new Map<string, Promise<unknown>>();
const queue: (() => void)[] = [];
let running = 0;
let pausedUntil = 0;
let loaded: Promise<void> | undefined;
let saveTimer: ReturnType<typeof setTimeout> | undefined;

const enabled = () => Config.get().externalRequests.discordGames;
const hash = (value: unknown) => (typeof value === "string" && HASH.test(value) ? value : null);
const text = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : "");

export const sanitizeDiscordApplication = (raw: unknown, id: string): DiscordApplicationInfo | null => {
    if (!raw || typeof raw !== "object") return null;
    const app = raw as Record<string, unknown>;
    if (app.id !== id || typeof app.name !== "string" || !app.name.trim()) return null;
    return {
        id,
        name: app.name.slice(0, 200),
        icon: hash(app.icon),
        cover_image: hash(app.cover_image),
        description: text(app.description, 2000),
        summary: text(app.summary, 2000),
        flags: Number.isSafeInteger(app.flags) ? (app.flags as number) : 0,
        hook: app.hook === true,
        aliases: Array.isArray(app.aliases) ? app.aliases.filter((x): x is string => typeof x === "string").slice(0, 20) : [],
    };
};

export const sanitizeDiscordAssets = (raw: unknown): DiscordApplicationAsset[] | null => {
    if (!Array.isArray(raw)) return null;
    return raw
        .filter((asset) => asset && typeof asset === "object" && ID.test(String(asset.id)) && typeof asset.name === "string")
        .slice(0, 300)
        .map((asset) => ({ id: String(asset.id), name: String(asset.name).slice(0, 32), type: Number(asset.type) || 1 }));
};

function load() {
    loaded ??= fs
        .readFile(CACHE_FILE, "utf8")
        .then((data) => {
            const saved = JSON.parse(data) as Record<string, Entry<DiscordApplicationInfo>>;
            const now = Date.now();
            for (const [id, entry] of Object.entries(saved)) {
                if (!ID.test(id) || entry.expires <= now || applications.has(id)) continue;
                const value = entry.value ? sanitizeDiscordApplication(entry.value, id) : null;
                applications.set(id, { value, expires: entry.expires });
            }
        })
        .catch(() => undefined);
    return loaded;
}

function scheduleSave() {
    if (saveTimer) return;
    saveTimer = setTimeout(() => {
        saveTimer = undefined;
        const now = Date.now();
        const data = Object.fromEntries([...applications].filter(([, entry]) => entry.expires > now && entry.expires - now > FAILED_TTL));
        void fs.writeFile(CACHE_FILE, JSON.stringify(data)).catch(() => undefined);
    }, 5_000);
    saveTimer.unref?.();
}

function remember<T>(map: Map<string, Entry<T>>, key: string, value: T | null, ttl: number) {
    if (map.size >= MAX_ENTRIES) map.delete(map.keys().next().value!);
    map.set(key, { value, expires: Date.now() + ttl });
}

async function slot<T>(task: () => Promise<T>): Promise<T> {
    if (running >= CONCURRENCY) await new Promise<void>((resolve) => queue.push(resolve));
    running++;
    try {
        const wait = pausedUntil - Date.now();
        if (wait > 0) await new Promise((resolve) => setTimeout(resolve, Math.min(wait, 30_000)));
        return await task();
    } finally {
        running--;
        queue.shift()?.();
    }
}

async function fetchJson(url: string): Promise<{ status: number; body: unknown }> {
    return slot(async () => {
        const res = await fetch(url, { signal: AbortSignal.timeout(8_000), redirect: "error", headers: { accept: "application/json" } });
        if (res.status === 429) {
            const retry = Number(res.headers.get("retry-after")) || 5;
            pausedUntil = Date.now() + Math.min(retry, 60) * 1000;
        }
        if (!res.ok) {
            await res.body?.cancel().catch(() => undefined);
            return { status: res.status, body: null };
        }
        return { status: res.status, body: await res.json().catch(() => null) };
    });
}

function fetchApplication(id: string) {
    const key = `app:${id}`;
    const pending = inflight.get(key) as Promise<DiscordApplicationInfo | null> | undefined;
    if (pending) return pending;
    const task = (async () => {
        try {
            const { status, body } = await fetchJson(`${API}/applications/${id}/rpc`);
            const app = status === 200 ? sanitizeDiscordApplication(body, id) : null;
            if (app) remember(applications, id, app, FOUND_TTL);
            else if (status === 404 || status === 400 || status === 200) remember(applications, id, null, MISSING_TTL);
            else remember(applications, id, null, FAILED_TTL);
            scheduleSave();
            return app;
        } catch {
            remember(applications, id, null, FAILED_TTL);
            return null;
        } finally {
            inflight.delete(key);
        }
    })();
    inflight.set(key, task);
    return task;
}

export const DiscordApplications = {
    isId: (id: string) => ID.test(id),

    async get(ids: string[], waitMs = 2_500): Promise<Map<string, DiscordApplicationInfo>> {
        await load();
        const found = new Map<string, DiscordApplicationInfo>();
        const missing: Promise<unknown>[] = [];
        const now = Date.now();
        for (const id of new Set(ids)) {
            if (!ID.test(id)) continue;
            const cached = applications.get(id);
            if (cached && cached.expires > now) {
                if (cached.value) found.set(id, cached.value);
                continue;
            }
            if (cached?.value) found.set(id, cached.value);
            if (!enabled()) continue;
            missing.push(
                fetchApplication(id).then((app) => {
                    if (app) found.set(id, app);
                }),
            );
        }
        if (missing.length) {
            let timer: ReturnType<typeof setTimeout> | undefined;
            await Promise.race([Promise.allSettled(missing), new Promise((resolve) => (timer = setTimeout(resolve, waitMs)))]);
            clearTimeout(timer);
        }
        return found;
    },

    async assets(id: string): Promise<DiscordApplicationAsset[] | null> {
        if (!ID.test(id)) return null;
        const cached = assets.get(id);
        if (cached && cached.expires > Date.now()) return cached.value;
        if (!enabled()) return cached?.value ?? null;
        const key = `assets:${id}`;
        const pending = inflight.get(key) as Promise<DiscordApplicationAsset[] | null> | undefined;
        if (pending) return pending;
        const task = (async () => {
            try {
                const { status, body } = await fetchJson(`${API}/oauth2/applications/${id}/assets`);
                const list = status === 200 ? sanitizeDiscordAssets(body) : null;
                remember(assets, id, list, list || status === 404 ? ASSETS_TTL : FAILED_TTL);
                return list;
            } catch {
                remember(assets, id, null, FAILED_TTL);
                return null;
            } finally {
                inflight.delete(key);
            }
        })();
        inflight.set(key, task);
        return task;
    },

    resetForTests() {
        applications.clear();
        assets.clear();
        inflight.clear();
        loaded = Promise.resolve();
        pausedUntil = 0;
    },
};
