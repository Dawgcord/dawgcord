/* SPDX-License-Identifier: AGPL-3.0-only */
import { fail } from "../rooms/engine";
import { applyMove, ChessMove, ChessPosition, initialPosition, inCheck, insufficient, legalMoves, positionKey } from "./chess";
import { Outcome, Rules, Seat } from "./table";
import { int } from "./util";

const lines = (cells: (number | null)[], width: number, height: number, length: number, at: number) => {
    const owner = cells[at];
    if (owner === null) return false;
    const x = at % width;
    const y = Math.floor(at / width);
    for (const [dx, dy] of [
        [1, 0],
        [0, 1],
        [1, 1],
        [1, -1],
    ]) {
        let count = 1;
        for (const sign of [1, -1]) {
            let cx = x + dx * sign;
            let cy = y + dy * sign;
            while (cx >= 0 && cy >= 0 && cx < width && cy < height && cells[cy * width + cx] === owner) {
                count++;
                cx += dx * sign;
                cy += dy * sign;
            }
        }
        if (count >= length) return true;
    }
    return false;
};

interface GridGame {
    cells: (Seat | null)[];
    turn: Seat;
    last: number;
    outcome: Outcome | null;
}

export const gomokuRules: Rules<GridGame> = {
    init: () => ({ cells: Array(225).fill(null), turn: 0, last: -1, outcome: null }),
    turn: (game) => game.turn,
    move(game, seat, move) {
        const cell = int(move.cell, 0, 224);
        if (game.cells[cell] !== null) fail("invalid_action");
        game.cells[cell] = seat;
        game.last = cell;
        if (lines(game.cells, 15, 15, 5, cell)) game.outcome = { winner: seat, reason: "five" };
        else if (game.cells.every((c) => c !== null)) game.outcome = { winner: null, reason: "full" };
        game.turn = (1 - seat) as Seat;
    },
    outcome: (game) => game.outcome,
};

export const connectFourRules: Rules<GridGame> = {
    init: () => ({ cells: Array(42).fill(null), turn: 0, last: -1, outcome: null }),
    turn: (game) => game.turn,
    move(game, seat, move) {
        const column = int(move.column, 0, 6);
        let cell = -1;
        for (let row = 5; row >= 0; row--)
            if (game.cells[row * 7 + column] === null) {
                cell = row * 7 + column;
                break;
            }
        if (cell === -1) fail("column_full");
        game.cells[cell] = seat;
        game.last = cell;
        if (lines(game.cells, 7, 6, 4, cell)) game.outcome = { winner: seat, reason: "four" };
        else if (game.cells.every((c) => c !== null)) game.outcome = { winner: null, reason: "full" };
        game.turn = (1 - seat) as Seat;
    },
    outcome: (game) => game.outcome,
};

const DIRS = [
    [-1, -1],
    [-1, 0],
    [-1, 1],
    [0, -1],
    [0, 1],
    [1, -1],
    [1, 0],
    [1, 1],
];

const flips = (cells: (Seat | null)[], at: number, seat: Seat) => {
    if (cells[at] !== null) return [];
    const result: number[] = [];
    const r = Math.floor(at / 8);
    const c = at % 8;
    for (const [dr, dc] of DIRS) {
        const line: number[] = [];
        let rr = r + dr;
        let cc = c + dc;
        while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && cells[rr * 8 + cc] === 1 - seat) {
            line.push(rr * 8 + cc);
            rr += dr;
            cc += dc;
        }
        if (line.length && rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && cells[rr * 8 + cc] === seat) result.push(...line);
    }
    return result;
};

const reversiMoves = (cells: (Seat | null)[], seat: Seat) => cells.flatMap((_, i) => (flips(cells, i, seat).length ? [i] : []));

export const reversiRules: Rules<GridGame & { passed: boolean }> = {
    init() {
        const cells: (Seat | null)[] = Array(64).fill(null);
        cells[27] = 1;
        cells[36] = 1;
        cells[28] = 0;
        cells[35] = 0;
        return { cells, turn: 0, last: -1, outcome: null, passed: false };
    },
    turn: (game) => game.turn,
    move(game, seat, move) {
        const cell = int(move.cell, 0, 63);
        const flipped = flips(game.cells, cell, seat);
        if (!flipped.length) fail("invalid_action");
        game.cells[cell] = seat;
        for (const i of flipped) game.cells[i] = seat;
        game.last = cell;
        const next = (1 - seat) as Seat;
        game.passed = false;
        if (reversiMoves(game.cells, next).length) game.turn = next;
        else if (reversiMoves(game.cells, seat).length) game.passed = true;
        else {
            const a = game.cells.filter((c) => c === 0).length;
            const b = game.cells.filter((c) => c === 1).length;
            game.outcome = { winner: a === b ? null : a > b ? 0 : 1, reason: "count" };
        }
    },
    outcome: (game) => game.outcome,
    view: (game, seat) => ({ ...game, hints: game.outcome || seat !== game.turn ? [] : reversiMoves(game.cells, game.turn) }),
};

interface CheckersGame {
    board: string[];
    turn: Seat;
    chain: number;
    last: number[];
    quiet: number;
    outcome: Outcome | null;
}

const checkerMoves = (game: CheckersGame, seat: Seat) => {
    const own = seat === 0 ? "w" : "b";
    const moves: { from: number; to: number; jump: number }[] = [];
    for (let sq = 0; sq < 64; sq++) {
        const piece = game.board[sq];
        if (!piece || piece.toLowerCase() !== own) continue;
        if (game.chain !== -1 && sq !== game.chain) continue;
        const king = piece === piece.toUpperCase();
        const r = Math.floor(sq / 8);
        const c = sq % 8;
        const forward = seat === 0 ? -1 : 1;
        for (const dr of king ? [-1, 1] : [forward]) {
            for (const dc of [-1, 1]) {
                const r1 = r + dr;
                const c1 = c + dc;
                if (r1 < 0 || r1 > 7 || c1 < 0 || c1 > 7) continue;
                const mid = r1 * 8 + c1;
                if (!game.board[mid]) moves.push({ from: sq, to: mid, jump: -1 });
                else if (game.board[mid].toLowerCase() !== own) {
                    const r2 = r1 + dr;
                    const c2 = c1 + dc;
                    if (r2 >= 0 && r2 <= 7 && c2 >= 0 && c2 <= 7 && !game.board[r2 * 8 + c2]) moves.push({ from: sq, to: r2 * 8 + c2, jump: mid });
                }
            }
        }
    }
    const jumps = moves.filter((m) => m.jump !== -1);
    return jumps.length ? jumps : game.chain !== -1 ? [] : moves;
};

export const checkersRules: Rules<CheckersGame> = {
    allowDraw: true,
    init() {
        const board: string[] = Array(64).fill("");
        for (let sq = 0; sq < 64; sq++) {
            const r = Math.floor(sq / 8);
            if ((r + (sq % 8)) % 2 === 0) continue;
            if (r < 3) board[sq] = "b";
            else if (r > 4) board[sq] = "w";
        }
        return { board, turn: 0, chain: -1, last: [], quiet: 0, outcome: null };
    },
    turn: (game) => game.turn,
    move(game, seat, move) {
        const from = int(move.from, 0, 63);
        const to = int(move.to, 0, 63);
        const legal = checkerMoves(game, seat).find((m) => m.from === from && m.to === to);
        if (!legal) fail("invalid_action");
        const piece = game.board[from];
        game.board[to] = piece;
        game.board[from] = "";
        game.last = game.chain === -1 ? [from, to] : [...game.last, to];
        let promoted = false;
        const lastRow = seat === 0 ? 0 : 7;
        if (Math.floor(to / 8) === lastRow && piece === piece.toLowerCase()) {
            game.board[to] = piece.toUpperCase();
            promoted = true;
        }
        if (legal!.jump !== -1) {
            game.board[legal!.jump] = "";
            game.quiet = 0;
            game.chain = to;
            if (!promoted && checkerMoves(game, seat).length) return;
        } else game.quiet++;
        game.chain = -1;
        const next = (1 - seat) as Seat;
        game.turn = next;
        if (!checkerMoves(game, next).length) game.outcome = { winner: seat, reason: "no_moves" };
        else if (game.quiet >= 80) game.outcome = { winner: null, reason: "quiet" };
    },
    outcome: (game) => game.outcome,
    view: (game, seat) => ({ ...game, hints: seat === game.turn && !game.outcome ? checkerMoves(game, seat) : [] }),
};

interface ChessGame {
    pos: ChessPosition;
    history: string[];
    keys: Record<string, number>;
    last: number[];
    captured: string[];
    outcome: Outcome | null;
}

const FILES = "abcdefgh";
const squareName = (sq: number) => `${FILES[sq % 8]}${8 - Math.floor(sq / 8)}`;

const san = (pos: ChessPosition, move: ChessMove, next: ChessPosition, legal: ChessMove[]) => {
    const piece = pos.board[move.from]![1];
    let text: string;
    if (move.castle) text = move.castle === "k" ? "O-O" : "O-O-O";
    else {
        const capture = move.capture ? "x" : "";
        if (piece === "P") text = `${capture ? FILES[move.from % 8] : ""}${capture}${squareName(move.to)}${move.promotion ? `=${move.promotion.toUpperCase()}` : ""}`;
        else {
            const twins = legal.filter((m) => m.to === move.to && m.from !== move.from && pos.board[m.from] === pos.board[move.from]);
            let hint = "";
            if (twins.length) hint = twins.some((m) => m.from % 8 === move.from % 8) ? squareName(move.from)[1] : FILES[move.from % 8];
            text = `${piece}${hint}${capture}${squareName(move.to)}`;
        }
    }
    if (inCheck(next)) text += legalMoves(next).length ? "+" : "#";
    return text;
};

export const chessRules: Rules<ChessGame> = {
    allowDraw: true,
    init: () => {
        const pos = initialPosition();
        return { pos, history: [], keys: { [positionKey(pos)]: 1 }, last: [], captured: [], outcome: null };
    },
    turn: (game) => (game.pos.turn === "w" ? 0 : 1),
    move(game, _seat, move) {
        const from = int(move.from, 0, 63);
        const to = int(move.to, 0, 63);
        const legal = legalMoves(game.pos);
        const promotion = ["q", "r", "b", "n"].includes(move.promotion as string) ? move.promotion : "q";
        const chosen = legal.find((m) => m.from === from && m.to === to && (!m.promotion || m.promotion === promotion));
        if (!chosen) fail("invalid_action");
        const next = applyMove(game.pos, chosen!);
        game.history.push(san(game.pos, chosen!, next, legal));
        if (chosen!.capture) game.captured.push(chosen!.capture);
        game.pos = next;
        game.last = [from, to];
        const key = positionKey(next);
        game.keys[key] = (game.keys[key] ?? 0) + 1;
        const replies = legalMoves(next);
        if (!replies.length) game.outcome = inCheck(next) ? { winner: next.turn === "w" ? 1 : 0, reason: "checkmate" } : { winner: null, reason: "stalemate" };
        else if (game.keys[key] >= 3) game.outcome = { winner: null, reason: "repetition" };
        else if (next.halfmove >= 100) game.outcome = { winner: null, reason: "fifty" };
        else if (insufficient(next.board)) game.outcome = { winner: null, reason: "material" };
    },
    outcome: (game) => game.outcome,
    view: (game, seat) => ({
        board: game.pos.board,
        turn: game.pos.turn,
        history: game.history,
        last: game.last,
        captured: game.captured,
        check: inCheck(game.pos),
        moves: !game.outcome && (seat === 0 ? "w" : seat === 1 ? "b" : "") === game.pos.turn ? legalMoves(game.pos).map((m) => [m.from, m.to, m.promotion ?? ""]) : [],
    }),
};

const FLEET = [5, 4, 3, 3, 2];

interface Ship {
    x: number;
    y: number;
    len: number;
    dir: "h" | "v";
}

interface BattleshipGame {
    ships: [Ship[] | null, Ship[] | null];
    shots: [number[], number[]];
    turn: Seat;
    last: number;
    outcome: Outcome | null;
}

const shipCells = (ship: Ship) => Array.from({ length: ship.len }, (_, i) => (ship.dir === "h" ? ship.y * 10 + ship.x + i : (ship.y + i) * 10 + ship.x));
const sunk = (ship: Ship, shots: number[]) => shipCells(ship).every((cell) => shots.includes(cell));

export const battleshipRules: Rules<BattleshipGame> = {
    init: () => ({ ships: [null, null], shots: [[], []], turn: 0, last: -1, outcome: null }),
    turn: (game) => (game.ships[0] && game.ships[1] ? game.turn : null),
    move(game, seat, move) {
        if (move.kind === "place") {
            if (game.ships[seat]) fail("already_placed");
            if (!Array.isArray(move.ships) || move.ships.length !== FLEET.length) fail("invalid_fleet");
            const ships: Ship[] = (move.ships as Record<string, unknown>[]).map((raw) => ({
                x: int(raw.x, 0, 9),
                y: int(raw.y, 0, 9),
                len: int(raw.len, 2, 5),
                dir: raw.dir === "v" ? "v" : "h",
            }));
            const lengths = ships.map((s) => s.len).sort();
            if (lengths.join() !== [...FLEET].sort().join()) fail("invalid_fleet");
            const used = new Set<number>();
            for (const ship of ships) {
                if ((ship.dir === "h" ? ship.x : ship.y) + ship.len > 10) fail("invalid_fleet");
                for (const cell of shipCells(ship)) {
                    if (used.has(cell)) fail("invalid_fleet");
                    used.add(cell);
                }
            }
            game.ships[seat] = ships;
            return;
        }
        if (!game.ships[0] || !game.ships[1]) fail("wait_for_fleets");
        const cell = int(move.cell, 0, 99);
        const target = (1 - seat) as Seat;
        if (game.shots[seat].includes(cell)) fail("already_shot");
        game.shots[seat].push(cell);
        game.last = cell;
        const hit = game.ships[target]!.some((ship) => shipCells(ship).includes(cell));
        if (game.ships[target]!.every((ship) => sunk(ship, game.shots[seat]))) game.outcome = { winner: seat, reason: "fleet_sunk" };
        else if (!hit) game.turn = target;
    },
    outcome: (game) => game.outcome,
    view(game, seat, over) {
        const board = (owner: Seat) => {
            const ships = game.ships[owner];
            const shots = game.shots[(1 - owner) as Seat];
            const visible = over || seat === owner;
            return {
                placed: !!ships,
                ships: ships ? ships.filter((ship) => visible || sunk(ship, shots)) : [],
                hits: ships ? shots.filter((cell) => ships.some((ship) => shipCells(ship).includes(cell))) : [],
                misses: ships ? shots.filter((cell) => !ships.some((ship) => shipCells(ship).includes(cell))) : shots,
                remaining: ships ? ships.filter((ship) => !sunk(ship, shots)).length : FLEET.length,
            };
        };
        return { boards: [board(0), board(1)], turn: game.turn, last: game.last, fleet: FLEET };
    },
};
