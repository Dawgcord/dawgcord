import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import zlib from "node:zlib";
import { ASSETS_FOLDER, Config } from "@spacebar/util";
import { CustomGame } from "@spacebar/database";
import { DiscordApplications } from "./discordApplications";

export interface DetectableGame {
    id: string;
    name: string;
    aliases?: string[];
    executables?: unknown[];
    icon_hash?: string | null;
    cover_image_hash?: string | null;
    description?: string;
    summary?: string;
    flags?: number;
    themes?: string[];
    third_party_skus?: unknown[];
    overlay?: boolean;
    overlay_warn?: boolean;
    overlay_compatibility_hook?: boolean;
    overlay_methods?: number;
    hook?: boolean;
    content_classification?: unknown;
    linked_applications?: { id: string; type?: number }[];
    [key: string]: unknown;
}

// applications/detectable is the current endpoint used by Discord's web client.
// Keep the older games/detectable route as a fallback for compatible upstreams.
const SOURCES = ["https://discord.com/api/v10/applications/detectable", "https://discord.com/api/v10/games/detectable"];
const CACHE_FILE = path.join(ASSETS_FOLDER, "detectable.json");
const TTL = 6 * 3_600_000;
const SUGGESTED = [
    ["Minecraft"],
    ["Fortnite"],
    ["League of Legends"],
    ["VALORANT"],
    ["Roblox"],
    ["Counter-Strike 2"],
    ["Genshin Impact"],
    ["Overwatch 2", "Overwatch"],
    ["Apex Legends"],
    ["Grand Theft Auto V Enhanced", "Grand Theft Auto V Legacy", "Grand Theft Auto V"],
];

type GameIndex = {
    games: DetectableGame[];
    listed: DetectableGame[];
    byId: Map<string, DetectableGame>;
    byLinked: Map<string, DetectableGame>;
    expires: number;
};

export type ExecutablePlatform = "darwin" | "win32" | "linux";
export type ExecutableList = { etag: string; body: Buffer; gzip: Buffer };

const EXECUTABLE_OSES: Record<ExecutablePlatform, string[]> = { darwin: ["darwin"], win32: ["win32"], linux: ["linux", "win32"] };
const PLATFORM_IDS: Record<string, number> = { win32: 0, linux: 6, darwin: 7 };
const executableLists = new WeakMap<GameIndex, Map<ExecutablePlatform, ExecutableList>>();

export function compactExecutables(games: DetectableGame[], platform: ExecutablePlatform) {
    const oses = EXECUTABLE_OSES[platform];
    return games.map((game) => {
        const executables = (Array.isArray(game.executables) ? game.executables : []).flatMap((executable) => {
            const entry = executable as { name?: unknown; os?: unknown; arguments?: unknown; is_launcher?: unknown };
            if (typeof entry?.name !== "string" || entry.is_launcher === true || (typeof entry.os === "string" && !oses.includes(entry.os))) return [];
            return [typeof entry.arguments === "string" && entry.arguments ? { name: entry.name, arguments: entry.arguments } : { name: entry.name }];
        });
        return {
            id: game.id,
            name: game.name,
            ...(game.aliases?.length && { aliases: game.aliases }),
            ...(executables.length && { executables }),
        };
    });
}

let loaded: GameIndex | undefined;
let pending: Promise<GameIndex> | undefined;
// games the admins added, kept until one of them changes; listed before discord's
let custom: DetectableGame[] | undefined;
let pendingCustom: Promise<DetectableGame[]> | undefined;
let customRevision = 0;
let merged: { remote: GameIndex; custom: DetectableGame[]; index: GameIndex } | undefined;

export const linkedApplicationIds = (game: DetectableGame) =>
    Array.isArray(game.linked_applications)
        ? game.linked_applications.flatMap((link) => (link && typeof link === "object" && typeof link.id === "string" && link.id !== game.id ? [link.id] : []))
        : [];

export const gameNameKey = (name: unknown) =>
    typeof name === "string"
        ? name
              .normalize("NFKC")
              .toLowerCase()
              .replace(/[\u2122\u00ae\u00a9]/g, "")
              .replace(/\s+/g, " ")
              .trim()
        : "";

const hasArt = (game: DetectableGame) => !!(game.icon_hash || game.cover_image_hash);

function listable(own: DetectableGame[], remote: DetectableGame[]) {
    const taken = new Set(own.flatMap((game) => [game.name, ...(game.aliases ?? [])].map(gameNameKey)).filter(Boolean));
    const picked = new Map<string, DetectableGame>();
    for (const game of remote) {
        const key = gameNameKey(game.name);
        if (!key || taken.has(key)) continue;
        const current = picked.get(key);
        if (!current || (!hasArt(current) && hasArt(game))) picked.set(key, game);
    }
    const chosen = new Set(picked.values());
    return [...own, ...remote.filter((game) => chosen.has(game))];
}

const index = (games: DetectableGame[], expires: number, own: DetectableGame[] = []): GameIndex => {
    const byId = new Map(games.map((x) => [x.id, x]));
    const byLinked = new Map<string, DetectableGame>();
    for (const game of games) for (const id of linkedApplicationIds(game)) if (!byId.has(id) && !byLinked.has(id)) byLinked.set(id, game);
    const ownIds = new Set(own.map((game) => game.id));
    return {
        games,
        listed: listable(
            own,
            games.filter((game) => !ownIds.has(game.id)),
        ),
        byId,
        byLinked,
        expires,
    };
};

export const fallbackGameArtHash = (id: string) => crypto.createHash("md5").update(`dawgcord-game-art:${id}`).digest("hex");

export const cleanGameAliases = (aliases: string[] | undefined) => [...new Set((aliases ?? []).map((alias) => alias.trim()).filter(Boolean))];

export const serializeCustomGame = (game: CustomGame) => ({
    id: game.id,
    name: game.name,
    aliases: game.aliases ?? [],
    icon_hash: game.icon_hash ?? null,
    cover_image_hash: game.cover_image_hash ?? null,
    created_at: game.created_at,
});

export const customGameToDetectable = (game: CustomGame): DetectableGame => ({
    id: game.id,
    name: game.name,
    aliases: game.aliases ?? [],
    executables: [],
    icon_hash: game.icon_hash ?? null,
    cover_image_hash: game.cover_image_hash ?? null,
    themes: [],
    third_party_skus: [],
    overlay: false,
    hook: false,
});

async function fetchList() {
    if (!Config.get().externalRequests.discordGames) return undefined;

    for (const source of SOURCES) {
        try {
            const res = await fetch(source, { signal: AbortSignal.timeout(20000), redirect: "error", headers: { accept: "application/json" } });
            if (!res.ok) {
                await res.body?.cancel().catch(() => undefined);
                continue;
            }

            const text = await res.text();
            const parsed = JSON.parse(text) as unknown;
            if (
                !Array.isArray(parsed) ||
                parsed.length === 0 ||
                !parsed.every((game) => !!game && typeof game === "object" && typeof game.id === "string" && typeof game.name === "string")
            ) {
                continue;
            }

            const games = parsed as DetectableGame[];
            // Cache only a validated catalogue, so a failed/empty upstream response cannot
            // overwrite the last known-good game list.
            await fs.writeFile(CACHE_FILE, JSON.stringify(games)).catch(() => undefined);
            return games;
        } catch {
            // Try the legacy endpoint before falling back to the cached catalogue.
        }
    }

    return undefined;
}

export const DetectableGames = {
    async load(): Promise<GameIndex> {
        const remote = await this.loadRemote();
        if (!custom) {
            const revision = customRevision;
            const task = (pendingCustom ??= CustomGame.find({ order: { name: "ASC" } }).then((games) => games.map(customGameToDetectable)));
            let games: DetectableGame[];
            try {
                games = await task;
            } finally {
                if (pendingCustom === task) pendingCustom = undefined;
            }
            if (revision !== customRevision) return this.load();
            custom ??= games;
        }
        if (merged?.remote !== remote || merged.custom !== custom) merged = { remote, custom, index: index([...custom, ...remote.games], remote.expires, custom) };
        return merged.index;
    },

    /** Call after adding, changing or removing a custom game. */
    invalidateCustom() {
        custom = undefined;
        pendingCustom = undefined;
        customRevision++;
    },

    async loadRemote() {
        if (loaded && loaded.expires > Date.now()) return loaded;
        pending ??= (async () => {
            const stat = await fs.stat(CACHE_FILE).catch(() => undefined);
            const fresh = stat && Date.now() - stat.mtimeMs < TTL;
            const local = stat
                ? await fs
                      .readFile(CACHE_FILE, "utf8")
                      .then((text) => JSON.parse(text) as DetectableGame[])
                      .catch(() => [])
                : [];
            const games =
                Array.isArray(local) && local.length && local.every((game) => game && typeof game.id === "string" && typeof game.name === "string")
                    ? local
                    : ((await fetchList().catch(() => undefined)) ?? []);
            if (!fresh && games === local && Config.get().externalRequests.discordGames) {
                void fetchList()
                    .then((updated) => {
                        if (updated) loaded = index(updated, Date.now() + TTL);
                    })
                    .catch(() => undefined);
            }
            loaded = index(games, Date.now() + (games.length ? TTL : 60_000));
            return loaded;
        })().finally(() => (pending = undefined));
        return pending;
    },

    async executables(platform: ExecutablePlatform): Promise<ExecutableList> {
        const loaded = await this.load();
        let lists = executableLists.get(loaded);
        if (!lists) executableLists.set(loaded, (lists = new Map()));
        let list = lists.get(platform);
        if (!list) {
            const body = Buffer.from(JSON.stringify(compactExecutables(loaded.games, platform)));
            list = { etag: `"${crypto.createHash("sha1").update(body).digest("base64url")}"`, body, gzip: zlib.gzipSync(body) };
            lists.set(platform, list);
        }
        return list;
    },

    async search(query: string, limit = 10) {
        const q = query.trim().toLowerCase();
        if (!q) return [];
        const { listed } = await this.load();
        const scored: { game: DetectableGame; score: number }[] = [];
        for (const game of listed) {
            const names = [game.name, ...(game.aliases ?? [])].map((x) => x.toLowerCase());
            const score = names.some((x) => x === q) ? 0 : names.some((x) => x.startsWith(q)) ? 1 : names.some((x) => x.includes(q)) ? 2 : -1;
            if (score >= 0) scored.push({ game, score });
        }
        return scored
            .sort((a, b) => a.score - b.score || a.game.name.length - b.game.name.length)
            .slice(0, limit)
            .map((x) => x.game);
    },

    async resolve(ids: string[]) {
        const { byId, byLinked } = await this.load();
        return ids.flatMap((id) => {
            const game = byId.get(id) ?? byLinked.get(id);
            return game ? [game.id === id ? game : { ...game, id }] : [];
        });
    },

    async suggested() {
        const { listed } = await this.load();
        const byName = new Map<string, DetectableGame>();
        for (const names of [(game: DetectableGame) => [game.name], (game: DetectableGame) => game.aliases ?? []])
            for (const game of listed) for (const name of names(game)) if (!byName.has(gameNameKey(name))) byName.set(gameNameKey(name), game);
        const ids = SUGGESTED.flatMap((names) => names.map((name) => byName.get(gameNameKey(name))?.id).find((id): id is string => !!id) ?? []);
        return [...new Set(ids)];
    },

    async withDiscordMedia(games: DetectableGame[], waitMs = 2_500, includeDetails = true) {
        const own = new Set((custom ?? []).map((game) => game.id));
        const needsArt = (game: DetectableGame) => !game.icon_hash || !game.cover_image_hash;
        const lacking = games.filter((game) => !own.has(game.id) && (needsArt(game) || (includeDetails && !game.description)));
        if (!lacking.length) return games;

        const lookups = lacking.flatMap((game) => [game.id, ...(needsArt(game) ? linkedApplicationIds(game).slice(0, 3) : [])]);
        const known = await DiscordApplications.get([...new Set(lookups)], waitMs);
        return games.map((game) => {
            if (own.has(game.id)) return game;
            const app = known.get(game.id);
            const linked = linkedApplicationIds(game).flatMap((id) => known.get(id) ?? []);
            const art = [app, ...linked].filter((x): x is NonNullable<typeof x> => !!x);
            if (!art.length) return game;
            return {
                ...game,
                name: game.name || (app?.name ?? ""),
                aliases: [...new Set([...(game.aliases ?? []), ...(app?.aliases ?? [])])],
                icon_hash: game.icon_hash || art.find((x) => x.icon)?.icon || null,
                cover_image_hash: game.cover_image_hash || art.find((x) => x.cover_image)?.cover_image || null,
                description: game.description || app?.description,
                summary: game.summary || app?.summary,
                flags: game.flags ?? app?.flags,
                hook: game.hook ?? app?.hook,
            };
        });
    },

    async prewarmArt(ids: string[]) {
        const games = await this.resolve(ids);
        const lookups = games.flatMap((game) => (game.icon_hash && game.cover_image_hash ? [] : [game.id, ...linkedApplicationIds(game).slice(0, 3)]));
        if (lookups.length) await DiscordApplications.get([...new Set(lookups)], 60_000);
    },

    async prewarmSuggestedArt() {
        await this.prewarmArt(await this.suggested());
    },

    similar(id: string, games: DetectableGame[], limit = 6) {
        const game = games.find((x) => x.id === id);
        const themes = new Set(game?.themes ?? []);
        if (themes.size < 2) return [];
        const scored: { id: string; score: number }[] = [];
        for (const other of games) {
            if (other.id === id || !other.icon_hash || !other.themes?.length) continue;
            const shared = other.themes.filter((theme) => themes.has(theme)).length;
            if (shared >= 2) scored.push({ id: other.id, score: shared / (themes.size + other.themes.length - shared) });
        }
        return scored
            .sort((a, b) => b.score - a.score)
            .slice(0, limit)
            .map((x) => x.id);
    },

    toGame(game: DetectableGame) {
        const icon = game.icon_hash || game.cover_image_hash || fallbackGameArtHash(game.id);
        const cover = game.cover_image_hash || game.icon_hash || icon;
        const platforms = [...new Set((game.executables ?? []).map((executable) => PLATFORM_IDS[(executable as { os?: string })?.os ?? ""]).filter((x) => x !== undefined))];
        return {
            id: game.id,
            name: game.name,
            icon_hash: icon,
            cover_image_hash: cover,
            linked_applications: linkedApplicationIds(game).map((id) => ({ id, type: 1 })),
            description: game.description ?? "",
            summary: game.summary ?? game.description ?? "",
            flags: game.flags ?? 0,
            aliases: game.aliases ?? [],
            executables: game.executables ?? [],
            overlay: game.overlay ?? false,
            overlay_warn: game.overlay_warn ?? false,
            overlay_compatibility_hook: game.overlay_compatibility_hook ?? false,
            overlay_methods: game.overlay_methods ?? 0,
            hook: game.hook ?? true,
            third_party_skus: [],
            themes: game.themes ?? [],
            genres: [],
            platforms,
            platform_availability: [],
            websites: [],
            companies: [],
            media: {
                icon: { type: "hash", value: icon },
                cover: { type: "hash", value: cover },
            },
            game_flags: game.flags ?? 0,
            content_classification: game.content_classification,
        };
    },
};
