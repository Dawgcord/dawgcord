/* SPDX-License-Identifier: AGPL-3.0-only */
import { expect, test } from "bun:test";
import { applyMove, initialPosition, legalMoves } from "../../src/api/activities/games/chess";
import { battleshipRules, checkersRules, chessRules, connectFourRules, gomokuRules, reversiRules } from "../../src/api/activities/games/boardRules";
import { handValue } from "../../src/api/activities/games/blackjack";
import { parseVideo } from "../../src/api/activities/games/watchTogether";

const square = (name: string) => (8 - Number(name[1])) * 8 + "abcdefgh".indexOf(name[0]);

test("chess has 20 opening moves and detects a scholar's mate", () => {
    expect(legalMoves(initialPosition()).length).toBe(20);
    const game = chessRules.init();
    for (const [i, [from, to]] of [
        ["e2", "e4"],
        ["e7", "e5"],
        ["f1", "c4"],
        ["b8", "c6"],
        ["d1", "h5"],
        ["g8", "f6"],
        ["h5", "f7"],
    ].entries())
        chessRules.move(game, (i % 2) as 0 | 1, { from: square(from), to: square(to) });
    expect(chessRules.outcome(game)).toEqual({ winner: 0, reason: "checkmate" });
    expect(game.history.at(-1)).toBe("Qxf7#");
});

test("chess allows castling and en passant", () => {
    let pos = initialPosition();
    for (const [from, to] of [
        ["e2", "e4"],
        ["a7", "a6"],
        ["e4", "e5"],
        ["d7", "d5"],
    ])
        pos = applyMove(pos, legalMoves(pos).find((m) => m.from === square(from) && m.to === square(to))!);
    const enPassant = legalMoves(pos).find((m) => m.enPassant);
    expect(enPassant?.to).toBe(square("d6"));
    pos = applyMove(pos, enPassant!);
    expect(pos.board[square("d5")]).toBeNull();
    for (const [from, to] of [
        ["a6", "a5"],
        ["g1", "f3"],
        ["a5", "a4"],
        ["f1", "e2"],
        ["a4", "a3"],
    ])
        pos = applyMove(pos, legalMoves(pos).find((m) => m.from === square(from) && m.to === square(to))!);
    const castle = legalMoves(pos).find((m) => m.castle === "k");
    expect(castle).toBeDefined();
    pos = applyMove(pos, castle!);
    expect(pos.board[square("g1")]).toBe("wK");
    expect(pos.board[square("f1")]).toBe("wR");
});

test("connect four and five in a row find their lines", () => {
    const c4 = connectFourRules.init();
    for (let i = 0; i < 3; i++) {
        connectFourRules.move(c4, 0, { column: 0 });
        connectFourRules.move(c4, 1, { column: 1 });
    }
    connectFourRules.move(c4, 0, { column: 0 });
    expect(connectFourRules.outcome(c4)?.winner).toBe(0);
    const gomoku = gomokuRules.init();
    for (let i = 0; i < 4; i++) {
        gomokuRules.move(gomoku, 0, { cell: 16 * i });
        gomokuRules.move(gomoku, 1, { cell: 100 + i });
    }
    gomokuRules.move(gomoku, 0, { cell: 64 });
    expect(gomokuRules.outcome(gomoku)?.winner).toBe(0);
});

test("reversi flips and checkers forces captures", () => {
    const rev = reversiRules.init();
    reversiRules.move(rev, 0, { cell: 19 });
    expect(rev.cells[27]).toBe(0);
    const ck = checkersRules.init();
    ck.board = Array(64).fill("");
    ck.board[square("c3")] = "w";
    ck.board[square("d4")] = "b";
    ck.board[square("h8")] = "b";
    ck.board[square("a1")] = "w";
    expect(() => checkersRules.move(ck, 0, { from: square("a1"), to: square("b2") })).toThrow();
    checkersRules.move(ck, 0, { from: square("c3"), to: square("e5") });
    expect(ck.board[square("d4")]).toBe("");
});

test("battleship rejects overlapping fleets and gives another shot on a hit", () => {
    const game = battleshipRules.init();
    const fleet = [5, 4, 3, 3, 2].map((len, i) => ({ x: 0, y: i * 2, len, dir: "h" }));
    expect(() => battleshipRules.move(game, 0, { kind: "place", ships: fleet.map((s) => ({ ...s, y: 0 })) })).toThrow();
    battleshipRules.move(game, 0, { kind: "place", ships: fleet });
    battleshipRules.move(game, 1, { kind: "place", ships: fleet });
    battleshipRules.move(game, 0, { cell: 0 });
    expect(battleshipRules.turn(game)).toBe(0);
    battleshipRules.move(game, 0, { cell: 99 });
    expect(battleshipRules.turn(game)).toBe(1);
});

test("blackjack counts aces and watch together parses links", () => {
    expect(
        handValue([
            { r: "A", s: "s" },
            { r: "K", s: "h" },
        ]).total,
    ).toBe(21);
    expect(
        handValue([
            { r: "A", s: "s" },
            { r: "A", s: "h" },
            { r: "9", s: "d" },
        ]).total,
    ).toBe(21);
    expect(parseVideo("https://youtu.be/dQw4w9WgXcQ?t=42")).toEqual({ kind: "youtube", id: "dQw4w9WgXcQ" });
    expect(parseVideo("https://www.youtube.com/shorts/aqz-KE-bpKQ")).toEqual({ kind: "youtube", id: "aqz-KE-bpKQ" });
    expect(parseVideo("https://example.com/clip.mp4")?.kind).toBe("file");
    expect(parseVideo("not a link")).toBeNull();
});
