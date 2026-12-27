/* SPDX-License-Identifier: AGPL-3.0-only */
import { fail, GameModule, RoomContext } from "../rooms/engine";
import { hostOf, int, present, requirePresent, shuffle } from "./util";

interface Card {
    r: string;
    s: string;
}

interface Hand {
    cards: Card[];
    bet: number;
    done: boolean;
    doubled: boolean;
    result?: "win" | "lose" | "push" | "blackjack" | "bust";
    payout?: number;
}

interface Seat {
    user: string;
    chips: number;
    bet: number;
    hands: Hand[];
    active: number;
    ready: boolean;
}

interface BlackjackState {
    phase: "betting" | "playing" | "dealer" | "settled";
    host: string | null;
    seats: (Seat | null)[];
    shoe: Card[];
    dealer: Card[];
    turn: number;
    deadline: number;
    round: number;
}

const SEATS = 7;
const START_CHIPS = 1000;
const BET_SECONDS = 20;
const TURN_SECONDS = 30;
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const SUITS = ["s", "h", "d", "c"];

const newShoe = () => shuffle(Array.from({ length: 6 }, () => SUITS.flatMap((s) => RANKS.map((r) => ({ r, s })))).flat());

export const handValue = (cards: Card[]) => {
    let total = 0;
    let aces = 0;
    for (const card of cards) {
        if (card.r === "A") {
            aces++;
            total += 11;
        } else total += ["J", "Q", "K"].includes(card.r) ? 10 : Number(card.r);
    }
    while (total > 21 && aces) {
        total -= 10;
        aces--;
    }
    return { total, soft: aces > 0 };
};

const isBlackjack = (cards: Card[]) => cards.length === 2 && handValue(cards).total === 21;

const deal = (state: BlackjackState) => {
    if (state.shoe.length < 6 * 52 * 0.25) state.shoe = newShoe();
    return state.shoe.pop()!;
};

const nextTurn = (ctx: RoomContext<BlackjackState>) => {
    const state = ctx.state;
    for (let i = state.turn; i < SEATS; i++) {
        const seat = state.seats[i];
        if (!seat?.hands.length) continue;
        const hand = seat.hands.find((hd) => !hd.done);
        if (hand) {
            state.turn = i;
            seat.active = seat.hands.indexOf(hand);
            state.deadline = Date.now() + TURN_SECONDS * 1000;
            ctx.timer("turn", TURN_SECONDS * 1000, (c) => {
                const s = c.state.seats[c.state.turn];
                if (s) s.hands[s.active].done = true;
                nextTurn(c);
            });
            return;
        }
    }
    dealerPlay(ctx);
};

const dealerPlay = (ctx: RoomContext<BlackjackState>) => {
    const state = ctx.state;
    ctx.clearTimer("turn");
    state.phase = "dealer";
    state.turn = -1;
    const live = state.seats.some((seat) => seat?.hands.some((hand) => handValue(hand.cards).total <= 21 && !isBlackjack(hand.cards)));
    if (live) while (handValue(state.dealer).total < 17) state.dealer.push(deal(state));
    const dealer = handValue(state.dealer).total;
    const dealerBlackjack = isBlackjack(state.dealer);
    for (const seat of state.seats) {
        if (!seat) continue;
        for (const hand of seat.hands) {
            const value = handValue(hand.cards).total;
            const natural = isBlackjack(hand.cards) && seat.hands.length === 1;
            if (value > 21) hand.result = "bust";
            else if (natural && !dealerBlackjack) hand.result = "blackjack";
            else if (dealerBlackjack && !natural) hand.result = "lose";
            else if (dealer > 21 || value > dealer) hand.result = "win";
            else if (value === dealer) hand.result = "push";
            else hand.result = "lose";
            hand.payout = hand.result === "blackjack" ? Math.floor(hand.bet * 2.5) : hand.result === "win" ? hand.bet * 2 : hand.result === "push" ? hand.bet : 0;
            seat.chips += hand.payout;
        }
    }
    state.phase = "settled";
    state.deadline = Date.now() + 6000;
    ctx.timer("next", 6000, startBetting);
};

const startBetting = (ctx: RoomContext<BlackjackState>) => {
    const state = ctx.state;
    state.phase = "betting";
    state.dealer = [];
    state.turn = -1;
    state.round++;
    for (let i = 0; i < SEATS; i++) {
        const seat = state.seats[i];
        if (!seat) continue;
        if (!present(ctx.people, seat.user)) {
            state.seats[i] = null;
            continue;
        }
        seat.hands = [];
        seat.ready = false;
        seat.bet = Math.min(seat.bet, seat.chips);
    }
    state.deadline = 0;
};

const startRound = (ctx: RoomContext<BlackjackState>) => {
    const state = ctx.state;
    ctx.clearTimer("bet");
    const playing = state.seats.filter((seat): seat is Seat => !!seat && seat.ready && seat.bet > 0 && seat.bet <= seat.chips);
    if (!playing.length) {
        state.deadline = 0;
        return;
    }
    for (const seat of playing) {
        seat.chips -= seat.bet;
        seat.hands = [{ cards: [deal(state), deal(state)], bet: seat.bet, done: false, doubled: false }];
        seat.active = 0;
    }
    for (const seat of state.seats) if (seat && !playing.includes(seat)) seat.hands = [];
    state.dealer = [deal(state), deal(state)];
    state.phase = "playing";
    for (const seat of playing) if (isBlackjack(seat.hands[0].cards)) seat.hands[0].done = true;
    state.turn = 0;
    if (isBlackjack(state.dealer)) return dealerPlay(ctx);
    nextTurn(ctx);
};

const seatOf = (state: BlackjackState, userId: string) => state.seats.findIndex((seat) => seat?.user === userId);

export const blackjackGame: GameModule<BlackjackState> = {
    actionsPerSecond: 8,
    create: () => ({ phase: "betting", host: null, seats: Array(SEATS).fill(null), shoe: newShoe(), dealer: [], turn: -1, deadline: 0, round: 1 }),
    view(state, _userId, people) {
        const hideHole = state.phase === "playing";
        return {
            phase: state.phase,
            host: hostOf(people, state.host),
            seats: state.seats,
            dealer: hideHole ? [state.dealer[0], null] : state.dealer,
            dealerValue: hideHole ? handValue(state.dealer.slice(0, 1)).total : handValue(state.dealer).total,
            turn: state.turn,
            deadline: state.deadline,
            round: state.round,
            shoe: state.shoe.length,
        };
    },
    peopleChanged(ctx, _joined, left) {
        const state = ctx.state;
        state.host = hostOf(ctx.people, state.host);
        for (const id of left) {
            const index = seatOf(state, id);
            if (index === -1) continue;
            const seat = state.seats[index]!;
            if (state.phase === "betting") state.seats[index] = null;
            else {
                for (const hand of seat.hands) hand.done = true;
                if (state.phase === "playing" && state.turn === index) nextTurn(ctx);
            }
        }
    },
    action(ctx, userId, action) {
        requirePresent(ctx.people, userId);
        const state = ctx.state;
        const index = seatOf(state, userId);
        const seat = index === -1 ? null : state.seats[index]!;
        switch (action.type) {
            case "sit": {
                if (seat) fail("invalid_action");
                const target = int(action.seat, 0, SEATS - 1);
                if (state.seats[target]) fail("seat_taken");
                state.seats[target] = { user: userId, chips: START_CHIPS, bet: 50, hands: [], active: 0, ready: false };
                return;
            }
            case "stand_up":
                if (!seat) fail("invalid_action");
                if (state.phase === "playing" && seat!.hands.some((hand) => !hand.done)) fail("finish_hand");
                state.seats[index] = null;
                return;
            case "bet": {
                if (!seat || state.phase !== "betting") fail("invalid_action");
                seat!.bet = int(action.amount, 0, seat!.chips);
                seat!.ready = false;
                return;
            }
            case "ready": {
                if (!seat || state.phase !== "betting") fail("invalid_action");
                if (seat!.bet < 1 || seat!.bet > seat!.chips) fail("place_bet");
                seat!.ready = true;
                const seated = state.seats.filter((s): s is Seat => !!s);
                if (seated.every((s) => s.ready)) return startRound(ctx);
                if (!state.deadline) {
                    state.deadline = Date.now() + BET_SECONDS * 1000;
                    ctx.timer("bet", BET_SECONDS * 1000, startRound);
                }
                return;
            }
            case "rebuy":
                if (!seat || seat!.chips >= 10 || state.phase === "playing") fail("invalid_action");
                seat!.chips = START_CHIPS;
                return;
            case "hit":
            case "stand":
            case "double":
            case "split": {
                if (state.phase !== "playing" || state.turn !== index || !seat) fail("not_your_turn");
                const hand = seat!.hands[seat!.active];
                if (action.type === "hit") {
                    hand.cards.push(deal(state));
                    if (handValue(hand.cards).total >= 21) hand.done = true;
                } else if (action.type === "stand") hand.done = true;
                else if (action.type === "double") {
                    if (hand.cards.length !== 2 || seat!.chips < hand.bet) fail("cant_double");
                    seat!.chips -= hand.bet;
                    hand.bet *= 2;
                    hand.doubled = true;
                    hand.cards.push(deal(state));
                    hand.done = true;
                } else {
                    const [a, b] = hand.cards;
                    const same = hand.cards.length === 2 && handValue([a]).total === handValue([b]).total;
                    if (!same || seat!.hands.length >= 4 || seat!.chips < hand.bet) fail("cant_split");
                    seat!.chips -= hand.bet;
                    const second: Hand = { cards: [b, deal(state)], bet: hand.bet, done: a.r === "A", doubled: false };
                    hand.cards = [a, deal(state)];
                    if (a.r === "A") hand.done = true;
                    seat!.hands.splice(seat!.active + 1, 0, second);
                }
                nextTurn(ctx);
                return;
            }
            default:
                fail("invalid_action");
        }
    },
};
