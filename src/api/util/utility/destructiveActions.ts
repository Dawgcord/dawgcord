/* SPDX-License-Identifier: AGPL-3.0-only */
import { HTTPError } from "lambert-server/HTTPError";
import { Guild } from "@spacebar/database";

export type DestructiveAction = "ban" | "kick" | "channel_delete" | "role_delete" | "prune";

const WINDOW_MS = 60_000;
const LOCK_MS = 10 * 60_000;
const LIMITS: Record<DestructiveAction, number> = { ban: 15, kick: 15, channel_delete: 6, role_delete: 6, prune: 2 };
const OWNER_EXEMPT = new Set<DestructiveAction>(["ban", "kick", "prune"]);

const history = new Map<string, number[]>();
const locked = new Map<string, number>();

const keyOf = (guild_id: string, user_id: string, action: DestructiveAction) => `${guild_id}:${user_id}:${action}`;

export function destructiveActionLimit(action: DestructiveAction) {
    return LIMITS[action];
}

export async function assertDestructiveAllowed(guild_id: string, user_id: string, action: DestructiveAction, count = 1, now = Date.now()) {
    if (OWNER_EXEMPT.has(action)) {
        const guild = await Guild.findOne({ where: { id: guild_id }, select: { id: true, owner_id: true } });
        if (guild?.owner_id === user_id) return;
    }
    const lockKey = `${guild_id}:${user_id}`;
    const until = locked.get(lockKey) ?? 0;
    if (until > now) throw new HTTPError(`Too many destructive actions in this server. Try again in ${Math.ceil((until - now) / 60_000)} minute(s).`, 429);
    if (until) locked.delete(lockKey);

    const key = keyOf(guild_id, user_id, action);
    const recent = (history.get(key) ?? []).filter((at) => now - at < WINDOW_MS);
    if (recent.length + count > LIMITS[action]) {
        locked.set(lockKey, now + LOCK_MS);
        history.set(key, recent);
        console.warn(`[AntiNuke] ${user_id} hit the ${action} limit in guild ${guild_id} (${recent.length + count}/${LIMITS[action]} per minute); destructive actions paused for 10 minutes.`);
        throw new HTTPError("Too many destructive actions in this server. Destructive actions are paused for 10 minutes.", 429);
    }
    for (let i = 0; i < count; i++) recent.push(now);
    history.set(key, recent);
    if (history.size > 50_000) for (const [k, list] of history) if (!list.some((at) => now - at < WINDOW_MS)) history.delete(k);
}

export function resetDestructiveActions() {
    history.clear();
    locked.clear();
}
