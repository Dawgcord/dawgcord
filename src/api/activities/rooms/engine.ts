/* SPDX-License-Identifier: AGPL-3.0-only */
import crypto from "node:crypto";
import express, { NextFunction, Request, RequestHandler, Response, Router } from "express";

export interface Person {
    id: string;
    name: string;
    avatar: string;
}

export class ActionError extends Error {}

export const fail = (message: string): never => {
    throw new ActionError(message);
};

export interface StoredBlob {
    type: string;
    data: Buffer;
}

export interface RoomContext<S> {
    readonly id: string;
    state: S;
    readonly people: Person[];
    emit(event: string, data: unknown, exceptClient?: string): void;
    emitTo(userId: string, event: string, data: unknown): void;
    timer(name: string, ms: number, run: (ctx: RoomContext<S>) => void): void;
    clearTimer(name: string): void;
    hasBlob(id: string): boolean;
    dropBlob(id: string): void;
    changed(): void;
}

export interface GameModule<S> {
    create(): S;
    view(state: S, userId: string, people: Person[]): unknown;
    action(ctx: RoomContext<S>, userId: string, action: Record<string, unknown>, client: string): void | "quiet";
    peopleChanged?(ctx: RoomContext<S>, joined: string[], left: string[]): void;
    uploads?: { maxBytes: number; maxTotalBytes: number; types: RegExp };
    actionsPerSecond?: number;
}

interface Viewer {
    res: Response;
    client: string;
    userId: string;
}

interface Room<S> {
    id: string;
    state: S;
    people: Person[];
    viewers: Set<Viewer>;
    timers: Map<string, ReturnType<typeof setTimeout>>;
    blobs: Map<string, StoredBlob>;
    blobBytes: number;
    pending: boolean;
    version: number;
    rates: Map<string, { tokens: number; at: number }>;
    ctx: RoomContext<S>;
}

export interface RoomLocals {
    userId: string;
    instanceId: string;
    client: string;
}

export interface RoomRouterOptions<S> {
    game: GameModule<S>;
    authorize: RequestHandler;
    people: (instanceId: string) => Promise<Person[]>;
    staticDir: string;
    sharedDir: string;
    meta?: Record<string, unknown>;
    diagnostics?: RequestHandler;
    share?: RequestHandler;
}

export const sse = (res: Response, event: string, data: unknown) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

export function createRoomEngine<S>(options: RoomRouterOptions<S>) {
    const { game } = options;
    const rooms = new Map<string, Room<S>>();

    const broadcast = (room: Room<S>) => {
        room.pending = false;
        room.version++;
        const views = new Map<string, string>();
        for (const viewer of room.viewers) {
            let payload = views.get(viewer.userId);
            if (payload === undefined) {
                payload = `event: state\ndata: ${JSON.stringify({ v: room.version, now: Date.now(), state: game.view(room.state, viewer.userId, room.people), people: room.people })}\n\n`;
                views.set(viewer.userId, payload);
            }
            viewer.res.write(payload);
        }
    };

    const schedule = (room: Room<S>) => {
        if (room.pending) return;
        room.pending = true;
        setImmediate(() => rooms.get(room.id) === room && broadcast(room));
    };

    const roomFor = (id: string) => {
        let room = rooms.get(id);
        if (room) return room;
        const created = {
            id,
            state: game.create(),
            people: [],
            viewers: new Set(),
            timers: new Map(),
            blobs: new Map(),
            blobBytes: 0,
            pending: false,
            version: 0,
            rates: new Map(),
        } as unknown as Room<S>;
        created.ctx = {
            id,
            get state() {
                return created.state;
            },
            set state(value: S) {
                created.state = value;
            },
            get people() {
                return created.people;
            },
            emit: (event, data, exceptClient) => {
                const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
                for (const viewer of created.viewers) if (viewer.client !== exceptClient) viewer.res.write(payload);
            },
            emitTo: (userId, event, data) => {
                for (const viewer of created.viewers) if (viewer.userId === userId) sse(viewer.res, event, data);
            },
            timer: (name, ms, run) => {
                clearTimeout(created.timers.get(name));
                const handle = setTimeout(() => {
                    created.timers.delete(name);
                    if (rooms.get(id) !== created) return;
                    try {
                        run(created.ctx);
                    } catch (error) {
                        if (!(error instanceof ActionError)) console.error(`[Activities] Room timer ${name} failed:`, error);
                    }
                    schedule(created);
                }, ms);
                handle.unref?.();
                created.timers.set(name, handle);
            },
            clearTimer: (name) => {
                clearTimeout(created.timers.get(name));
                created.timers.delete(name);
            },
            hasBlob: (blobId) => created.blobs.has(blobId),
            dropBlob: (blobId) => {
                const blob = created.blobs.get(blobId);
                if (!blob) return;
                created.blobBytes -= blob.data.length;
                created.blobs.delete(blobId);
            },
            changed: () => schedule(created),
        };
        rooms.set(id, created);
        room = created;
        return room;
    };

    const setPeople = (room: Room<S>, people: Person[]) => {
        const before = new Set(room.people.map((p) => p.id));
        const after = new Set(people.map((p) => p.id));
        room.people = people;
        const joined = [...after].filter((id) => !before.has(id));
        const left = [...before].filter((id) => !after.has(id));
        if (joined.length || left.length) game.peopleChanged?.(room.ctx, joined, left);
        schedule(room);
    };

    const refreshPeople = async (instanceId: string) => {
        const room = rooms.get(instanceId);
        if (!room) return;
        const people = await options.people(instanceId);
        if (rooms.get(instanceId) === room) setPeople(room, people);
    };

    const end = (instanceId: string) => {
        const room = rooms.get(instanceId);
        if (!room) return;
        rooms.delete(instanceId);
        for (const handle of room.timers.values()) clearTimeout(handle);
        for (const viewer of room.viewers) {
            sse(viewer.res, "ended", {});
            viewer.res.end();
        }
    };

    const allowed = (room: Room<S>, userId: string) => {
        const capacity = game.actionsPerSecond ?? 20;
        const now = Date.now();
        const rate = room.rates.get(userId) ?? { tokens: capacity * 2, at: now };
        rate.tokens = Math.min(capacity * 2, rate.tokens + ((now - rate.at) / 1000) * capacity);
        rate.at = now;
        room.rates.set(userId, rate);
        if (rate.tokens < 1) return false;
        rate.tokens--;
        return true;
    };

    const api = Router({ mergeParams: true });
    const json = express.json({ limit: "256kb" });
    const locals = (res: Response) => res.locals as RoomLocals;

    api.get("/instances/:instance_id/events", options.authorize, async (req: Request, res: Response) => {
        const { instanceId, userId, client } = locals(res);
        const room = roomFor(instanceId);
        res.set({
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache, no-transform",
            "X-Accel-Buffering": "no",
        });
        res.flushHeaders();
        if (!room.people.some((p) => p.id === userId)) setPeople(room, await options.people(instanceId));
        if (rooms.get(instanceId) !== room) {
            sse(res, "ended", {});
            return res.end();
        }
        const viewer = { res, client, userId };
        room.viewers.add(viewer);
        sse(res, "hello", { you: userId, v: room.version, now: Date.now(), state: game.view(room.state, userId, room.people), people: room.people, meta: options.meta ?? {} });
        const keepAlive = setInterval(() => res.write(": keep-alive\n\n"), 20_000);
        req.on("close", () => {
            clearInterval(keepAlive);
            room.viewers.delete(viewer);
        });
    });

    api.post("/instances/:instance_id/action", json, options.authorize, async (req: Request, res: Response) => {
        const { instanceId, userId, client } = locals(res);
        const room = roomFor(instanceId);
        if (!room.people.some((p) => p.id === userId)) setPeople(room, await options.people(instanceId));
        if (rooms.get(instanceId) !== room) return res.status(404).json({ message: "Unknown activity instance" });
        const action = req.body;
        if (!action || typeof action !== "object" || Array.isArray(action) || typeof action.type !== "string") return res.status(400).json({ message: "Invalid action" });
        if (!allowed(room, userId)) return res.status(429).json({ message: "Slow down" });
        try {
            if (game.action(room.ctx, userId, action, client) !== "quiet") schedule(room);
        } catch (error) {
            if (error instanceof ActionError) return res.status(400).json({ message: error.message });
            console.error("[Activities] Room action failed:", error);
            return res.status(500).json({ message: "Action failed" });
        }
        res.sendStatus(204);
    });

    if (game.uploads) {
        const limits = game.uploads;
        api.post("/instances/:instance_id/blobs", options.authorize, express.raw({ type: () => true, limit: limits.maxBytes }), (req: Request, res: Response) => {
            const { instanceId, userId } = locals(res);
            const room = roomFor(instanceId);
            const type = String(req.get("content-type") ?? "")
                .split(";")[0]
                .trim()
                .toLowerCase();
            if (!limits.types.test(type)) return res.status(415).json({ message: "Unsupported file type" });
            if (!Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ message: "Empty upload" });
            if (!allowed(room, userId)) return res.status(429).json({ message: "Slow down" });
            if (room.blobBytes + req.body.length > limits.maxTotalBytes) return res.status(413).json({ message: "This session is out of space for images" });
            const id = crypto.randomBytes(12).toString("hex");
            room.blobs.set(id, { type, data: Buffer.from(req.body) });
            room.blobBytes += req.body.length;
            res.status(201).json({ id });
        });
        api.get("/instances/:instance_id/blobs/:blob_id", options.authorize, (req: Request, res: Response) => {
            const blob = rooms.get(locals(res).instanceId)?.blobs.get(req.params.blob_id as string);
            if (!blob) return res.sendStatus(404);
            res.set({ "Content-Type": blob.type, "Cache-Control": "private, max-age=86400, immutable", "X-Content-Type-Options": "nosniff" });
            res.send(blob.data);
        });
    }

    if (options.share) api.post("/instances/:instance_id/share", options.authorize, express.raw({ type: () => true, limit: "8mb" }), options.share);
    if (options.diagnostics) api.post("/instances/:instance_id/diagnostics", json, options.authorize, options.diagnostics);

    const router = Router();
    router.use("/api", api);
    const staticOptions = {
        index: "index.html",
        maxAge: 0,
        setHeaders: (res: Response) => res.set("Cache-Control", "no-cache"),
    };
    router.use("/_shared", express.static(options.sharedDir, staticOptions));
    router.use(express.static(options.staticDir, staticOptions));

    return { router, refreshPeople, end, rooms, has: (instanceId: string) => rooms.has(instanceId) };
}

export const noop = (_req: Request, _res: Response, next: NextFunction) => next();
