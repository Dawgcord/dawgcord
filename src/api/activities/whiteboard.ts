/* SPDX-License-Identifier: AGPL-3.0-only */
import crypto from "node:crypto";
import path from "node:path";
import express, { Request, Response, Router } from "express";
import { LessThan } from "typeorm";
import { ActivityInstance, ActivityInstances, User, WhiteboardBoard, WhiteboardImage } from "@spacebar/database";
import { Snowflake } from "@spacebar/util";
import { ACTIVITY_ASSETS, BuiltinActivity } from "./common";
import { activityDiagnostics, activityPeople, authorizeActivity, shareHandler } from "./session";
import { Person } from "./rooms/engine";

const LIMIT = 40_000;
const MAX_ITEMS = 6_000;
const MAX_BOARD_POINTS = 250_000;
const MAX_STROKE_POINTS = 6_000;
const MAX_BATCH_POINTS = 1_024;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_BOARD_IMAGE_BYTES = 60 * 1024 * 1024;
const MAX_BOARDS_PER_CHANNEL = 50;
const SAVE_DELAY = 2_000;
const EXPIRY = 90 * 24 * 3600 * 1000;
const IMAGE_TYPES = /^image\/(png|jpeg|gif|webp)$/;
const COLOR = /^#[0-9a-f]{6}$/i;
const ID = /^[\w-]{1,40}$/;
const SHAPES = ["rect", "ellipse", "triangle", "diamond", "line", "arrow", "star"];
const FONTS = ["sans", "serif", "mono", "hand"];

type Item = Record<string, unknown> & { id: string; type: string; user_id: string };

interface Viewer {
    res: Response;
    client: string;
    userId: string;
}

interface Session {
    instanceId: string;
    channelId: string;
    board: WhiteboardBoard | null;
    items: Item[];
    points: number;
    viewers: Set<Viewer>;
    people: Person[];
    saveTimer: ReturnType<typeof setTimeout> | null;
    persisted: boolean;
    loading: Promise<void> | null;
}

const sessions = new Map<string, Session>();

const send = (res: Response, event: string, data: unknown) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

const broadcast = (session: Session, event: string, data: unknown, exceptClient?: string) => {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const viewer of session.viewers) if (viewer.client !== exceptClient) viewer.res.write(payload);
};

const clamp = (value: unknown, min: number, max: number, fallback: number) =>
    typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
const round = (value: number) => Math.round(value * 10) / 10;
const text = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\r\n?/g, "\n").slice(0, max) : "");

const boardSummary = (board: WhiteboardBoard) => ({
    id: board.id,
    name: board.name,
    creator_id: board.creator_id ?? null,
    updated_at: board.updated_at,
    created_at: board.created_at,
});

const countPoints = (items: Item[]) => items.reduce((sum, item) => sum + (item.type === "stroke" ? (item.points as number[]).length / 2 : 0), 0);

export function sanitizeItem(raw: unknown, userId: string): Item | null {
    if (!raw || typeof raw !== "object") return null;
    const input = raw as Record<string, unknown>;
    if (typeof input.id !== "string" || !ID.test(input.id)) return null;
    const base = {
        id: input.id,
        user_id: userId,
        x: round(clamp(input.x, -LIMIT, LIMIT, 0)),
        y: round(clamp(input.y, -LIMIT, LIMIT, 0)),
        rotation: round(clamp(input.rotation, -360, 360, 0)),
    };
    const box = { w: round(clamp(input.w, 1, LIMIT, 100)), h: round(clamp(input.h, 1, LIMIT, 100)) };
    const color = typeof input.color === "string" && COLOR.test(input.color) ? input.color.toLowerCase() : "#1e1f22";
    switch (input.type) {
        case "stroke": {
            if (!Array.isArray(input.points) || input.points.length % 2 || input.points.length > MAX_STROKE_POINTS * 2) return null;
            if (!input.points.every((value) => typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= LIMIT)) return null;
            return {
                ...base,
                type: "stroke",
                color,
                size: clamp(input.size, 1, 120, 6),
                opacity: clamp(input.opacity, 0.1, 1, 1),
                scale: clamp(input.scale, 0.05, 40, 1),
                points: (input.points as number[]).map(round),
            };
        }
        case "shape":
            return {
                ...base,
                ...box,
                type: "shape",
                shape: SHAPES.includes(input.shape as string) ? input.shape : "rect",
                color,
                size: clamp(input.size, 1, 60, 4),
                fill: input.fill === true,
                flipX: input.flipX === true,
                flipY: input.flipY === true,
            };
        case "text":
            return {
                ...base,
                ...box,
                type: "text",
                color,
                text: text(input.text, 4000),
                fontSize: clamp(input.fontSize, 8, 400, 32),
                font: FONTS.includes(input.font as string) ? input.font : "sans",
                align: ["left", "center", "right"].includes(input.align as string) ? input.align : "left",
                bold: input.bold === true,
            };
        case "note":
            return { ...base, ...box, type: "note", color, text: text(input.text, 1000), font: FONTS.includes(input.font as string) ? input.font : "hand" };
        case "image":
            if (typeof input.image !== "string" || !/^[a-f0-9]{24}$/.test(input.image)) return null;
            return { ...base, ...box, type: "image", image: input.image };
        case "sticker":
            return { ...base, ...box, type: "sticker", emoji: text(input.emoji, 16) || "⭐" };
        default:
            return null;
    }
}

const loadSession = async (instanceId: string) => {
    let session = sessions.get(instanceId);
    if (session) {
        await session.loading;
        return session;
    }
    const instance = await ActivityInstance.findOne({ where: { id: instanceId }, select: { id: true, channel_id: true } });
    if (!instance) return null;
    session = sessions.get(instanceId);
    if (session) {
        await session.loading;
        return session;
    }
    const created: Session = {
        instanceId,
        channelId: instance.channel_id,
        board: null,
        items: [],
        points: 0,
        viewers: new Set(),
        people: [],
        saveTimer: null,
        persisted: false,
        loading: null,
    };
    sessions.set(instanceId, created);
    created.loading = (async () => {
        const latest = await WhiteboardBoard.findOne({ where: { channel_id: instance.channel_id }, order: { updated_at: "DESC" } });
        openBoard(created, latest ?? newBoard(instance.channel_id, null, "Board 1"), !!latest);
        created.people = await activityPeople(instanceId);
    })();
    await created.loading;
    created.loading = null;
    return created;
};

const newBoard = (channelId: string, creatorId: string | null, name: string) =>
    WhiteboardBoard.create({ id: Snowflake.generate(), channel_id: channelId, creator_id: creatorId, name, items: [], size: 0, created_at: new Date(), updated_at: new Date() });

const openBoard = (session: Session, board: WhiteboardBoard, persisted: boolean) => {
    session.board = board;
    session.items = ((board.items ?? []) as Item[]).filter((item) => item && typeof item === "object" && typeof item.id === "string");
    session.points = countPoints(session.items);
    session.persisted = persisted;
};

const save = async (session: Session) => {
    if (session.saveTimer) clearTimeout(session.saveTimer);
    session.saveTimer = null;
    const board = session.board;
    if (!board) return;
    const items = session.items;
    const size = Buffer.byteLength(JSON.stringify(items));
    board.updated_at = new Date();
    if (!session.persisted) {
        await WhiteboardBoard.insert({ ...board, items, size } as never);
        session.persisted = true;
    } else await WhiteboardBoard.update({ id: board.id }, { items, size, updated_at: board.updated_at, name: board.name });
};

const changed = (session: Session) => {
    if (session.saveTimer) return;
    session.saveTimer = setTimeout(() => save(session).catch((error) => console.error("[Whiteboard] Saving a board failed:", error)), SAVE_DELAY);
    session.saveTimer.unref?.();
};

const assignCreator = (session: Session, userId: string) => {
    if (session.board && !session.persisted && !session.board.creator_id) session.board.creator_id = userId;
};

const boardPayload = (session: Session) => ({ board: session.board ? boardSummary(session.board) : null, items: session.items });

ActivityInstances.onChange((instance, participants) => {
    const session = sessions.get(instance.id);
    if (!session) return;
    if (participants.length) {
        void activityPeople(instance.id).then((people) => {
            session.people = people;
            broadcast(session, "people", people);
        });
        return;
    }
    broadcast(session, "ended", {});
    for (const viewer of session.viewers) viewer.res.end();
    sessions.delete(instance.id);
    if (session.saveTimer) void save(session).catch((error) => console.error("[Whiteboard] Saving a board failed:", error));
});

const sessionOf = (res: Response) => res.locals.session as Session;
const localsOf = (res: Response) => res.locals as { userId: string; client: string; instanceId: string };

const withSession = async (req: Request, res: Response, next: () => void) => {
    const session = await loadSession(localsOf(res).instanceId);
    if (!session) return res.status(404).json({ message: "Unknown activity instance" });
    res.locals.session = session;
    next();
};

const api = Router({ mergeParams: true });
const json = express.json({ limit: "512kb" });
const guard = [authorizeActivity, withSession];

api.get("/instances/:instance_id/events", ...guard, (req: Request, res: Response) => {
    const session = sessionOf(res);
    const { userId, client } = localsOf(res);
    res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" });
    res.flushHeaders();
    const viewer = { res, client, userId };
    session.viewers.add(viewer);
    send(res, "hello", { you: userId, people: session.people, ...boardPayload(session) });
    const keepAlive = setInterval(() => res.write(": keep-alive\n\n"), 20_000);
    req.on("close", () => {
        clearInterval(keepAlive);
        session.viewers.delete(viewer);
        broadcast(session, "cursor", { user_id: userId, x: null, y: null });
    });
});

api.post("/instances/:instance_id/points", json, ...guard, (req: Request, res: Response) => {
    const session = sessionOf(res);
    const { userId, client } = localsOf(res);
    const { id, color, size, opacity, points } = req.body ?? {};
    if (typeof id !== "string" || !ID.test(id) || typeof color !== "string" || !COLOR.test(color)) return res.sendStatus(400);
    if (typeof size !== "number" || size < 1 || size > 120) return res.sendStatus(400);
    if (!Array.isArray(points) || !points.length || points.length % 2 || points.length > MAX_BATCH_POINTS * 2) return res.sendStatus(400);
    if (!points.every((value) => typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= LIMIT)) return res.sendStatus(400);
    let stroke = session.items.findLast((item) => item.id === id);
    if (stroke && (stroke.user_id !== userId || stroke.type !== "stroke")) return res.sendStatus(409);
    if (!stroke) {
        if (session.items.length >= MAX_ITEMS) return res.status(413).json({ message: "board_full" });
        stroke = sanitizeItem({ id, type: "stroke", color, size, opacity, points: [] }, userId)!;
        session.items.push(stroke);
        assignCreator(session, userId);
    }
    const strokePoints = stroke.points as number[];
    if (strokePoints.length + points.length > MAX_STROKE_POINTS * 2 || session.points + points.length / 2 > MAX_BOARD_POINTS)
        return res.status(413).json({ message: "board_full" });
    const rounded = points.map(round);
    strokePoints.push(...rounded);
    session.points += rounded.length / 2;
    broadcast(session, "points", { id, user_id: userId, color: stroke.color, size: stroke.size, opacity: stroke.opacity, points: rounded }, client);
    changed(session);
    res.sendStatus(204);
});

api.post("/instances/:instance_id/items", json, ...guard, (req: Request, res: Response) => {
    const session = sessionOf(res);
    const { userId, client } = localsOf(res);
    const list = Array.isArray(req.body?.items) ? req.body.items : [];
    if (!list.length || list.length > 200) return res.sendStatus(400);
    const added: Item[] = [];
    for (const raw of list) {
        const item = sanitizeItem(raw, userId);
        if (!item) return res.sendStatus(400);
        if (session.items.some((existing) => existing.id === item.id)) continue;
        if (session.items.length + added.length >= MAX_ITEMS) return res.status(413).json({ message: "board_full" });
        if (typeof raw.user_id === "string" && /^\d{1,21}$/.test(raw.user_id) && raw.restore === true) item.user_id = raw.user_id;
        added.push(item);
    }
    const addedPoints = countPoints(added);
    if (session.points + addedPoints > MAX_BOARD_POINTS) return res.status(413).json({ message: "board_full" });
    const index = typeof req.body?.index === "number" ? Math.max(0, Math.min(session.items.length, Math.floor(req.body.index))) : session.items.length;
    session.items.splice(index, 0, ...added);
    session.points += addedPoints;
    assignCreator(session, userId);
    if (added.length) broadcast(session, "add", { items: added, index }, client);
    changed(session);
    res.sendStatus(204);
});

api.post("/instances/:instance_id/items/update", json, ...guard, (req: Request, res: Response) => {
    const session = sessionOf(res);
    const { userId, client } = localsOf(res);
    const updates = Array.isArray(req.body?.updates) ? req.body.updates : [];
    if (!updates.length || updates.length > 500) return res.sendStatus(400);
    const applied: Item[] = [];
    for (const update of updates) {
        const index = session.items.findIndex((item) => item.id === update?.id);
        if (index === -1) continue;
        const current = session.items[index];
        const patch = { ...(update.patch ?? {}) } as Record<string, unknown>;
        if (("text" in patch || "font" in patch || "fontSize" in patch) && current.user_id !== userId && (current.type === "text" || current.type === "note")) delete patch.text;
        delete patch.points;
        const next = sanitizeItem({ ...current, ...patch, id: current.id, type: current.type }, current.user_id);
        if (!next) continue;
        session.items[index] = next;
        applied.push(next);
    }
    if (applied.length) broadcast(session, "update", { items: applied }, client);
    changed(session);
    res.sendStatus(204);
});

api.post("/instances/:instance_id/items/delete", json, ...guard, (req: Request, res: Response) => {
    const session = sessionOf(res);
    const { client } = localsOf(res);
    const ids = new Set(Array.isArray(req.body?.ids) ? req.body.ids.filter((id: unknown) => typeof id === "string").slice(0, 2000) : []);
    const removed = session.items.filter((item) => ids.has(item.id));
    session.items = session.items.filter((item) => !ids.has(item.id));
    session.points -= countPoints(removed);
    if (removed.length) broadcast(session, "delete", { ids: removed.map((item) => item.id) }, client);
    changed(session);
    res.sendStatus(204);
});

api.post("/instances/:instance_id/items/order", json, ...guard, (req: Request, res: Response) => {
    const session = sessionOf(res);
    const ids = new Set(Array.isArray(req.body?.ids) ? req.body.ids : []);
    const moving = session.items.filter((item) => ids.has(item.id));
    const rest = session.items.filter((item) => !ids.has(item.id));
    session.items = req.body?.to === "back" ? [...moving, ...rest] : [...rest, ...moving];
    broadcast(session, "order", { ids: session.items.map((item) => item.id) });
    changed(session);
    res.sendStatus(204);
});

api.post("/instances/:instance_id/clear", ...guard, (req: Request, res: Response) => {
    const session = sessionOf(res);
    const { userId } = localsOf(res);
    session.items = [];
    session.points = 0;
    broadcast(session, "clear", { user_id: userId });
    changed(session);
    res.sendStatus(204);
});

api.post("/instances/:instance_id/cursor", json, ...guard, (req: Request, res: Response) => {
    const session = sessionOf(res);
    const { userId, client } = localsOf(res);
    const { x, y, tool } = req.body ?? {};
    const visible = typeof x === "number" && typeof y === "number" && Math.abs(x) <= LIMIT && Math.abs(y) <= LIMIT;
    broadcast(session, "cursor", { user_id: userId, x: visible ? x : null, y: visible ? y : null, tool: typeof tool === "string" ? tool.slice(0, 16) : null }, client);
    res.sendStatus(204);
});

api.get("/instances/:instance_id/boards", ...guard, async (req: Request, res: Response) => {
    const session = sessionOf(res);
    const boards = await WhiteboardBoard.find({
        where: { channel_id: session.channelId },
        select: { id: true, name: true, creator_id: true, updated_at: true, created_at: true },
        order: { updated_at: "DESC" },
        take: MAX_BOARDS_PER_CHANNEL,
    });
    const list = boards.map(boardSummary);
    if (session.board && !session.persisted) list.unshift(boardSummary(session.board));
    const creatorIds = [...new Set(list.map((b) => b.creator_id).filter(Boolean))] as string[];
    const creators = creatorIds.length ? await User.find({ where: creatorIds.map((id) => ({ id })), select: { id: true, username: true, global_name: true } }) : [];
    res.json({
        current: session.board?.id ?? null,
        boards: list.map((board) => ({
            ...board,
            creator_name: creators.find((c) => c.id === board.creator_id)?.global_name || creators.find((c) => c.id === board.creator_id)?.username || null,
        })),
    });
});

const switchTo = async (session: Session, board: WhiteboardBoard, persisted: boolean) => {
    if (session.saveTimer || (!session.persisted && session.items.length)) await save(session);
    openBoard(session, board, persisted);
    broadcast(session, "board", boardPayload(session));
};

api.post("/instances/:instance_id/boards", json, ...guard, async (req: Request, res: Response) => {
    const session = sessionOf(res);
    const { userId } = localsOf(res);
    const count = await WhiteboardBoard.count({ where: { channel_id: session.channelId } });
    if (count >= MAX_BOARDS_PER_CHANNEL) return res.status(400).json({ message: "too_many_boards" });
    const name = text(req.body?.name, 100).trim() || `Board ${count + 1}`;
    const board = newBoard(session.channelId, userId, name);
    if (session.board && !session.persisted && !session.items.length) session.board = null;
    await switchTo(session, board, false);
    await save(session);
    res.status(201).json(boardSummary(board));
});

api.post("/instances/:instance_id/boards/:board_id/open", ...guard, async (req: Request, res: Response) => {
    const session = sessionOf(res);
    if (session.board?.id === req.params.board_id) return res.sendStatus(204);
    const board = await WhiteboardBoard.findOne({ where: { id: req.params.board_id as string, channel_id: session.channelId } });
    if (!board) return res.status(404).json({ message: "Unknown board" });
    await switchTo(session, board, true);
    res.sendStatus(204);
});

api.patch("/instances/:instance_id/boards/:board_id", json, ...guard, async (req: Request, res: Response) => {
    const session = sessionOf(res);
    const name = text(req.body?.name, 100).trim();
    if (!name) return res.sendStatus(400);
    if (session.board?.id === req.params.board_id) {
        session.board.name = name;
        if (session.persisted) await WhiteboardBoard.update({ id: session.board.id }, { name });
        broadcast(session, "rename", { id: session.board.id, name });
        return res.sendStatus(204);
    }
    const result = await WhiteboardBoard.update({ id: req.params.board_id as string, channel_id: session.channelId }, { name });
    res.sendStatus(result.affected ? 204 : 404);
});

api.delete("/instances/:instance_id/boards/:board_id", ...guard, async (req: Request, res: Response) => {
    const session = sessionOf(res);
    const { userId } = localsOf(res);
    const id = req.params.board_id as string;
    const board = session.board?.id === id ? session.board : await WhiteboardBoard.findOne({ where: { id, channel_id: session.channelId } });
    if (!board) return res.status(404).json({ message: "Unknown board" });
    if (board.creator_id && board.creator_id !== userId) return res.status(403).json({ message: "only_creator" });
    await WhiteboardBoard.delete({ id, channel_id: session.channelId });
    if (session.board?.id === id) {
        if (session.saveTimer) clearTimeout(session.saveTimer);
        session.saveTimer = null;
        const latest = await WhiteboardBoard.findOne({ where: { channel_id: session.channelId }, order: { updated_at: "DESC" } });
        openBoard(session, latest ?? newBoard(session.channelId, null, "Board 1"), !!latest);
        broadcast(session, "board", boardPayload(session));
    }
    res.sendStatus(204);
});

api.post("/instances/:instance_id/images", ...guard, express.raw({ type: () => true, limit: MAX_IMAGE_BYTES }), async (req: Request, res: Response) => {
    const session = sessionOf(res);
    const { userId } = localsOf(res);
    const type = String(req.get("content-type") ?? "")
        .split(";")[0]
        .trim()
        .toLowerCase();
    if (!IMAGE_TYPES.test(type)) return res.status(415).json({ message: "unsupported_image" });
    if (!Buffer.isBuffer(req.body) || !req.body.length) return res.sendStatus(400);
    if (!session.board) return res.sendStatus(409);
    if (!session.persisted) await save(session);
    const used = Number(
        (await WhiteboardImage.createQueryBuilder("image").select("COALESCE(SUM(image.size), 0)", "total").where("image.board_id = :id", { id: session.board.id }).getRawOne())
            ?.total ?? 0,
    );
    if (used + req.body.length > MAX_BOARD_IMAGE_BYTES) return res.status(413).json({ message: "board_full" });
    const id = crypto.randomBytes(12).toString("hex");
    await WhiteboardImage.insert({ id, board_id: session.board.id, user_id: userId, content_type: type, data: req.body, size: req.body.length, created_at: new Date() });
    res.status(201).json({ id });
});

api.get("/instances/:instance_id/images/:image_id", ...guard, async (req: Request, res: Response) => {
    const session = sessionOf(res);
    const image = await WhiteboardImage.findOne({ where: { id: req.params.image_id as string }, relations: { board: true } });
    if (!image || image.board?.channel_id !== session.channelId) return res.sendStatus(404);
    res.set({ "Content-Type": image.content_type, "Cache-Control": "private, max-age=604800, immutable", "X-Content-Type-Options": "nosniff" });
    res.send(image.data);
});

api.post("/instances/:instance_id/share", authorizeActivity, express.raw({ type: () => true, limit: "12mb" }), shareHandler("whiteboard.png"));
api.post("/instances/:instance_id/diagnostics", json, authorizeActivity, activityDiagnostics("Whiteboard"));

export async function expireWhiteboards() {
    await WhiteboardBoard.delete({ updated_at: LessThan(new Date(Date.now() - EXPIRY)) });
}

const router = Router();
router.use("/api", api);
const staticOptions = { index: "index.html", maxAge: 0, setHeaders: (res: Response) => res.set("Cache-Control", "no-cache") };
router.use("/_shared", express.static(path.join(ACTIVITY_ASSETS, "_shared"), staticOptions));
router.use(express.static(path.join(ACTIVITY_ASSETS, "whiteboard"), staticOptions));

export const whiteboard: BuiltinActivity = {
    key: "whiteboard",
    name: "Whiteboard",
    description: "Draw, write, add sticky notes, shapes and images on shared boards. Boards are saved per channel and anyone in the call can join in.",
    tags: ["drawing", "creative", "productivity"],
    shelfRank: 2,
    icon: "icon.png",
    assets: [
        { name: "embedded_cover", file: "cover.png" },
        { name: "embedded_background", file: "cover.png" },
    ],
    router,
};
