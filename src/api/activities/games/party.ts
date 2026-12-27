/* SPDX-License-Identifier: AGPL-3.0-only */
import { fail, GameModule, RoomContext } from "../rooms/engine";
import { hostOf, int, oneOf, present, requireHost, requirePresent, shuffle } from "./util";

const EMOJI = [..."🐶🐱🦊🐼🐸🐵🦁🐯🐨🐷🐮🐙🦄🐝🦋🐢🐬🐳🦖🐧🍎🍕🍩🍓🍉🍔🌮🍪🧁🍒⚽🏀🎸🎲🚀🚗⛵🎈🎁🌈⭐🌙🔥💎🍄🌵🌻🎃👑🧩"].filter((c) => c.trim());

interface MemoryState {
    phase: "lobby" | "play" | "end";
    host: string | null;
    size: 16 | 24 | 36 | 48;
    deck: string[];
    matched: (string | null)[];
    open: number[];
    players: string[];
    turn: number;
    scores: Record<string, number>;
    streak: number;
    hiding: boolean;
}

const nextPresent = (ctx: RoomContext<MemoryState>) => {
    const state = ctx.state;
    for (let i = 1; i <= state.players.length; i++) {
        const index = (state.turn + i) % state.players.length;
        if (present(ctx.people, state.players[index])) return index;
    }
    return state.turn;
};

export const memoryGame: GameModule<MemoryState> = {
    actionsPerSecond: 8,
    create: () => ({ phase: "lobby", host: null, size: 24, deck: [], matched: [], open: [], players: [], turn: 0, scores: {}, streak: 0, hiding: false }),
    view(state, _userId, people) {
        return {
            phase: state.phase,
            host: hostOf(people, state.host),
            size: state.size,
            cards: state.deck.map((symbol, i) => (state.matched[i] || state.open.includes(i) || state.phase === "end" ? symbol : null)),
            matched: state.matched,
            open: state.open,
            players: state.players,
            turn: state.players[state.turn] ?? null,
            scores: state.scores,
            streak: state.streak,
        };
    },
    peopleChanged(ctx) {
        const state = ctx.state;
        state.host = hostOf(ctx.people, state.host);
        if (state.phase === "play" && !present(ctx.people, state.players[state.turn])) {
            state.open = [];
            state.turn = nextPresent(ctx);
        }
    },
    action(ctx, userId, action) {
        requirePresent(ctx.people, userId);
        const state = ctx.state;
        state.host = hostOf(ctx.people, state.host);
        switch (action.type) {
            case "size":
                requireHost(ctx.people, state.host, userId);
                if (state.phase === "play") fail("game_running");
                state.size = oneOf(action.size, [16, 24, 36, 48] as const);
                return;
            case "start": {
                requireHost(ctx.people, state.host, userId);
                const symbols = shuffle([...EMOJI]).slice(0, state.size / 2);
                state.deck = shuffle([...symbols, ...symbols]);
                state.matched = state.deck.map(() => null);
                state.open = [];
                state.players = shuffle(ctx.people.map((p) => p.id));
                state.scores = Object.fromEntries(state.players.map((id) => [id, 0]));
                state.turn = 0;
                state.streak = 0;
                state.hiding = false;
                state.phase = "play";
                return;
            }
            case "flip": {
                if (state.phase !== "play") fail("invalid_action");
                if (state.players[state.turn] !== userId) fail("not_your_turn");
                if (state.hiding || state.open.length >= 2) return "quiet";
                const card = int(action.card, 0, state.deck.length - 1);
                if (state.matched[card] || state.open.includes(card)) fail("invalid_action");
                state.open.push(card);
                if (state.open.length < 2) return;
                const [a, b] = state.open;
                if (state.deck[a] === state.deck[b]) {
                    state.matched[a] = userId;
                    state.matched[b] = userId;
                    state.scores[userId] = (state.scores[userId] ?? 0) + 1;
                    state.streak++;
                    state.open = [];
                    ctx.emit("match", { by: userId, symbol: state.deck[a] });
                    if (state.matched.every(Boolean)) state.phase = "end";
                    return;
                }
                state.hiding = true;
                ctx.timer("hide", 1300, (c) => {
                    c.state.open = [];
                    c.state.hiding = false;
                    c.state.streak = 0;
                    c.state.turn = nextPresent(c);
                });
                return;
            }
            case "lobby":
                requireHost(ctx.people, state.host, userId);
                state.phase = "lobby";
                return;
            default:
                fail("invalid_action");
        }
    },
};

const MINE_LEVELS = {
    easy: { cols: 9, rows: 9, mines: 10 },
    medium: { cols: 16, rows: 16, mines: 40 },
    hard: { cols: 30, rows: 16, mines: 99 },
} as const;

interface MinesState {
    phase: "ready" | "play" | "won" | "lost";
    host: string | null;
    level: keyof typeof MINE_LEVELS;
    cols: number;
    rows: number;
    mines: number;
    mine: boolean[];
    revealed: (string | null)[];
    flags: Record<number, string>;
    counts: number[];
    startedAt: number;
    endedAt: number;
    boom: number;
    revealedBy: Record<string, number>;
}

const neighbors = (state: MinesState, i: number) => {
    const x = i % state.cols;
    const y = Math.floor(i / state.cols);
    const result: number[] = [];
    for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            const nx = x + dx;
            const ny = y + dy;
            if (nx >= 0 && ny >= 0 && nx < state.cols && ny < state.rows) result.push(ny * state.cols + nx);
        }
    return result;
};

const resetMines = (state: MinesState) => {
    const level = MINE_LEVELS[state.level];
    Object.assign(state, level);
    state.phase = "ready";
    state.mine = Array(level.cols * level.rows).fill(false);
    state.revealed = Array(level.cols * level.rows).fill(null);
    state.flags = {};
    state.counts = [];
    state.startedAt = 0;
    state.endedAt = 0;
    state.boom = -1;
    state.revealedBy = {};
};

const plant = (state: MinesState, safe: number) => {
    const forbidden = new Set([safe, ...neighbors(state, safe)]);
    const cells = shuffle(state.mine.map((_, i) => i).filter((i) => !forbidden.has(i)));
    for (const i of cells.slice(0, state.mines)) state.mine[i] = true;
    state.counts = state.mine.map((_, i) => neighbors(state, i).filter((n) => state.mine[n]).length);
};

const flood = (state: MinesState, start: number, userId: string) => {
    const stack = [start];
    while (stack.length) {
        const i = stack.pop()!;
        if (state.revealed[i] || state.flags[i]) continue;
        state.revealed[i] = userId;
        state.revealedBy[userId] = (state.revealedBy[userId] ?? 0) + 1;
        if (state.counts[i] === 0) stack.push(...neighbors(state, i));
    }
};

const reveal = (state: MinesState, i: number, userId: string) => {
    if (state.mine[i]) {
        state.phase = "lost";
        state.boom = i;
        state.endedAt = Date.now();
        return;
    }
    flood(state, i, userId);
    if (state.revealed.filter(Boolean).length === state.cols * state.rows - state.mines) {
        state.phase = "won";
        state.endedAt = Date.now();
    }
};

export const minesweeperGame: GameModule<MinesState> = {
    actionsPerSecond: 15,
    create() {
        const state = { level: "medium", host: null } as MinesState;
        resetMines(state);
        return state;
    },
    view(state, _userId, people) {
        const over = state.phase === "won" || state.phase === "lost";
        return {
            phase: state.phase,
            host: hostOf(people, state.host),
            level: state.level,
            cols: state.cols,
            rows: state.rows,
            mines: state.mines,
            cells: state.revealed.map((by, i) => (by ? state.counts[i] : over && state.mine[i] ? "m" : null)),
            revealedBy: state.revealedBy,
            flags: state.flags,
            boom: state.boom,
            startedAt: state.startedAt,
            endedAt: state.endedAt,
        };
    },
    peopleChanged(ctx) {
        ctx.state.host = hostOf(ctx.people, ctx.state.host);
    },
    action(ctx, userId, action) {
        requirePresent(ctx.people, userId);
        const state = ctx.state;
        switch (action.type) {
            case "new":
                state.level = oneOf(action.level ?? state.level, ["easy", "medium", "hard"] as const);
                resetMines(state);
                return;
            case "reveal": {
                if (state.phase !== "ready" && state.phase !== "play") fail("invalid_action");
                const i = int(action.cell, 0, state.cols * state.rows - 1);
                if (state.flags[i] || state.revealed[i]) return "quiet";
                if (state.phase === "ready") {
                    plant(state, i);
                    state.phase = "play";
                    state.startedAt = Date.now();
                }
                reveal(state, i, userId);
                return;
            }
            case "chord": {
                if (state.phase !== "play") fail("invalid_action");
                const i = int(action.cell, 0, state.cols * state.rows - 1);
                if (!state.revealed[i]) return "quiet";
                const around = neighbors(state, i);
                if (around.filter((n) => state.flags[n]).length !== state.counts[i]) return "quiet";
                for (const n of around) if (!state.flags[n] && !state.revealed[n] && state.phase === "play") reveal(state, n, userId);
                return;
            }
            case "flag": {
                if (state.phase !== "play" && state.phase !== "ready") fail("invalid_action");
                const i = int(action.cell, 0, state.cols * state.rows - 1);
                if (state.revealed[i]) return "quiet";
                if (state.flags[i]) delete state.flags[i];
                else state.flags[i] = userId;
                return;
            }
            default:
                fail("invalid_action");
        }
    },
};
