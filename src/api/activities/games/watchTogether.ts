/* SPDX-License-Identifier: AGPL-3.0-only */
import crypto from "node:crypto";
import { fail, GameModule, RoomContext } from "../rooms/engine";
import { hostOf, requirePresent, str } from "./util";

interface Video {
    key: string;
    kind: "youtube" | "file";
    id: string;
    title: string;
    by: string;
    duration: number;
}

interface WatchState {
    host: string | null;
    hostOnly: boolean;
    queue: Video[];
    current: Video | null;
    playing: boolean;
    position: number;
    at: number;
    rate: number;
    history: Video[];
    skipVotes: string[];
    log: { by: string; what: string; title: string; at: number }[];
}

const MAX_QUEUE = 200;

export const parseVideo = (input: string): Pick<Video, "kind" | "id"> | null => {
    const value = input.trim();
    if (/^[\w-]{11}$/.test(value)) return { kind: "youtube", id: value };
    let url: URL;
    try {
        url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    } catch {
        return null;
    }
    const host = url.hostname.replace(/^(www|m|music)\./, "");
    if (host === "youtu.be") {
        const id = url.pathname.slice(1, 12);
        return /^[\w-]{11}$/.test(id) ? { kind: "youtube", id } : null;
    }
    if (host === "youtube.com" || host === "youtube-nocookie.com") {
        const v = url.searchParams.get("v");
        if (v && /^[\w-]{11}$/.test(v)) return { kind: "youtube", id: v };
        const match = /^\/(?:embed|shorts|live|v)\/([\w-]{11})/.exec(url.pathname);
        return match ? { kind: "youtube", id: match[1] } : null;
    }
    if (url.protocol === "https:" && /\.(mp4|webm|ogv|m4v|mov)$/i.test(url.pathname) && url.href.length <= 1000) return { kind: "file", id: url.href };
    return null;
};

const startOffset = (input: string) => {
    try {
        const url = new URL(/^https?:\/\//i.test(input.trim()) ? input.trim() : `https://${input.trim()}`);
        const t = url.searchParams.get("t") ?? url.searchParams.get("start") ?? "";
        const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(t);
        if (!t || !match) return 0;
        return Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
    } catch {
        return 0;
    }
};

const positionAt = (state: WatchState, now = Date.now()) => (state.playing ? state.position + ((now - state.at) / 1000) * state.rate : state.position);

const setPosition = (state: WatchState, position: number, playing: boolean) => {
    state.position = Math.max(0, position);
    state.playing = playing;
    state.at = Date.now();
};

const log = (state: WatchState, by: string, what: string, title = "") => {
    state.log.push({ by, what, title, at: Date.now() });
    if (state.log.length > 30) state.log.shift();
};

const advance = (state: WatchState, by: string | null) => {
    if (state.current) {
        state.history.unshift(state.current);
        state.history.length = Math.min(state.history.length, 30);
    }
    state.current = state.queue.shift() ?? null;
    state.skipVotes = [];
    setPosition(state, 0, !!state.current);
    if (by && state.current) log(state, by, "next", state.current.title);
};

const canControl = (ctx: RoomContext<WatchState>, userId: string) => !ctx.state.hostOnly || hostOf(ctx.people, ctx.state.host) === userId;

const position = (value: unknown) => {
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 24 * 3600) fail("invalid_action");
    return value as number;
};

export const watchTogetherGame: GameModule<WatchState> = {
    actionsPerSecond: 10,
    create: () => ({
        host: null,
        hostOnly: false,
        queue: [],
        current: null,
        playing: false,
        position: 0,
        at: Date.now(),
        rate: 1,
        history: [],
        skipVotes: [],
        log: [],
    }),
    view: (state, _userId, people) => ({ ...state, host: hostOf(people, state.host), expected: positionAt(state), log: state.log.slice(-15) }),
    peopleChanged(ctx) {
        ctx.state.host = hostOf(ctx.people, ctx.state.host);
        ctx.state.skipVotes = ctx.state.skipVotes.filter((id) => ctx.people.some((p) => p.id === id));
    },
    action(ctx, userId, action) {
        requirePresent(ctx.people, userId);
        const state = ctx.state;
        state.host = hostOf(ctx.people, state.host);
        const control = () => {
            if (!canControl(ctx, userId)) fail("host_controls_only");
        };
        switch (action.type) {
            case "add": {
                const input = str(action.url, 1000);
                const parsed = parseVideo(input);
                if (!parsed) fail("bad_link");
                if (state.queue.length >= MAX_QUEUE) fail("queue_full");
                const video: Video = { key: crypto.randomBytes(6).toString("hex"), ...parsed!, title: str(action.title, 200), by: userId, duration: 0 };
                if (action.next === true && canControl(ctx, userId)) state.queue.unshift(video);
                else state.queue.push(video);
                log(state, userId, "add", video.title);
                if (!state.current) {
                    advance(state, null);
                    setPosition(state, startOffset(input), true);
                }
                return;
            }
            case "meta": {
                const key = str(action.key, 20);
                const video = state.current?.key === key ? state.current : state.queue.find((v) => v.key === key);
                if (!video) return "quiet";
                if (!video.title) video.title = str(action.title, 200);
                if (!video.duration && typeof action.duration === "number" && action.duration > 0 && action.duration < 48 * 3600) video.duration = action.duration;
                for (const entry of state.log) if (!entry.title && video.title) entry.title = video.title;
                return;
            }
            case "play":
                control();
                setPosition(state, position(action.position), true);
                log(state, userId, "play");
                return;
            case "pause":
                control();
                setPosition(state, position(action.position), false);
                log(state, userId, "pause");
                return;
            case "seek":
                control();
                setPosition(state, position(action.position), state.playing);
                log(state, userId, "seek");
                return;
            case "rate": {
                control();
                const rate = [0.5, 0.75, 1, 1.25, 1.5, 2].includes(action.rate as number) ? (action.rate as number) : 1;
                setPosition(state, positionAt(state), state.playing);
                state.rate = rate;
                return;
            }
            case "next":
                control();
                advance(state, userId);
                return;
            case "vote_skip": {
                if (!state.current) return;
                if (!state.skipVotes.includes(userId)) state.skipVotes.push(userId);
                if (state.skipVotes.length * 2 > ctx.people.length) advance(state, userId);
                return;
            }
            case "ended": {
                const playing = state.current;
                if (!playing || playing.key !== action.key) return "quiet";
                if (playing.duration && positionAt(state) < playing.duration - 5) return "quiet";
                advance(state, null);
                return;
            }
            case "replay": {
                control();
                const key = str(action.key, 20);
                const video = state.history.find((v) => v.key === key);
                if (!video) fail("invalid_action");
                if (state.queue.length >= MAX_QUEUE) fail("queue_full");
                state.queue.push({ ...video!, key: crypto.randomBytes(6).toString("hex"), by: userId });
                if (!state.current) advance(state, null);
                return;
            }
            case "play_now": {
                control();
                const index = state.queue.findIndex((v) => v.key === action.key);
                if (index === -1) fail("invalid_action");
                const [video] = state.queue.splice(index, 1);
                state.queue.unshift(video);
                advance(state, userId);
                return;
            }
            case "remove": {
                const video = state.queue.find((v) => v.key === action.key);
                if (!video) return;
                if (video.by !== userId) control();
                state.queue = state.queue.filter((v) => v !== video);
                return;
            }
            case "move": {
                control();
                const from = state.queue.findIndex((v) => v.key === action.key);
                if (from === -1) fail("invalid_action");
                const to = Math.max(0, Math.min(state.queue.length - 1, Number(action.to) | 0));
                const [video] = state.queue.splice(from, 1);
                state.queue.splice(to, 0, video);
                return;
            }
            case "shuffle":
                control();
                for (let i = state.queue.length - 1; i > 0; i--) {
                    const j = crypto.randomInt(i + 1);
                    [state.queue[i], state.queue[j]] = [state.queue[j], state.queue[i]];
                }
                return;
            case "clear":
                control();
                state.queue = [];
                return;
            case "host_only":
                if (hostOf(ctx.people, state.host) !== userId) fail("host_only");
                state.hostOnly = action.value === true;
                return;
            case "give_host": {
                if (hostOf(ctx.people, state.host) !== userId) fail("host_only");
                if (!ctx.people.some((p) => p.id === action.user_id)) fail("invalid_action");
                state.host = action.user_id as string;
                return;
            }
            default:
                fail("invalid_action");
        }
    },
};
