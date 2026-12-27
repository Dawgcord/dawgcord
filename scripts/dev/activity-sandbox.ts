/* SPDX-License-Identifier: AGPL-3.0-only */
import path from "node:path";
import express, { NextFunction, Request, Response } from "express";
import { ROOM_CATALOG } from "../../src/api/activities/games/catalog";
import { createRoomEngine, Person } from "../../src/api/activities/rooms/engine";

const port = Number(process.env.PORT ?? 3210);
const assets = path.join(import.meta.dir, "..", "..", "assets", "activities");
const people = new Map<string, Map<string, Person>>();
const palette = ["#5865f2", "#eb459e", "#23a55a", "#f0b232", "#00a8fc", "#9b59b6", "#f23f43", "#e67e22"];

const avatar = (name: string, index: number) =>
    `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${palette[index % palette.length]}"/><text x="32" y="42" font-size="30" text-anchor="middle" fill="white" font-family="sans-serif">${name.slice(0, 1).toUpperCase()}</text></svg>`)}`;

const authorize = (req: Request, res: Response, next: NextFunction) => {
    const ticket = String(req.get("x-proxy-ticket") ?? req.query.ticket ?? "");
    const match = /^dev:(\d{1,20}):(.{1,32})$/.exec(ticket);
    if (!match) return res.status(401).json({ message: "Use a dev:<id>:<name> ticket" });
    const instanceId = req.params.instance_id as string;
    const room = people.get(instanceId) ?? new Map();
    people.set(instanceId, room);
    if (!room.has(match[1])) {
        room.set(match[1], { id: match[1], name: match[2], avatar: avatar(match[2], room.size) });
        setImmediate(() => engines.get(res.locals.activity)?.refreshPeople(instanceId));
    }
    res.locals.userId = match[1];
    res.locals.instanceId = instanceId;
    res.locals.client = String(req.get("x-client-id") ?? req.query.client ?? "");
    next();
};

const engines = new Map(
    ROOM_CATALOG.map((definition) => [
        definition.key,
        createRoomEngine({
            game: definition.game,
            authorize,
            people: async (instanceId) => [...(people.get(instanceId)?.values() ?? [])],
            staticDir: path.join(assets, definition.key),
            sharedDir: path.join(assets, "_shared"),
            meta: { activity: definition.key, ...definition.meta },
            share: (_req, res) => res.status(201).json({ message: "Sent (sandbox)" }),
        }),
    ]),
);

const app = express();
app.use((req, res, next) => {
    const key = (req.headers.host ?? "").split(".")[0];
    const engine = engines.get(key);
    if (!engine) {
        if (req.path !== "/") return res.sendStatus(404);
        return res
            .type("html")
            .send(
                `<h1>Activity sandbox</h1><ul>${[...engines.keys()]
                    .map(
                        (k) =>
                            `<li>${k}: ${[1, 2, 3].map((n) => `<a href="http://${k}.localhost:${port}/?instance_id=room&discord_proxy_ticket=dev:${n}:Player${n}">Player${n}</a>`).join(" ")}</li>`,
                    )
                    .join("")}</ul>`,
            );
    }
    res.locals.activity = key;
    req.url = req.url.replace(/^\/\.proxy(?=\/|$)/, "") || "/";
    engine.router(req, res, next);
});

app.listen(port, () => console.log(`Activity sandbox on http://localhost:${port}`));
