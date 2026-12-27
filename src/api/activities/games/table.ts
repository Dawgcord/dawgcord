/* SPDX-License-Identifier: AGPL-3.0-only */
import { fail, GameModule, RoomContext } from "../rooms/engine";
import { hostOf, int, requirePresent } from "./util";

export type Seat = 0 | 1;

export interface Outcome {
    winner: Seat | null;
    reason: string;
}

export interface Rules<G> {
    init(): G;
    turn(game: G): Seat | null;
    move(game: G, seat: Seat, move: Record<string, unknown>): void;
    outcome(game: G): Outcome | null;
    view?(game: G, seat: Seat | -1, over: boolean): unknown;
    allowDraw?: boolean;
}

interface TableState<G> {
    phase: "waiting" | "play" | "over";
    host: string | null;
    seats: [string | null, string | null];
    game: G;
    outcome: Outcome | null;
    rematch: string[];
    drawOffer: Seat | null;
    games: number;
    wins: Record<string, number>;
    moves: number;
    lastMoveAt: number;
}

export function tableGame<G>(rules: Rules<G>): GameModule<TableState<G>> {
    const end = (ctx: RoomContext<TableState<G>>, outcome: Outcome) => {
        const state = ctx.state;
        state.phase = "over";
        state.outcome = outcome;
        state.drawOffer = null;
        state.rematch = [];
        if (outcome.winner !== null) {
            const id = state.seats[outcome.winner];
            if (id) state.wins[id] = (state.wins[id] ?? 0) + 1;
        }
        ctx.emit("outcome", outcome);
    };

    const begin = (state: TableState<G>) => {
        state.game = rules.init();
        state.phase = "play";
        state.outcome = null;
        state.drawOffer = null;
        state.rematch = [];
        state.moves = 0;
        state.games++;
    };

    const seatOf = (state: TableState<G>, userId: string): Seat | -1 => (state.seats[0] === userId ? 0 : state.seats[1] === userId ? 1 : -1);

    return {
        actionsPerSecond: 10,
        create: () => ({
            phase: "waiting",
            host: null,
            seats: [null, null],
            game: rules.init(),
            outcome: null,
            rematch: [],
            drawOffer: null,
            games: 0,
            wins: {},
            moves: 0,
            lastMoveAt: 0,
        }),
        view(state, userId, people) {
            const seat = seatOf(state, userId);
            return {
                phase: state.phase,
                host: hostOf(people, state.host),
                seats: state.seats,
                you: seat,
                turn: state.phase === "play" ? rules.turn(state.game) : null,
                game: rules.view ? rules.view(state.game, seat, state.phase === "over") : state.game,
                outcome: state.outcome,
                rematch: state.rematch,
                drawOffer: state.drawOffer,
                wins: state.wins,
                moves: state.moves,
                allowDraw: rules.allowDraw === true,
            };
        },
        peopleChanged(ctx, _joined, left) {
            const state = ctx.state;
            state.host = hostOf(ctx.people, state.host);
            for (const seat of [0, 1] as Seat[]) {
                const id = state.seats[seat];
                if (!id || !left.includes(id)) continue;
                if (state.phase === "play") end(ctx, { winner: (1 - seat) as Seat, reason: "abandoned" });
                state.seats[seat] = null;
            }
            if (state.phase === "over" && state.seats.some((id) => !id)) state.rematch = [];
        },
        action(ctx, userId, action) {
            requirePresent(ctx.people, userId);
            const state = ctx.state;
            const seat = seatOf(state, userId);
            switch (action.type) {
                case "sit": {
                    const target = int(action.seat, 0, 1) as Seat;
                    if (state.phase === "play" || state.seats[target]) fail("seat_taken");
                    if (seat !== -1) state.seats[seat as Seat] = null;
                    state.seats[target] = userId;
                    state.rematch = [];
                    if (state.seats[0] && state.seats[1] && state.phase === "waiting") begin(state);
                    return;
                }
                case "leave_seat":
                    if (seat === -1) fail("invalid_action");
                    if (state.phase === "play") end(ctx, { winner: (1 - seat) as Seat, reason: "resigned" });
                    state.seats[seat as Seat] = null;
                    if (state.phase !== "over") state.phase = "waiting";
                    return;
                case "move": {
                    if (state.phase !== "play" || seat === -1) fail("not_your_turn");
                    const turn = rules.turn(state.game);
                    if (turn !== null && turn !== seat) fail("not_your_turn");
                    rules.move(state.game, seat as Seat, (action.move ?? {}) as Record<string, unknown>);
                    state.moves++;
                    state.lastMoveAt = Date.now();
                    state.drawOffer = null;
                    const outcome = rules.outcome(state.game);
                    if (outcome) end(ctx, outcome);
                    return;
                }
                case "resign":
                    if (state.phase !== "play" || seat === -1) fail("invalid_action");
                    end(ctx, { winner: (1 - seat) as Seat, reason: "resigned" });
                    return;
                case "offer_draw":
                    if (!rules.allowDraw || state.phase !== "play" || seat === -1) fail("invalid_action");
                    if (state.drawOffer !== null && state.drawOffer !== seat) end(ctx, { winner: null, reason: "agreed" });
                    else state.drawOffer = seat as Seat;
                    return;
                case "decline_draw":
                    state.drawOffer = null;
                    return;
                case "rematch": {
                    if (state.phase !== "over" || seat === -1) fail("invalid_action");
                    if (!state.rematch.includes(userId)) state.rematch.push(userId);
                    if (state.seats[0] && state.seats[1] && state.seats.every((id) => state.rematch.includes(id!))) {
                        state.seats = [state.seats[1], state.seats[0]];
                        begin(state);
                    }
                    return;
                }
                case "reset":
                    if (hostOf(ctx.people, state.host) !== userId || state.phase === "play") fail("host_only");
                    state.phase = state.seats[0] && state.seats[1] ? "play" : "waiting";
                    if (state.phase === "play") begin(state);
                    return;
                default:
                    fail("invalid_action");
            }
        },
    };
}
