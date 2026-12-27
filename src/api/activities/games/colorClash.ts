/* SPDX-License-Identifier: AGPL-3.0-only */
import { fail, GameModule, RoomContext } from "../rooms/engine";
import { hostOf, oneOf, present, requireHost, requirePresent, shuffle } from "./util";

type Color = "r" | "y" | "g" | "b";
type Value = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "skip" | "reverse" | "draw2" | "wild" | "wild4";
interface Card {
    id: number;
    color: Color | "w";
    value: Value;
}

interface Settings {
    stacking: boolean;
    handSize: number;
    turnSeconds: number;
    drawUntilPlayable: boolean;
}

interface ClashState {
    phase: "lobby" | "play" | "end";
    host: string | null;
    settings: Settings;
    players: string[];
    hands: Record<string, Card[]>;
    deck: Card[];
    discard: Card[];
    color: Color;
    direction: 1 | -1;
    turn: number;
    pending: number;
    drawn: number | null;
    called: string[];
    winner: string | null;
    scores: Record<string, number>;
    log: { by: string; what: string; card?: Card; n?: number; target?: string }[];
    deadline: number;
}

const COLORS: Color[] = ["r", "y", "g", "b"];
const MAX_PLAYERS = 10;

const buildDeck = () => {
    const cards: Card[] = [];
    let id = 0;
    for (const color of COLORS) {
        cards.push({ id: id++, color, value: "0" });
        for (const value of ["1", "2", "3", "4", "5", "6", "7", "8", "9", "skip", "reverse", "draw2"] as Value[]) {
            cards.push({ id: id++, color, value });
            cards.push({ id: id++, color, value });
        }
    }
    for (let i = 0; i < 4; i++) {
        cards.push({ id: id++, color: "w", value: "wild" });
        cards.push({ id: id++, color: "w", value: "wild4" });
    }
    return shuffle(cards);
};

const points = (card: Card) => (/^\d$/.test(card.value) ? Number(card.value) : card.color === "w" ? 50 : 20);
const top = (state: ClashState) => state.discard[state.discard.length - 1];
const current = (state: ClashState) => state.players[state.turn];
const step = (state: ClashState, from = state.turn, count = 1) => {
    const n = state.players.length;
    return (((from + state.direction * count) % n) + n) % n;
};

const say = (state: ClashState, entry: ClashState["log"][number]) => {
    state.log.push(entry);
    if (state.log.length > 12) state.log.shift();
};

const draw = (state: ClashState, userId: string, count: number) => {
    const drawn: Card[] = [];
    for (let i = 0; i < count; i++) {
        if (!state.deck.length) {
            const keep = state.discard.pop()!;
            state.deck = shuffle(state.discard);
            state.discard = [keep];
        }
        const card = state.deck.pop();
        if (!card) break;
        state.hands[userId].push(card);
        drawn.push(card);
    }
    state.called = state.called.filter((id) => id !== userId);
    return drawn;
};

const playable = (state: ClashState, card: Card) => {
    const last = top(state);
    if (state.pending > 0) {
        if (!state.settings.stacking) return false;
        return (last.value === "draw2" && card.value === "draw2") || (last.value === "wild4" && card.value === "wild4");
    }
    return card.color === "w" || card.color === state.color || card.value === last.value;
};

const advance = (ctx: RoomContext<ClashState>, skip = 0) => {
    const state = ctx.state;
    state.drawn = null;
    let next = step(state, state.turn, 1 + skip);
    for (let guard = 0; guard < state.players.length && !present(ctx.people, state.players[next]); guard++) next = step(state, next);
    state.turn = next;
    armTimer(ctx);
};

const armTimer = (ctx: RoomContext<ClashState>) => {
    const state = ctx.state;
    state.deadline = Date.now() + state.settings.turnSeconds * 1000;
    ctx.timer("turn", state.settings.turnSeconds * 1000, (c) => {
        if (c.state.phase !== "play") return;
        const userId = current(c.state);
        if (c.state.pending > 0) {
            draw(c.state, userId, c.state.pending);
            say(c.state, { by: userId, what: "drew", n: c.state.pending });
            c.state.pending = 0;
        } else if (c.state.drawn === null) {
            draw(c.state, userId, 1);
            say(c.state, { by: userId, what: "timeout" });
        }
        advance(c);
    });
};

const finish = (ctx: RoomContext<ClashState>, winner: string) => {
    const state = ctx.state;
    state.phase = "end";
    state.winner = winner;
    ctx.clearTimer("turn");
    const gained = Object.entries(state.hands).reduce((sum, [id, hand]) => (id === winner ? sum : sum + hand.reduce((s, c) => s + points(c), 0)), 0);
    state.scores[winner] = (state.scores[winner] ?? 0) + gained;
    say(state, { by: winner, what: "won", n: gained });
};

const removePlayer = (ctx: RoomContext<ClashState>, userId: string) => {
    const state = ctx.state;
    const index = state.players.indexOf(userId);
    if (index === -1) return;
    const wasTurn = index === state.turn;
    state.deck.unshift(...(state.hands[userId] ?? []));
    delete state.hands[userId];
    state.players.splice(index, 1);
    if (state.players.length < 2) {
        if (state.players.length === 1) finish(ctx, state.players[0]);
        else state.phase = "lobby";
        return;
    }
    if (index < state.turn) state.turn--;
    if (state.turn >= state.players.length) state.turn = 0;
    if (wasTurn) {
        state.pending = 0;
        state.drawn = null;
        armTimer(ctx);
    }
};

export const colorClashGame: GameModule<ClashState> = {
    actionsPerSecond: 8,
    create: () => ({
        phase: "lobby",
        host: null,
        settings: { stacking: false, handSize: 7, turnSeconds: 30, drawUntilPlayable: false },
        players: [],
        hands: {},
        deck: [],
        discard: [],
        color: "r",
        direction: 1,
        turn: 0,
        pending: 0,
        drawn: null,
        called: [],
        winner: null,
        scores: {},
        log: [],
        deadline: 0,
    }),
    view(state, userId, people) {
        return {
            phase: state.phase,
            host: hostOf(people, state.host),
            settings: state.settings,
            players: state.players.map((id) => ({ id, cards: state.hands[id]?.length ?? 0, called: state.called.includes(id) })),
            hand: state.phase === "end" ? (state.hands[userId] ?? []) : (state.hands[userId] ?? []),
            reveal: state.phase === "end" ? state.hands : null,
            top: top(state) ?? null,
            color: state.color,
            direction: state.direction,
            turn: current(state) ?? null,
            pending: state.pending,
            drawn: current(state) === userId ? state.drawn : null,
            deck: state.deck.length,
            winner: state.winner,
            scores: state.scores,
            log: state.log,
            deadline: state.deadline,
        };
    },
    peopleChanged(ctx, _joined, left) {
        ctx.state.host = hostOf(ctx.people, ctx.state.host);
        if (ctx.state.phase !== "play") return;
        for (const id of left) removePlayer(ctx, id);
    },
    action(ctx, userId, action) {
        requirePresent(ctx.people, userId);
        const state = ctx.state;
        state.host = hostOf(ctx.people, state.host);
        switch (action.type) {
            case "settings": {
                requireHost(ctx.people, state.host, userId);
                if (state.phase === "play") fail("game_running");
                const s = (action.settings ?? {}) as Record<string, unknown>;
                state.settings = {
                    stacking: s.stacking === undefined ? state.settings.stacking : s.stacking === true,
                    drawUntilPlayable: s.drawUntilPlayable === undefined ? state.settings.drawUntilPlayable : s.drawUntilPlayable === true,
                    handSize: oneOf(s.handSize ?? state.settings.handSize, [5, 7, 10]),
                    turnSeconds: oneOf(s.turnSeconds ?? state.settings.turnSeconds, [15, 30, 60, 120]),
                };
                return;
            }
            case "start": {
                requireHost(ctx.people, state.host, userId);
                if (state.phase === "play") fail("game_running");
                const players = shuffle(ctx.people.map((p) => p.id)).slice(0, MAX_PLAYERS);
                if (players.length < 2) fail("need_players");
                state.players = players;
                state.deck = buildDeck();
                state.hands = Object.fromEntries(players.map((id) => [id, []]));
                for (const id of players) draw(state, id, state.settings.handSize);
                let first = state.deck.pop()!;
                while (first.color === "w") {
                    state.deck.unshift(first);
                    first = state.deck.pop()!;
                }
                state.discard = [first];
                state.color = first.color as Color;
                state.direction = 1;
                state.turn = 0;
                state.pending = 0;
                state.called = [];
                state.winner = null;
                state.log = [];
                state.phase = "play";
                for (const id of players) state.scores[id] ??= 0;
                if (first.value === "reverse") state.direction = -1;
                if (first.value === "draw2") state.pending = 2;
                if (first.value === "skip") state.turn = 1;
                armTimer(ctx);
                return;
            }
            case "play": {
                if (state.phase !== "play") fail("invalid_action");
                if (current(state) !== userId) fail("not_your_turn");
                const hand = state.hands[userId];
                const card = hand.find((c) => c.id === action.card);
                if (!card) fail("invalid_action");
                if (state.drawn !== null && card!.id !== state.drawn) fail("play_drawn_only");
                if (!playable(state, card!)) fail("cant_play");
                hand.splice(hand.indexOf(card!), 1);
                state.discard.push(card!);
                if (state.discard.length > 60) state.discard.splice(0, state.discard.length - 60);
                state.color = card!.color === "w" ? oneOf(action.color, COLORS) : (card!.color as Color);
                say(state, { by: userId, what: "played", card: card! });
                if (hand.length === 0) return finish(ctx, userId);
                if (hand.length > 1) state.called = state.called.filter((id) => id !== userId);
                let skip = 0;
                if (card!.value === "reverse") {
                    state.direction = state.direction === 1 ? -1 : 1;
                    if (state.players.length === 2) skip = 1;
                } else if (card!.value === "skip") skip = 1;
                else if (card!.value === "draw2") state.pending += 2;
                else if (card!.value === "wild4") state.pending += 4;
                if (state.pending > 0 && !state.settings.stacking) {
                    const victim = state.players[step(state)];
                    draw(state, victim, state.pending);
                    say(state, { by: victim, what: "drew", n: state.pending });
                    state.pending = 0;
                    skip = 1;
                }
                advance(ctx, skip);
                return;
            }
            case "draw": {
                if (state.phase !== "play") fail("invalid_action");
                if (current(state) !== userId) fail("not_your_turn");
                if (state.pending > 0) {
                    draw(state, userId, state.pending);
                    say(state, { by: userId, what: "drew", n: state.pending });
                    state.pending = 0;
                    advance(ctx);
                    return;
                }
                if (state.drawn !== null) fail("invalid_action");
                let drawn = draw(state, userId, 1);
                let total = drawn.length;
                while (state.settings.drawUntilPlayable && drawn.length && !playable(state, drawn[0]) && total < 30) {
                    drawn = draw(state, userId, 1);
                    total += drawn.length;
                }
                say(state, { by: userId, what: "drew", n: total });
                const card = drawn[0];
                if (card && playable(state, card)) state.drawn = card.id;
                else advance(ctx);
                return;
            }
            case "pass":
                if (state.phase !== "play" || current(state) !== userId || state.drawn === null) fail("invalid_action");
                advance(ctx);
                return;
            case "call": {
                if (state.phase !== "play") fail("invalid_action");
                const hand = state.hands[userId];
                if (!hand || hand.length > 2) fail("too_many_cards");
                if (!state.called.includes(userId)) state.called.push(userId);
                say(state, { by: userId, what: "called" });
                return;
            }
            case "catch": {
                if (state.phase !== "play") fail("invalid_action");
                const target = String(action.target ?? "");
                if (target === userId || state.hands[target]?.length !== 1 || state.called.includes(target)) fail("nothing_to_catch");
                draw(state, target, 2);
                say(state, { by: userId, what: "caught", target });
                return;
            }
            case "lobby":
                requireHost(ctx.people, state.host, userId);
                ctx.clearTimer("turn");
                state.phase = "lobby";
                return;
            default:
                fail("invalid_action");
        }
    },
};
