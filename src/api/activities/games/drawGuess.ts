/* SPDX-License-Identifier: AGPL-3.0-only */
import { fail, GameModule, RoomContext } from "../rooms/engine";
import { CANVAS_HEIGHT, CANVAS_WIDTH } from "./telephone";
import { editDistance, hostOf, int, normalize, oneOf, present, randomInt, requireHost, requirePresent, sanitizeStrokes, shuffle, str, Stroke } from "./util";
import { WORDS } from "./words";
import { censor, guardChat } from "./chatGuard";

const MAX_POINTS = 40_000;
const CHOOSE_SECONDS = 15;
const REVEAL_SECONDS = 6;

interface ChatLine {
    id: number;
    by: string | null;
    text: string;
    kind: "chat" | "secret" | "correct" | "system";
    params?: Record<string, string | number>;
}

interface Settings {
    rounds: number;
    drawSeconds: number;
    lang: "en" | "hu";
    custom: string[];
    customOnly: boolean;
    hints: boolean;
}

interface DrawGuessState {
    phase: "lobby" | "choose" | "draw" | "reveal" | "end";
    host: string | null;
    settings: Settings;
    players: string[];
    scores: Record<string, number>;
    gained: Record<string, number>;
    round: number;
    turn: number;
    drawer: string | null;
    choices: string[];
    word: string;
    revealed: number[];
    deadline: number;
    startedAt: number;
    guessed: string[];
    chat: ChatLine[];
    chatId: number;
    strokes: Stroke[];
    points: number;
    used: string[];
}

const say = (state: DrawGuessState, line: Omit<ChatLine, "id">) => {
    state.chat.push({ ...line, id: ++state.chatId });
    if (state.chat.length > 80) state.chat.shift();
};

const mask = (word: string, revealed: number[]) => [...word].map((char, i) => (char === " " || char === "-" ? char : revealed.includes(i) ? char : "_")).join("");

const pool = (state: DrawGuessState) => {
    const custom = state.settings.custom;
    const words = state.settings.customOnly && custom.length >= 3 ? custom : [...WORDS[state.settings.lang], ...custom];
    const fresh = words.filter((word) => !state.used.includes(word));
    return fresh.length >= 3 ? fresh : words;
};

const nextTurn = (ctx: RoomContext<DrawGuessState>) => {
    const state = ctx.state;
    ctx.clearTimer("turn");
    ctx.clearTimer("hint");
    const active = state.players.filter((id) => present(ctx.people, id));
    if (active.length < 2) {
        state.phase = "end";
        return;
    }
    let turn = state.turn + 1;
    let round = state.round;
    while (true) {
        if (turn >= state.players.length) {
            turn = 0;
            round++;
        }
        if (round > state.settings.rounds) {
            state.phase = "end";
            say(state, { by: null, text: "game_over", kind: "system" });
            return;
        }
        if (present(ctx.people, state.players[turn])) break;
        turn++;
    }
    state.turn = turn;
    state.round = round;
    state.drawer = state.players[turn];
    state.choices = shuffle([...pool(state)]).slice(0, 3);
    state.word = "";
    state.revealed = [];
    state.guessed = [];
    state.gained = {};
    state.strokes = [];
    state.points = 0;
    state.phase = "choose";
    state.deadline = Date.now() + CHOOSE_SECONDS * 1000;
    ctx.emit("draw", { op: "clear" });
    ctx.timer("turn", CHOOSE_SECONDS * 1000, (c) => choose(c, randomInt(c.state.choices.length)));
};

const choose = (ctx: RoomContext<DrawGuessState>, index: number) => {
    const state = ctx.state;
    state.word = state.choices[index];
    state.used.push(state.word);
    state.choices = [];
    state.phase = "draw";
    state.startedAt = Date.now();
    state.deadline = Date.now() + state.settings.drawSeconds * 1000;
    say(state, { by: state.drawer, text: "is_drawing", kind: "system" });
    ctx.timer("turn", state.settings.drawSeconds * 1000, endTurn);
    scheduleHint(ctx);
};

const scheduleHint = (ctx: RoomContext<DrawGuessState>) => {
    const state = ctx.state;
    if (!state.settings.hints) return;
    const letters = [...state.word].map((char, i) => (char === " " || char === "-" ? -1 : i)).filter((i) => i >= 0);
    const maxHints = Math.min(3, Math.floor(letters.length / 2));
    if (state.revealed.length >= maxHints) return;
    const total = state.settings.drawSeconds * 1000;
    const at = state.startedAt + total * (0.4 + (0.45 * (state.revealed.length + 1)) / (maxHints + 1));
    ctx.timer("hint", Math.max(0, at - Date.now()), (c) => {
        if (c.state.phase !== "draw") return;
        const hidden = letters.filter((i) => !c.state.revealed.includes(i));
        if (hidden.length > 1) c.state.revealed.push(hidden[randomInt(hidden.length)]);
        scheduleHint(c);
    });
};

const endTurn = (ctx: RoomContext<DrawGuessState>) => {
    const state = ctx.state;
    if (state.phase !== "draw") return;
    ctx.clearTimer("hint");
    state.phase = "reveal";
    if (state.drawer && state.guessed.length) {
        const bonus = Math.round((state.guessed.length / Math.max(1, state.players.filter((id) => id !== state.drawer).length)) * 200);
        state.scores[state.drawer] = (state.scores[state.drawer] ?? 0) + bonus;
        state.gained[state.drawer] = bonus;
    }
    say(state, { by: null, text: "word_was", kind: "system", params: { word: state.word } });
    state.deadline = Date.now() + REVEAL_SECONDS * 1000;
    ctx.timer("turn", REVEAL_SECONDS * 1000, nextTurn);
};

const guessersLeft = (ctx: RoomContext<DrawGuessState>) =>
    ctx.state.players.filter((id) => id !== ctx.state.drawer && present(ctx.people, id) && !ctx.state.guessed.includes(id)).length;

export const drawGuessGame: GameModule<DrawGuessState> = {
    actionsPerSecond: 40,
    create: () => ({
        phase: "lobby",
        host: null,
        settings: { rounds: 3, drawSeconds: 80, lang: "en", custom: [], customOnly: false, hints: true },
        players: [],
        scores: {},
        gained: {},
        round: 1,
        turn: -1,
        drawer: null,
        choices: [],
        word: "",
        revealed: [],
        deadline: 0,
        startedAt: 0,
        guessed: [],
        chat: [],
        chatId: 0,
        strokes: [],
        points: 0,
        used: [],
    }),
    view(state, userId, people) {
        const knows = userId === state.drawer || state.guessed.includes(userId) || state.phase === "reveal" || state.phase === "end";
        return {
            phase: state.phase,
            host: hostOf(people, state.host),
            settings: { ...state.settings, custom: state.settings.custom.length },
            players: state.players,
            scores: state.scores,
            gained: state.gained,
            round: state.round,
            drawer: state.drawer,
            choices: userId === state.drawer ? state.choices : [],
            word: knows ? state.word : mask(state.word, state.revealed),
            wordLength: [...state.word].filter((c) => c !== " ").length,
            deadline: state.deadline,
            guessed: state.guessed,
            chat: state.chat.filter((line) => line.kind !== "secret" || knows),
            canvas: { width: CANVAS_WIDTH, height: CANVAS_HEIGHT },
        };
    },
    peopleChanged(ctx, joined) {
        const state = ctx.state;
        state.host = hostOf(ctx.people, state.host);
        if (state.phase === "lobby" || state.phase === "end") return;
        for (const id of joined) {
            if (state.players.includes(id)) continue;
            state.players.push(id);
            state.scores[id] ??= 0;
        }
        if (state.drawer && !present(ctx.people, state.drawer) && (state.phase === "draw" || state.phase === "choose")) {
            if (state.phase === "draw") endTurn(ctx);
            else nextTurn(ctx);
        } else if (state.phase === "draw" && guessersLeft(ctx) === 0) endTurn(ctx);
        if (state.players.filter((id) => present(ctx.people, id)).length < 2 && state.phase !== "reveal") {
            ctx.clearTimer("turn");
            ctx.clearTimer("hint");
            state.phase = "end";
        }
    },
    action(ctx, userId, action, client) {
        requirePresent(ctx.people, userId);
        const state = ctx.state;
        state.host = hostOf(ctx.people, state.host);
        switch (action.type) {
            case "settings": {
                requireHost(ctx.people, state.host, userId);
                if (state.phase !== "lobby" && state.phase !== "end") fail("game_running");
                const s = (action.settings ?? {}) as Record<string, unknown>;
                const custom =
                    typeof s.custom === "string"
                        ? [
                              ...new Set(
                                  s.custom
                                      .split(/[,\n]/)
                                      .map((word) => str(word, 30))
                                      .filter((word) => word.length >= 2),
                              ),
                          ].slice(0, 300)
                        : state.settings.custom;
                state.settings = {
                    rounds: int(s.rounds ?? state.settings.rounds, 1, 10),
                    drawSeconds: oneOf(s.drawSeconds ?? state.settings.drawSeconds, [40, 60, 80, 100, 120, 150, 180]),
                    lang: oneOf(s.lang ?? state.settings.lang, ["en", "hu"] as const),
                    custom,
                    customOnly: s.customOnly === undefined ? state.settings.customOnly : s.customOnly === true,
                    hints: s.hints === undefined ? state.settings.hints : s.hints === true,
                };
                return;
            }
            case "start": {
                requireHost(ctx.people, state.host, userId);
                if (state.phase !== "lobby" && state.phase !== "end") fail("game_running");
                if (ctx.people.length < 2) fail("need_players");
                state.players = shuffle(ctx.people.map((p) => p.id));
                state.scores = Object.fromEntries(state.players.map((id) => [id, 0]));
                state.round = 1;
                state.turn = -1;
                state.chat = [];
                state.used = [];
                nextTurn(ctx);
                return;
            }
            case "lobby":
                requireHost(ctx.people, state.host, userId);
                ctx.clearTimer("turn");
                ctx.clearTimer("hint");
                state.phase = "lobby";
                return;
            case "choose":
                if (state.phase !== "choose" || userId !== state.drawer) fail("not_your_turn");
                choose(ctx, int(action.index, 0, state.choices.length - 1));
                return;
            case "draw": {
                if (state.phase !== "draw" || userId !== state.drawer) return "quiet";
                const op = oneOf(action.op, ["add", "append", "undo", "clear"] as const);
                if (op === "add") {
                    const [stroke] = sanitizeStrokes([action.stroke], CANVAS_WIDTH, CANVAS_HEIGHT, 2000);
                    if (state.points + stroke.p.length / 2 > MAX_POINTS) fail("drawing_too_big");
                    state.points += stroke.p.length / 2;
                    state.strokes.push(stroke);
                    ctx.emit("draw", { op, stroke }, client);
                } else if (op === "append") {
                    const last = state.strokes.at(-1);
                    if (!last || last.f) return "quiet";
                    const [extra] = sanitizeStrokes([{ c: last.c, s: last.s, p: action.p }], CANVAS_WIDTH, CANVAS_HEIGHT, 2000);
                    if (state.points + extra.p.length / 2 > MAX_POINTS) fail("drawing_too_big");
                    state.points += extra.p.length / 2;
                    last.p.push(...extra.p);
                    ctx.emit("draw", { op, p: extra.p }, client);
                } else if (op === "undo") {
                    const removed = state.strokes.pop();
                    if (removed) state.points -= removed.p.length / 2;
                    ctx.emit("draw", { op }, client);
                } else {
                    state.strokes = [];
                    state.points = 0;
                    ctx.emit("draw", { op }, client);
                }
                return "quiet";
            }
            case "sync":
                ctx.emitTo(userId, "canvas", { strokes: state.strokes });
                return "quiet";
            case "guess": {
                const text = str(action.text, 120);
                if (!text) return "quiet";
                guardChat(ctx.id, userId, text);
                const knows = userId === state.drawer || state.guessed.includes(userId);
                if (state.phase !== "draw" || knows) {
                    say(state, { by: userId, text: censor(text), kind: knows && state.phase === "draw" ? "secret" : "chat" });
                    return;
                }
                const guess = normalize(text);
                const answer = normalize(state.word);
                if (guess === answer) {
                    const total = state.settings.drawSeconds * 1000;
                    const left = Math.max(0, state.deadline - Date.now());
                    const points = Math.round(100 + 300 * (left / total)) + Math.max(0, 50 - state.guessed.length * 10);
                    state.scores[userId] = (state.scores[userId] ?? 0) + points;
                    state.gained[userId] = points;
                    state.guessed.push(userId);
                    say(state, { by: userId, text: "", kind: "correct" });
                    if (guessersLeft(ctx) === 0) endTurn(ctx);
                    return;
                }
                if (answer.length >= 4 && editDistance(guess, answer) === 1) ctx.emitTo(userId, "close", { text });
                say(state, { by: userId, text: censor(text), kind: "chat" });
                return;
            }
            default:
                fail("invalid_action");
        }
    },
};
