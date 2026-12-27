/* SPDX-License-Identifier: AGPL-3.0-only */
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { ASSETS_FOLDER } from "@spacebar/util";

type Related = Map<string, string[]>;
type GameArt = { related: Related; art: Map<string, string[]> };

const HASH = /^(a_)?[0-9a-f]{32}$/;
const MAX_CANDIDATES = 10;

let cached: { mtime: number; data: GameArt } | undefined;
let pending: Promise<GameArt> | undefined;

const empty = (): GameArt => ({ related: new Map(), art: new Map() });

function build(games: unknown): GameArt {
    const data = empty();
    const add = (from: string, to: string) => {
        const list = data.related.get(from);
        if (!list) data.related.set(from, [to]);
        else if (!list.includes(to) && list.length < 8) list.push(to);
    };
    if (!Array.isArray(games)) return data;
    for (const game of games) {
        if (!game || typeof game !== "object" || typeof game.id !== "string") continue;
        const hashes = [game.icon_hash, game.cover_image_hash].filter((hash, at, all): hash is string => typeof hash === "string" && HASH.test(hash) && all.indexOf(hash) === at);
        if (hashes.length) data.art.set(game.id, hashes);
        if (!Array.isArray(game.linked_applications)) continue;
        for (const link of game.linked_applications) {
            if (!link || typeof link !== "object" || typeof link.id !== "string" || link.id === game.id) continue;
            add(game.id, link.id);
            add(link.id, game.id);
        }
    }
    return data;
}

async function load(file: string): Promise<GameArt> {
    const stat = await fs.stat(file).catch(() => undefined);
    if (!stat) return empty();
    if (cached?.mtime === stat.mtimeMs) return cached.data;
    pending ??= fs
        .readFile(file, "utf8")
        .then((text) => {
            const data = build(JSON.parse(text));
            cached = { mtime: stat.mtimeMs, data };
            return data;
        })
        .catch(() => cached?.data ?? empty())
        .finally(() => (pending = undefined));
    return pending;
}

const detectableFile = () => path.join(ASSETS_FOLDER, "detectable.json");

export async function relatedGameApplications(id: string, file = detectableFile()): Promise<string[]> {
    return (await load(file)).related.get(id) ?? [];
}

export async function gameArtCandidates(id: string, hash: string, file = detectableFile()): Promise<{ id: string; hash: string }[]> {
    const { related, art } = await load(file);
    const ids = [id, ...(related.get(id) ?? [])];
    const hashes = [hash, ...ids.flatMap((owner) => art.get(owner) ?? [])].filter((value, at, all) => all.indexOf(value) === at);
    const candidates: { id: string; hash: string }[] = [];
    for (const value of hashes) for (const owner of ids) if (candidates.length < MAX_CANDIDATES) candidates.push({ id: owner, hash: value });
    return candidates;
}

export function resetGameArtForTests() {
    cached = undefined;
    pending = undefined;
}

const PALETTE = [
    ["#2463d9", "#3987ff"],
    ["#7b3fe4", "#a66bff"],
    ["#d9466b", "#ff7a93"],
    ["#1f9d6b", "#41c98f"],
    ["#d97a1e", "#ffab4d"],
    ["#1b8fb3", "#45c3e6"],
];

export function fallbackGameTile(seed: string) {
    const digest = crypto.createHash("sha1").update(seed).digest();
    const [from, to] = PALETTE[digest[0] % PALETTE.length];
    const angle = digest[1] % 2 ? "0 0 1 1" : "1 0 0 1";
    const [x1, y1, x2, y2] = angle.split(" ");
    return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><defs><linearGradient id="g" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="512" height="512" rx="112" fill="url(#g)"/><g transform="translate(96 140) scale(13.33)" fill="#ffffff" fill-opacity="0.92"><path d="M6.5 3h11A5.5 5.5 0 0 1 23 8.5v.6l.9 6.2a3.3 3.3 0 0 1-5.9 2.4L15.6 15H8.4L6 17.7a3.3 3.3 0 0 1-5.9-2.4L1 9.1v-.6A5.5 5.5 0 0 1 6.5 3Zm0 3.5a1 1 0 0 0-1 1V9H4a1 1 0 0 0 0 2h1.5v1.5a1 1 0 0 0 2 0V11H9a1 1 0 0 0 0-2H7.5V7.5a1 1 0 0 0-1-1Zm10 1.5a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5Zm-2.5 2.5a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5Z"/></g></svg>`;
}
