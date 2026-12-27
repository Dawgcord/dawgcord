/* SPDX-License-Identifier: AGPL-3.0-only */
import type { GameModule } from "../rooms/engine";
import { blackjackGame } from "./blackjack";
import { battleshipRules, checkersRules, chessRules, connectFourRules, gomokuRules, reversiRules } from "./boardRules";
import { colorClashGame } from "./colorClash";
import { drawGuessGame } from "./drawGuess";
import { jigsawGame } from "./jigsaw";
import { memoryGame, minesweeperGame } from "./party";
import { tableGame } from "./table";
import { telephoneGame } from "./telephone";
import { watchTogetherGame } from "./watchTogether";

export interface RoomCatalogEntry {
    key: string;
    name: string;
    description: string;
    tags: string[];
    shelfRank: number;
    game: GameModule<never>;
    meta?: Record<string, unknown>;
}

const entry = <S>(value: Omit<RoomCatalogEntry, "game"> & { game: GameModule<S> }) => value as unknown as RoomCatalogEntry;

export const ROOM_CATALOG: RoomCatalogEntry[] = [
    entry({
        key: "watch-together",
        name: "Watch Together",
        description: "Watch YouTube videos together in sync. Build a shared queue, skip, seek and pause for everyone.",
        tags: ["video", "youtube", "social"],
        shelfRank: 1,
        game: watchTogetherGame,
    }),
    entry({
        key: "telephone",
        name: "Doodle Telephone",
        description: "Write a sentence, draw what someone else wrote, describe what they drew. The album at the end shows how far it drifted.",
        tags: ["party", "drawing", "game"],
        shelfRank: 3,
        game: telephoneGame,
    }),
    entry({
        key: "draw-guess",
        name: "Draw & Guess",
        description: "Take turns drawing a secret word while everyone races to guess it in the chat. Fast guesses score more.",
        tags: ["party", "drawing", "game"],
        shelfRank: 4,
        game: drawGuessGame,
    }),
    entry({
        key: "color-clash",
        name: "Color Clash",
        description: "The classic shedding card game for 2 to 10 players. Match colors and numbers, stack draw cards and call your last card.",
        tags: ["cards", "party", "game"],
        shelfRank: 5,
        game: colorClashGame,
    }),
    entry({
        key: "jigsaw",
        name: "Jigsaw Puzzle",
        description: "Build a jigsaw puzzle together from a built-in picture or one of your own images, from 12 to 300 pieces.",
        tags: ["puzzle", "relaxing", "co-op"],
        shelfRank: 6,
        game: jigsawGame,
    }),
    entry({
        key: "chess",
        name: "Chess",
        description: "Full chess with castling, en passant, promotion and draw rules. Two players sit down, everyone else watches.",
        tags: ["board", "strategy", "2 players"],
        shelfRank: 7,
        game: tableGame(chessRules),
        meta: { board: "chess" },
    }),
    entry({
        key: "blackjack",
        name: "Blackjack",
        description: "Up to 7 players against the dealer with play chips. Hit, stand, double down and split.",
        tags: ["cards", "casino", "game"],
        shelfRank: 8,
        game: blackjackGame,
    }),
    entry({
        key: "battleship",
        name: "Battleship",
        description: "Hide your fleet, then take turns firing at your opponent's grid. A hit earns another shot.",
        tags: ["board", "2 players", "game"],
        shelfRank: 9,
        game: tableGame(battleshipRules),
    }),
    entry({
        key: "five-in-a-row",
        name: "Five in a Row",
        description: "Place stones on a 15 by 15 board. The first to line up five in any direction wins.",
        tags: ["board", "2 players", "game"],
        shelfRank: 10,
        game: tableGame(gomokuRules),
        meta: { board: "gomoku" },
    }),
    entry({
        key: "connect-four",
        name: "Connect Four",
        description: "Drop discs into the grid and connect four of your color before your opponent does.",
        tags: ["board", "2 players", "game"],
        shelfRank: 11,
        game: tableGame(connectFourRules),
        meta: { board: "connect4" },
    }),
    entry({
        key: "checkers",
        name: "Checkers",
        description: "Classic draughts on an 8 by 8 board with forced captures, multi-jumps and kings.",
        tags: ["board", "2 players", "game"],
        shelfRank: 12,
        game: tableGame(checkersRules),
        meta: { board: "checkers" },
    }),
    entry({
        key: "reversi",
        name: "Reversi",
        description: "Outflank your opponent's discs to flip them to your color. Most discs at the end wins.",
        tags: ["board", "2 players", "game"],
        shelfRank: 13,
        game: tableGame(reversiRules),
        meta: { board: "reversi" },
    }),
    entry({
        key: "memory",
        name: "Memory Match",
        description: "Take turns flipping two cards to find matching pairs. Every match earns another turn.",
        tags: ["party", "casual", "game"],
        shelfRank: 14,
        game: memoryGame,
    }),
    entry({
        key: "minesweeper",
        name: "Co-op Minesweeper",
        description: "Clear the minefield together. Anyone can reveal or flag, and one wrong click ends it for everyone.",
        tags: ["puzzle", "co-op", "game"],
        shelfRank: 15,
        game: minesweeperGame,
    }),
];
