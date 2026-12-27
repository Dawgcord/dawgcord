/* SPDX-License-Identifier: AGPL-3.0-only */
export type Side = "w" | "b";
export type Square = string | null;

export interface ChessPosition {
    board: Square[];
    turn: Side;
    castling: string;
    ep: number;
    halfmove: number;
    fullmove: number;
}

export interface ChessMove {
    from: number;
    to: number;
    promotion?: "q" | "r" | "b" | "n";
    castle?: "k" | "q";
    enPassant?: boolean;
    capture?: string | null;
}

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR";

export const initialPosition = (): ChessPosition => {
    const board: Square[] = [];
    for (const char of START.replace(/\//g, "")) {
        if (/\d/.test(char)) for (let i = 0; i < Number(char); i++) board.push(null);
        else board.push(`${char === char.toUpperCase() ? "w" : "b"}${char.toUpperCase()}`);
    }
    return { board, turn: "w", castling: "KQkq", ep: -1, halfmove: 0, fullmove: 1 };
};

const rc = (sq: number) => [Math.floor(sq / 8), sq % 8];
const at = (r: number, c: number) => (r >= 0 && r < 8 && c >= 0 && c < 8 ? r * 8 + c : -1);
const other = (side: Side): Side => (side === "w" ? "b" : "w");

const KNIGHT = [
    [-2, -1],
    [-2, 1],
    [-1, -2],
    [-1, 2],
    [1, -2],
    [1, 2],
    [2, -1],
    [2, 1],
];
const KING = [
    [-1, -1],
    [-1, 0],
    [-1, 1],
    [0, -1],
    [0, 1],
    [1, -1],
    [1, 0],
    [1, 1],
];
const ROOK = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
];
const BISHOP = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
];

export const attacked = (board: Square[], sq: number, by: Side) => {
    const [r, c] = rc(sq);
    const pawnRow = by === "w" ? r + 1 : r - 1;
    for (const dc of [-1, 1]) {
        const s = at(pawnRow, c + dc);
        if (s >= 0 && board[s] === `${by}P`) return true;
    }
    for (const [dr, dc] of KNIGHT) {
        const s = at(r + dr, c + dc);
        if (s >= 0 && board[s] === `${by}N`) return true;
    }
    for (const [dr, dc] of KING) {
        const s = at(r + dr, c + dc);
        if (s >= 0 && board[s] === `${by}K`) return true;
    }
    for (const [dirs, pieces] of [
        [ROOK, ["R", "Q"]],
        [BISHOP, ["B", "Q"]],
    ] as const) {
        for (const [dr, dc] of dirs) {
            for (let k = 1; k < 8; k++) {
                const s = at(r + dr * k, c + dc * k);
                if (s < 0) break;
                const piece = board[s];
                if (!piece) continue;
                if (piece[0] === by && (pieces as readonly string[]).includes(piece[1])) return true;
                break;
            }
        }
    }
    return false;
};

const kingSquare = (board: Square[], side: Side) => board.indexOf(`${side}K`);
export const inCheck = (pos: ChessPosition, side = pos.turn) => attacked(pos.board, kingSquare(pos.board, side), other(side));

const pseudoMoves = (pos: ChessPosition): ChessMove[] => {
    const { board, turn } = pos;
    const moves: ChessMove[] = [];
    const add = (from: number, to: number, extra: Partial<ChessMove> = {}) => moves.push({ from, to, capture: board[to], ...extra });
    for (let sq = 0; sq < 64; sq++) {
        const piece = board[sq];
        if (!piece || piece[0] !== turn) continue;
        const [r, c] = rc(sq);
        const type = piece[1];
        if (type === "P") {
            const dir = turn === "w" ? -1 : 1;
            const startRow = turn === "w" ? 6 : 1;
            const lastRow = turn === "w" ? 0 : 7;
            const push = (to: number, extra: Partial<ChessMove> = {}) => {
                if (rc(to)[0] === lastRow) for (const promotion of ["q", "r", "b", "n"] as const) add(sq, to, { ...extra, promotion });
                else add(sq, to, extra);
            };
            const one = at(r + dir, c);
            if (one >= 0 && !board[one]) {
                push(one);
                const two = at(r + dir * 2, c);
                if (r === startRow && !board[two]) add(sq, two);
            }
            for (const dc of [-1, 1]) {
                const to = at(r + dir, c + dc);
                if (to < 0) continue;
                if (board[to] && board[to]![0] !== turn) push(to);
                else if (to === pos.ep) add(sq, to, { enPassant: true, capture: `${other(turn)}P` });
            }
        } else if (type === "N" || type === "K") {
            for (const [dr, dc] of type === "N" ? KNIGHT : KING) {
                const to = at(r + dr, c + dc);
                if (to >= 0 && (!board[to] || board[to]![0] !== turn)) add(sq, to);
            }
            if (type === "K") {
                const row = turn === "w" ? 7 : 0;
                const enemy = other(turn);
                if (sq === at(row, 4) && !attacked(board, sq, enemy)) {
                    const rights = turn === "w" ? pos.castling.replace(/[kq]/g, "") : pos.castling.replace(/[KQ]/g, "").toUpperCase();
                    if (
                        rights.includes("K") &&
                        !board[at(row, 5)] &&
                        !board[at(row, 6)] &&
                        board[at(row, 7)] === `${turn}R` &&
                        !attacked(board, at(row, 5), enemy) &&
                        !attacked(board, at(row, 6), enemy)
                    )
                        add(sq, at(row, 6), { castle: "k" });
                    if (
                        rights.includes("Q") &&
                        !board[at(row, 3)] &&
                        !board[at(row, 2)] &&
                        !board[at(row, 1)] &&
                        board[at(row, 0)] === `${turn}R` &&
                        !attacked(board, at(row, 3), enemy) &&
                        !attacked(board, at(row, 2), enemy)
                    )
                        add(sq, at(row, 2), { castle: "q" });
                }
            }
        } else {
            const dirs = type === "R" ? ROOK : type === "B" ? BISHOP : [...ROOK, ...BISHOP];
            for (const [dr, dc] of dirs) {
                for (let k = 1; k < 8; k++) {
                    const to = at(r + dr * k, c + dc * k);
                    if (to < 0) break;
                    if (!board[to]) add(sq, to);
                    else {
                        if (board[to]![0] !== turn) add(sq, to);
                        break;
                    }
                }
            }
        }
    }
    return moves;
};

export const applyMove = (pos: ChessPosition, move: ChessMove): ChessPosition => {
    const board = [...pos.board];
    const piece = board[move.from]!;
    const side = pos.turn;
    board[move.to] = move.promotion ? `${side}${move.promotion.toUpperCase()}` : piece;
    board[move.from] = null;
    if (move.enPassant) board[move.to + (side === "w" ? 8 : -8)] = null;
    if (move.castle) {
        const row = side === "w" ? 7 : 0;
        const [rookFrom, rookTo] = move.castle === "k" ? [at(row, 7), at(row, 5)] : [at(row, 0), at(row, 3)];
        board[rookTo] = board[rookFrom];
        board[rookFrom] = null;
    }
    let castling = pos.castling;
    const strip = (chars: string) => {
        for (const char of chars) castling = castling.replace(char, "");
    };
    if (piece[1] === "K") strip(side === "w" ? "KQ" : "kq");
    for (const [sq, right] of [
        [63, "K"],
        [56, "Q"],
        [7, "k"],
        [0, "q"],
    ] as const)
        if (move.from === sq || move.to === sq) strip(right);
    const doublePush = piece[1] === "P" && Math.abs(move.to - move.from) === 16;
    return {
        board,
        turn: other(side),
        castling,
        ep: doublePush ? (move.from + move.to) / 2 : -1,
        halfmove: piece[1] === "P" || move.capture ? 0 : pos.halfmove + 1,
        fullmove: pos.fullmove + (side === "b" ? 1 : 0),
    };
};

export const legalMoves = (pos: ChessPosition) => pseudoMoves(pos).filter((move) => !inCheck(applyMove(pos, move), pos.turn));

export const positionKey = (pos: ChessPosition) => `${pos.board.map((s) => s ?? "-").join("")}${pos.turn}${pos.castling}${pos.ep}`;

export const insufficient = (board: Square[]) => {
    const pieces = board.filter((s): s is string => !!s && s[1] !== "K");
    if (!pieces.length) return true;
    return pieces.length === 1 && (pieces[0][1] === "N" || pieces[0][1] === "B");
};
