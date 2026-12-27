/* SPDX-License-Identifier: AGPL-3.0-only */
import { fail, GameModule, RoomContext } from "../rooms/engine";
import { hostOf, int, oneOf, present, randomInt, requireHost, requirePresent, sanitizeStrokes, str, Stroke } from "./util";

export const CANVAS_WIDTH = 800;
export const CANVAS_HEIGHT = 450;
const MAX_POINTS = 16_000;
const GRACE = 2_500;
const MAX_TURNS = 20;

interface Entry {
    kind: "text" | "drawing";
    by: string;
    text?: string;
    drawing?: Stroke[];
}

const TIMES = ["slow", "normal", "fast", "faster", "dynamic", "infinite"] as const;
const FLOWS = ["write_draw", "draw_write", "drawings", "sentences", "sandwich", "write_drawings", "single"] as const;
const KEEPS = ["off", "continue", "top", "missing"] as const;
const STARTS = ["free", "lines", "background"] as const;

export interface Settings {
    preset: string;
    time: (typeof TIMES)[number];
    flow: (typeof FLOWS)[number];
    turns: number;
    keep: (typeof KEEPS)[number];
    start: (typeof STARTS)[number];
    scoreboard: boolean;
    secrecy: boolean;
    animation: boolean;
    solo: boolean;
    peek: number;
}

const BASE: Settings = {
    preset: "normal",
    time: "normal",
    flow: "write_draw",
    turns: 0,
    keep: "off",
    start: "free",
    scoreboard: false,
    secrecy: false,
    animation: false,
    solo: false,
    peek: 0,
};

export const PRESETS: Record<string, Partial<Settings>> = {
    normal: {},
    knockoff: { flow: "drawings", time: "faster", peek: 6 },
    animation: { flow: "drawings", animation: true },
    icebreaker: { flow: "write_draw", turns: 2 },
    corpse: { flow: "drawings", keep: "top" },
    complement: { flow: "draw_write", start: "lines" },
    masterpiece: { flow: "single", time: "infinite", turns: 1 },
    story: { flow: "sentences" },
    missing: { flow: "drawings", keep: "missing", start: "lines" },
    secret: { secrecy: true },
    coop: { flow: "write_drawings", keep: "continue" },
    score: { scoreboard: true },
    sandwich: { flow: "sandwich" },
    background: { flow: "drawings", start: "background", animation: true },
    solo: { flow: "drawings", animation: true, solo: true, turns: 5 },
};

interface TelephoneState {
    phase: "lobby" | "play" | "album";
    host: string | null;
    settings: Settings;
    players: string[];
    chains: Entry[][];
    bases: Stroke[][];
    step: number;
    steps: number;
    deadline: number;
    startedAt: number;
    submitted: string[];
    reveal: { chain: number; entry: number };
    votes: Record<string, string[]>;
    round: number;
}

export const taskAt = (settings: Settings, step: number, steps: number): "write" | "draw" => {
    switch (settings.flow) {
        case "write_draw":
            return step % 2 ? "draw" : "write";
        case "draw_write":
            return step % 2 ? "write" : "draw";
        case "drawings":
        case "single":
            return "draw";
        case "sentences":
            return "write";
        case "sandwich":
            return step === 0 || step === steps - 1 ? "write" : "draw";
        case "write_drawings":
            return step === 0 ? "write" : "draw";
    }
};

const chainFor = (state: TelephoneState, userId: string, step = state.step) => {
    const index = state.players.indexOf(userId);
    if (index === -1) return -1;
    if (state.settings.solo) return index;
    const n = state.players.length;
    return (((index - step) % n) + n) % n;
};

const stepsFor = (settings: Settings, count: number) => {
    if (settings.flow === "single") return 1;
    if (settings.turns > 0) return Math.max(settings.flow === "sandwich" ? 3 : 1, settings.turns);
    if (settings.solo) return 5;
    return Math.min(MAX_TURNS, Math.max(3, count));
};

const secondsFor = (state: TelephoneState) => {
    const draw = taskAt(state.settings, state.step, state.steps) === "draw";
    switch (state.settings.time) {
        case "slow":
            return draw ? 150 : 60;
        case "fast":
            return draw ? 50 : 20;
        case "faster":
            return draw ? Math.max(12, Math.round(70 * 0.8 ** state.step)) : Math.max(10, Math.round(35 * 0.85 ** state.step));
        case "dynamic":
            return draw ? 30 : 15;
        case "infinite":
            return 0;
        default:
            return draw ? 90 : 40;
    }
};

const squiggles = () => {
    const strokes: Stroke[] = [];
    const count = 2 + randomInt(3);
    for (let s = 0; s < count; s++) {
        const points: number[] = [];
        let x = 120 + randomInt(CANVAS_WIDTH - 240);
        let y = 80 + randomInt(CANVAS_HEIGHT - 160);
        let angle = Math.random() * Math.PI * 2;
        const length = 18 + randomInt(26);
        for (let i = 0; i < length; i++) {
            points.push(Math.round(x * 10) / 10, Math.round(y * 10) / 10);
            angle += (Math.random() - 0.5) * 0.9;
            x = Math.min(CANVAS_WIDTH - 20, Math.max(20, x + Math.cos(angle) * 9));
            y = Math.min(CANVAS_HEIGHT - 20, Math.max(20, y + Math.sin(angle) * 9));
        }
        strokes.push({ c: "#000000", s: 5, p: points });
    }
    return strokes;
};

const withoutQuadrant = (strokes: Stroke[], quadrant: number) =>
    strokes.filter((stroke) => {
        const right = stroke.p[0] >= CANVAS_WIDTH / 2;
        const bottom = stroke.p[1] >= CANVAS_HEIGHT / 2;
        return (right ? 1 : 0) + (bottom ? 2 : 0) !== quadrant;
    });

const beginStep = (ctx: RoomContext<TelephoneState>) => {
    const state = ctx.state;
    state.submitted = [];
    state.startedAt = Date.now();
    ctx.clearTimer("deadline");
    const seconds = secondsFor(state);
    if (!seconds || state.settings.time === "dynamic") {
        state.deadline = 0;
        return;
    }
    state.deadline = Date.now() + seconds * 1000;
    ctx.timer("deadline", seconds * 1000 + GRACE, finishStep);
};

const blank = (state: TelephoneState, userId: string): Entry =>
    taskAt(state.settings, state.step, state.steps) === "draw" ? { kind: "drawing", by: userId, drawing: [] } : { kind: "text", by: userId, text: "" };

const albumPayload = (state: TelephoneState) => ({ round: state.round, chains: state.chains, bases: state.bases });

const finishStep = (ctx: RoomContext<TelephoneState>) => {
    const state = ctx.state;
    if (state.phase !== "play") return;
    for (const userId of state.players) {
        const chain = state.chains[chainFor(state, userId)];
        if (chain.length <= state.step) chain.push(blank(state, userId));
    }
    ctx.clearTimer("deadline");
    ctx.clearTimer("advance");
    if (state.step + 1 >= state.steps) {
        state.phase = "album";
        state.reveal = { chain: 0, entry: state.settings.animation ? Math.max(0, state.chains[0].length - 1) : 0 };
        state.votes = {};
        ctx.emit("album", albumPayload(state));
        return;
    }
    state.step++;
    beginStep(ctx);
};

const checkAllDone = (ctx: RoomContext<TelephoneState>) => {
    const state = ctx.state;
    const active = state.players.filter((id) => present(ctx.people, id));
    const waiting = active.filter((id) => !state.submitted.includes(id));
    if (!waiting.length) {
        ctx.timer("advance", 700, finishStep);
        return;
    }
    ctx.clearTimer("advance");
    if (state.settings.time === "dynamic" && !state.deadline && state.submitted.length * 2 >= active.length) {
        const seconds = secondsFor(state);
        state.deadline = Date.now() + seconds * 1000;
        ctx.timer("deadline", seconds * 1000 + GRACE, finishStep);
    }
};

const promptFor = (state: TelephoneState, userId: string) => {
    const chainIndex = chainFor(state, userId);
    const chain = state.chains[chainIndex];
    const task = taskAt(state.settings, state.step, state.steps);
    const previous = state.step > 0 ? (chain[state.step - 1] ?? null) : null;
    const prompt: Record<string, unknown> = { task, previous, base: null, onion: null, background: null, top: null };
    const previousDrawing = previous?.kind === "drawing" ? (previous.drawing ?? []) : null;
    if (task !== "draw") return prompt;
    const settings = state.settings;
    if (state.step === 0) {
        if (settings.start === "lines") prompt.base = state.bases[chainIndex] ?? [];
        return prompt;
    }
    if (settings.animation) {
        const hasBackground = settings.start === "background" && chain[0]?.kind === "drawing";
        if (hasBackground) prompt.background = chain[0].drawing ?? [];
        if (previousDrawing && !(hasBackground && state.step === 1)) prompt.onion = previousDrawing;
        return prompt;
    }
    if (!previousDrawing) return prompt;
    if (settings.keep === "continue") prompt.base = previousDrawing;
    else if (settings.keep === "missing") prompt.base = withoutQuadrant(previousDrawing, (chainIndex + state.step) % 4);
    else if (settings.keep === "top") prompt.top = previousDrawing;
    return prompt;
};

const scores = (state: TelephoneState) => {
    const result: Record<string, number> = {};
    for (const [key, voters] of Object.entries(state.votes)) {
        const [c, e] = key.split(":").map(Number);
        const author = state.chains[c]?.[e]?.by;
        if (author) result[author] = (result[author] ?? 0) + voters.length;
    }
    return result;
};

const readSettings = (current: Settings, raw: Record<string, unknown>): Settings => {
    if (typeof raw.preset === "string" && raw.preset !== "custom") {
        if (!PRESETS[raw.preset]) fail("invalid_action");
        return { ...BASE, ...PRESETS[raw.preset], preset: raw.preset };
    }
    const pick = <K extends keyof Settings>(key: K) => (raw[key] === undefined ? current[key] : raw[key]);
    return {
        preset: "custom",
        time: oneOf(pick("time"), TIMES),
        flow: oneOf(pick("flow"), FLOWS),
        turns: int(pick("turns"), 0, MAX_TURNS),
        keep: oneOf(pick("keep"), KEEPS),
        start: oneOf(pick("start"), STARTS),
        scoreboard: pick("scoreboard") === true,
        secrecy: pick("secrecy") === true,
        animation: pick("animation") === true,
        solo: pick("solo") === true,
        peek: oneOf(pick("peek"), [0, 3, 6, 10]),
    };
};

export const telephoneGame: GameModule<TelephoneState> = {
    actionsPerSecond: 8,
    create: () => ({
        phase: "lobby",
        host: null,
        settings: { ...BASE },
        players: [],
        chains: [],
        bases: [],
        step: 0,
        steps: 0,
        deadline: 0,
        startedAt: 0,
        submitted: [],
        reveal: { chain: 0, entry: 0 },
        votes: {},
        round: 0,
    }),
    view(state, userId, people) {
        const base = {
            phase: state.phase,
            host: hostOf(people, state.host),
            settings: state.settings,
            presets: Object.keys(PRESETS),
            players: state.players,
            step: state.step,
            steps: state.steps,
            deadline: state.deadline,
            startedAt: state.startedAt,
            submitted: state.submitted,
            reveal: state.reveal,
            round: state.round,
            votes: state.votes,
            scores: state.settings.scoreboard ? scores(state) : null,
            chainOwners: state.chains.map((chain, i) => chain[0]?.by ?? state.players[i]),
            chainLengths: state.chains.map((chain) => chain.length),
            canvas: { width: CANVAS_WIDTH, height: CANVAS_HEIGHT },
        };
        if (state.phase !== "play") return base;
        const chainIndex = chainFor(state, userId);
        if (chainIndex === -1) return { ...base, task: "spectate" };
        return { ...base, ...promptFor(state, userId), mine: state.chains[chainIndex][state.step] ?? null };
    },
    peopleChanged(ctx) {
        const state = ctx.state;
        state.host = hostOf(ctx.people, state.host);
        if (state.phase !== "play") return;
        if (!state.players.some((id) => present(ctx.people, id))) {
            state.phase = "lobby";
            ctx.clearTimer("deadline");
            ctx.clearTimer("advance");
            return;
        }
        checkAllDone(ctx);
    },
    action(ctx, userId, action) {
        requirePresent(ctx.people, userId);
        const state = ctx.state;
        state.host = hostOf(ctx.people, state.host);
        switch (action.type) {
            case "settings": {
                requireHost(ctx.people, state.host, userId);
                if (state.phase === "play") fail("game_running");
                state.settings = readSettings(state.settings, (action.settings ?? {}) as Record<string, unknown>);
                return;
            }
            case "start": {
                requireHost(ctx.people, state.host, userId);
                if (state.phase === "play") fail("game_running");
                const players = ctx.people.map((p) => p.id);
                if (players.length < (state.settings.solo ? 1 : 2)) fail("need_players");
                state.players = players;
                state.chains = players.map(() => []);
                state.bases = players.map(() => (state.settings.start === "lines" ? squiggles() : []));
                state.steps = stepsFor(state.settings, players.length);
                state.step = 0;
                state.votes = {};
                state.round++;
                state.phase = "play";
                beginStep(ctx);
                return;
            }
            case "submit": {
                if (state.phase !== "play") fail("invalid_action");
                const chainIndex = chainFor(state, userId);
                if (chainIndex === -1) fail("not_playing");
                if (state.deadline && Date.now() > state.deadline + GRACE) fail("too_late");
                const task = taskAt(state.settings, state.step, state.steps);
                const entry: Entry =
                    task === "draw"
                        ? { kind: "drawing", by: userId, drawing: sanitizeStrokes(action.drawing, CANVAS_WIDTH, CANVAS_HEIGHT, MAX_POINTS) }
                        : { kind: "text", by: userId, text: str(action.text, 200) };
                const chain = state.chains[chainIndex];
                chain.length = state.step;
                chain.push(entry);
                state.submitted = state.submitted.filter((id) => id !== userId);
                if (action.done !== false) state.submitted.push(userId);
                checkAllDone(ctx);
                return;
            }
            case "fetch_album":
                if (state.phase === "album") ctx.emitTo(userId, "album", albumPayload(state));
                return "quiet";
            case "reveal": {
                requireHost(ctx.people, state.host, userId);
                if (state.phase !== "album") fail("invalid_action");
                const direction = oneOf(action.direction, ["next", "prev", "chain", "all"] as const);
                const { chain, entry } = state.reveal;
                const length = state.chains[chain]?.length ?? 0;
                const lastOf = (index: number) => Math.max(0, (state.chains[index]?.length ?? 1) - 1);
                if (state.settings.animation && direction !== "all") {
                    const target =
                        direction === "next"
                            ? Math.min(state.chains.length - 1, chain + 1)
                            : direction === "prev"
                              ? Math.max(0, chain - 1)
                              : int(action.chain, 0, state.chains.length - 1);
                    state.reveal = { chain: target, entry: lastOf(target) };
                    return;
                }
                if (direction === "next")
                    state.reveal = entry + 1 < length ? { chain, entry: entry + 1 } : chain + 1 < state.chains.length ? { chain: chain + 1, entry: 0 } : state.reveal;
                else if (direction === "prev")
                    state.reveal = entry > 0 ? { chain, entry: entry - 1 } : chain > 0 ? { chain: chain - 1, entry: (state.chains[chain - 1]?.length ?? 1) - 1 } : state.reveal;
                else if (direction === "chain") state.reveal = { chain: int(action.chain, 0, state.chains.length - 1), entry: 0 };
                else state.reveal = { chain: state.chains.length - 1, entry: (state.chains.at(-1)?.length ?? 1) - 1 };
                return;
            }
            case "vote": {
                if (state.phase !== "album" || !state.settings.scoreboard) fail("invalid_action");
                const chain = int(action.chain, 0, state.chains.length - 1);
                const entry = int(action.entry, 1, Math.max(1, (state.chains[chain]?.length ?? 1) - 1));
                const revealed = chain < state.reveal.chain || (chain === state.reveal.chain && entry <= state.reveal.entry);
                if (!revealed || state.chains[chain][entry]?.by === userId) fail("cant_vote");
                const key = `${chain}:${entry}`;
                const voters = state.votes[key] ?? [];
                state.votes[key] = voters.includes(userId) ? voters.filter((id) => id !== userId) : [...voters, userId];
                return;
            }
            case "lobby":
                requireHost(ctx.people, state.host, userId);
                state.phase = "lobby";
                ctx.clearTimer("deadline");
                ctx.clearTimer("advance");
                return;
            default:
                fail("invalid_action");
        }
    },
};
