/* LEGACY DAWGCORD HTTP MONITOR WORKER — DISABLED.
 * Kept for rollback only. The public status page and all uptime checks now
 * come from the self-hosted Checkmate instance. No active code starts this worker.
 */
import { LessThan } from "typeorm";
import { StatusCheck, StatusComponent } from "@spacebar/database";
import { fetchPublicUrl, isPublicUrl } from "@spacebar/util/util/networking/PublicNetwork";

const TICK_MS = 10_000;
const RETENTION_DAYS = 90;
let timer: ReturnType<typeof setInterval> | undefined;
let running = false;
let lastPrune = 0;

async function recordCheck(component: StatusComponent) {
    const checkedAt = new Date();
    const started = performance.now();
    let state: "up" | "down" = "down";
    let httpStatus: number | null = null;
    let errorText: string | null = null;

    try {
        const target = component.monitor_url?.trim();
        if (!target) throw new Error("Monitor URL is not configured");
        if (!(await isPublicUrl(target))) throw new Error("Monitor URL must resolve to a public HTTP(S) address");
        const response = await fetchPublicUrl(
            target,
            {
                method: component.monitor_method === "HEAD" ? "HEAD" : "GET",
                headers: { Range: "bytes=0-0", "User-Agent": "Dawgcord-Status-Monitor/1.0" },
            },
            3,
            { maxBytes: 2 * 1024 * 1024, timeoutMs: Math.min(30000, Math.max(1000, component.monitor_timeout_ms || 10000)) },
        );
        httpStatus = response.status;
        state = response.status >= 200 && response.status < 400 ? "up" : "down";
        if (state === "down") errorText = `HTTP ${response.status}`;
    } catch (error) {
        errorText = (error instanceof Error ? error.message : String(error)).slice(0, 500);
    }

    const responseMs = Math.max(0, Math.round((performance.now() - started) * 100) / 100);
    await StatusCheck.create({
        component_id: component.id,
        checked_at: checkedAt,
        status: state,
        response_ms: responseMs,
        http_status: httpStatus,
        error: errorText,
    }).save();
}

async function tick() {
    if (running) return;
    running = true;
    try {
        const components = await StatusComponent.find({
            where: { monitor_enabled: true },
            order: { position: "ASC", id: "ASC" },
        });
        for (const component of components) {
            try {
                const previous = await StatusCheck.findOne({
                    where: { component_id: component.id },
                    order: { checked_at: "DESC" },
                    select: { checked_at: true },
                });
                const intervalMs = Math.max(30, component.monitor_interval_seconds || 60) * 1000;
                if (previous && Date.now() - previous.checked_at.getTime() < intervalMs) continue;
                await recordCheck(component);
            } catch (error) {
                console.error(`[StatusMonitor] Check failed for component ${component.id}:`, error);
            }
        }
        if (Date.now() - lastPrune > 24 * 60 * 60 * 1000) {
            await StatusCheck.delete({ checked_at: LessThan(new Date(Date.now() - RETENTION_DAYS * 86400000)) });
            lastPrune = Date.now();
        }
    } catch (error) {
        console.error("[StatusMonitor] Worker tick failed:", error);
    } finally {
        running = false;
    }
}

/** Starts once per API process. Called from the public status summary route. */
export function startStatusChecks() {
    if (timer) return;
    console.log("[StatusMonitor] Starting configured HTTP(S) checks");
    void tick();
    timer = setInterval(() => void tick(), TICK_MS);
    timer.unref?.();
}
