/* SPDX-License-Identifier: AGPL-3.0-only */
import { fail, GameModule, RoomContext } from "../rooms/engine";
import { hostOf, int, oneOf, randomInt, requireHost, requirePresent } from "./util";

const SIZES = [12, 24, 48, 96, 150, 216, 300] as const;
const PRESETS = ["sunset", "mosaic", "galaxy", "ocean", "bloom", "city"] as const;
const SNAP = 18;
const HOLD_TTL = 15_000;

interface Group {
    id: number;
    x: number;
    y: number;
    locked: boolean;
    holder: string | null;
    heldAt: number;
    z: number;
}

interface JigsawState {
    phase: "setup" | "play" | "done";
    host: string | null;
    image: { kind: "preset"; id: string } | { kind: "blob"; id: string; width: number; height: number };
    target: number;
    cols: number;
    rows: number;
    width: number;
    height: number;
    seed: number;
    piece: number[];
    groups: Record<number, Group>;
    z: number;
    startedAt: number;
    finishedAt: number;
    placedBy: Record<string, number>;
}

const gridFor = (target: number, aspect: number) => {
    let best = { cols: 4, rows: 3, score: Infinity };
    for (let rows = 2; rows <= 30; rows++) {
        const cols = Math.max(2, Math.round(rows * aspect));
        const score = Math.abs(cols * rows - target) + Math.abs(cols / rows - aspect) * 10;
        if (score < best.score) best = { cols, rows, score };
    }
    return best;
};

const groupPieces = (state: JigsawState, id: number) => state.piece.flatMap((g, i) => (g === id ? [i] : []));

const scatter = (state: JigsawState) => {
    const pw = state.width / state.cols;
    const ph = state.height / state.rows;
    state.groups = {};
    state.piece = [];
    const margin = Math.max(pw, ph) * 1.6;
    for (let i = 0; i < state.cols * state.rows; i++) {
        const col = i % state.cols;
        const row = Math.floor(i / state.cols);
        state.piece.push(i);
        const side = randomInt(4);
        let px: number;
        let py: number;
        if (side === 0) {
            px = -margin - randomInt(Math.round(margin * 1.5)) - pw;
            py = randomInt(Math.round(state.height + margin)) - margin / 2;
        } else if (side === 1) {
            px = state.width + margin / 2 + randomInt(Math.round(margin * 1.5));
            py = randomInt(Math.round(state.height + margin)) - margin / 2;
        } else if (side === 2) {
            px = randomInt(Math.round(state.width + margin * 2)) - margin;
            py = -margin - ph - randomInt(Math.round(margin));
        } else {
            px = randomInt(Math.round(state.width + margin * 2)) - margin;
            py = state.height + margin / 2 + randomInt(Math.round(margin));
        }
        state.groups[i] = { id: i, x: Math.round(px - col * pw), y: Math.round(py - row * ph), locked: false, holder: null, heldAt: 0, z: i };
    }
    state.z = state.cols * state.rows;
};

const tryMerge = (state: JigsawState, id: number, userId: string) => {
    const group = state.groups[id];
    const pieces = new Set(groupPieces(state, id));
    const neighbors = new Set<number>();
    for (const i of pieces) {
        const col = i % state.cols;
        const row = Math.floor(i / state.cols);
        const around = [col > 0 ? i - 1 : -1, col < state.cols - 1 ? i + 1 : -1, row > 0 ? i - state.cols : -1, row < state.rows - 1 ? i + state.cols : -1];
        for (const n of around) if (n >= 0 && !pieces.has(n)) neighbors.add(state.piece[n]);
    }
    let merged = 0;
    for (const otherId of neighbors) {
        const other = state.groups[otherId];
        if (!other || other.holder) continue;
        if (Math.hypot(other.x - group.x, other.y - group.y) > SNAP) continue;
        group.x = other.x;
        group.y = other.y;
        group.locked = other.locked;
        for (let i = 0; i < state.piece.length; i++) if (state.piece[i] === otherId) state.piece[i] = id;
        delete state.groups[otherId];
        merged++;
    }
    if (!group.locked && Math.hypot(group.x, group.y) <= SNAP) {
        group.x = 0;
        group.y = 0;
        group.locked = true;
        merged++;
    }
    if (merged) state.placedBy[userId] = (state.placedBy[userId] ?? 0) + merged;
    return merged;
};

const coord = (value: unknown) => {
    if (typeof value !== "number" || !Number.isFinite(value)) fail("invalid_action");
    return Math.round(Math.max(-20_000, Math.min(20_000, value as number)));
};

export const jigsawGame: GameModule<JigsawState> = {
    actionsPerSecond: 40,
    uploads: { maxBytes: 4 * 1024 * 1024, maxTotalBytes: 24 * 1024 * 1024, types: /^image\/(png|jpeg|webp|gif)$/ },
    create: () => ({
        phase: "setup",
        host: null,
        image: { kind: "preset", id: "sunset" },
        target: 48,
        cols: 8,
        rows: 6,
        width: 1200,
        height: 800,
        seed: 1,
        piece: [],
        groups: {},
        z: 0,
        startedAt: 0,
        finishedAt: 0,
        placedBy: {},
    }),
    view: (state, _userId, people) => ({ ...state, host: hostOf(people, state.host) }),
    peopleChanged(ctx, _joined, left) {
        ctx.state.host = hostOf(ctx.people, ctx.state.host);
        for (const group of Object.values(ctx.state.groups)) if (group.holder && left.includes(group.holder)) group.holder = null;
    },
    action(ctx: RoomContext<JigsawState>, userId, action, client) {
        requirePresent(ctx.people, userId);
        const state = ctx.state;
        state.host = hostOf(ctx.people, state.host);
        switch (action.type) {
            case "setup": {
                requireHost(ctx.people, state.host, userId);
                state.target = oneOf(action.pieces ?? state.target, SIZES);
                if (action.image && typeof action.image === "object") {
                    const image = action.image as Record<string, unknown>;
                    if (image.kind === "preset") state.image = { kind: "preset", id: oneOf(image.id, PRESETS) };
                    else if (image.kind === "blob" && typeof image.id === "string" && ctx.hasBlob(image.id))
                        state.image = { kind: "blob", id: image.id, width: int(image.width, 16, 10_000), height: int(image.height, 16, 10_000) };
                    else fail("invalid_action");
                }
                return;
            }
            case "start": {
                requireHost(ctx.people, state.host, userId);
                const aspect = state.image.kind === "blob" ? Math.min(3, Math.max(1 / 3, state.image.width / state.image.height)) : 1.5;
                const { cols, rows } = gridFor(state.target, aspect);
                state.cols = cols;
                state.rows = rows;
                state.width = aspect >= 1 ? 1200 : Math.round(1200 * aspect);
                state.height = aspect >= 1 ? Math.round(1200 / aspect) : 1200;
                state.seed = 1 + randomInt(2 ** 30);
                state.placedBy = {};
                scatter(state);
                state.phase = "play";
                state.startedAt = Date.now();
                state.finishedAt = 0;
                return;
            }
            case "setup_again":
                requireHost(ctx.people, state.host, userId);
                state.phase = "setup";
                state.groups = {};
                state.piece = [];
                return;
            case "grab": {
                if (state.phase !== "play") return "quiet";
                const group = state.groups[Number(action.group)];
                if (!group || group.locked) return "quiet";
                if (group.holder && group.holder !== userId && Date.now() - group.heldAt < HOLD_TTL) fail("held");
                for (const other of Object.values(state.groups)) if (other.holder === userId) other.holder = null;
                group.holder = userId;
                group.heldAt = Date.now();
                group.z = ++state.z;
                return;
            }
            case "move": {
                const group = state.groups[Number(action.group)];
                if (!group || group.holder !== userId) return "quiet";
                group.x = coord(action.x);
                group.y = coord(action.y);
                group.heldAt = Date.now();
                ctx.emit("move", { group: group.id, x: group.x, y: group.y, by: userId }, client);
                return "quiet";
            }
            case "drop": {
                const group = state.groups[Number(action.group)];
                if (!group || group.holder !== userId) return "quiet";
                group.x = coord(action.x);
                group.y = coord(action.y);
                group.holder = null;
                if (tryMerge(state, group.id, userId)) ctx.emit("snap", { by: userId });
                const groups = Object.values(state.groups);
                if (groups.length === 1 && groups[0].locked) {
                    state.phase = "done";
                    state.finishedAt = Date.now();
                }
                return;
            }
            default:
                fail("invalid_action");
        }
    },
};
