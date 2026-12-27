/* SPDX-License-Identifier: AGPL-3.0-only */
import { fail } from "../rooms/engine";

const STEMS = [
    "kurv",
    "geci",
    "fasz",
    "fassz",
    "picsa",
    "pina",
    "koccsog",
    "kocsog",
    "buzi",
    "segg",
    "bassz",
    "baszd",
    "baszo",
    "baszt",
    "baszn",
    "basza",
    "kibasz",
    "elbasz",
    "megbasz",
    "lofasz",
    "szarhazi",
    "szarsag",
    "szaros",
    "nyomoronc",
    "hulyegyerek",
    "fuck",
    "fuk",
    "fck",
    "shit",
    "bitch",
    "cunt",
    "asshole",
    "bastard",
    "slut",
    "whore",
    "nigg",
    "fagg",
    "retard",
    "motherf",
    "dickhead",
    "wank",
];
const WORDS = ["szar", "szarok", "fos", "dick", "dicks", "cock", "cocks", "pussy", "fag", "fags", "twat", "prick"];
const ANYWHERE = ["fuck", "fassz", "kurva", "geci"];
const ALLOWED = ["basszus", "basszgitar", "seggitseg"];

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s", "!": "i" };

const fold = (word: string) =>
    word
        .toLowerCase()
        .replace(/[013457@$!]/g, (char) => LEET[char] ?? char)
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/(.)\1{2,}/g, "$1$1");

export const isProfane = (word: string) => {
    const doubled = fold(word);
    if (ALLOWED.some((ok) => doubled.startsWith(ok))) return false;
    return [doubled, doubled.replace(/(.)\1+/g, "$1")].some(
        (folded) => WORDS.includes(folded) || STEMS.some((stem) => folded.startsWith(stem)) || ANYWHERE.some((part) => folded.includes(part)),
    );
};

export const censor = (text: string) => text.replace(/[\p{L}\p{N}@$!]+/gu, (word) => (isProfane(word) ? "*".repeat([...word].length) : word));

interface Speaker {
    times: number[];
    recent: { text: string; at: number }[];
    mutedUntil: number;
}

const speakers = new Map<string, Speaker>();
const WINDOW = 6_000;
const MAX_IN_WINDOW = 5;
const REPEAT_WINDOW = 20_000;
const MAX_REPEATS = 3;
const MUTE = 15_000;

export const guardChat = (roomId: string, userId: string, text: string) => {
    const now = Date.now();
    if (speakers.size > 5_000) for (const [key, value] of speakers) if (value.times.every((t) => now - t > REPEAT_WINDOW) && value.mutedUntil < now) speakers.delete(key);
    const key = `${roomId}:${userId}`;
    const speaker = speakers.get(key) ?? { times: [], recent: [], mutedUntil: 0 };
    speakers.set(key, speaker);
    if (speaker.mutedUntil > now) fail("chat_muted");
    speaker.times = speaker.times.filter((t) => now - t < WINDOW);
    speaker.recent = speaker.recent.filter((entry) => now - entry.at < REPEAT_WINDOW);
    const normalized = fold(text).replace(/\s+/g, " ").trim();
    const repeats = speaker.recent.filter((entry) => entry.text === normalized).length;
    if (speaker.times.length >= MAX_IN_WINDOW || repeats >= MAX_REPEATS - 1) {
        speaker.mutedUntil = now + MUTE;
        fail("chat_muted");
    }
    speaker.times.push(now);
    speaker.recent.push({ text: normalized, at: now });
};
