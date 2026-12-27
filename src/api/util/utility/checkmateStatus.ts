import { Config } from "@spacebar/util";

type JsonObject = Record<string, unknown>;
type ComponentStatus = "operational" | "under_maintenance" | "degraded_performance" | "partial_outage" | "major_outage" | "unknown";
type Indicator = "none" | "maintenance" | "minor" | "major" | "critical" | "unknown";

type CheckmateDailyCheck = {
    date: string;
    totalChecks: number;
    upChecks: number;
    downChecks: number;
    avgResponseTime?: number | null;
    monitorId?: string;
};

type CheckmateCheck = {
    status?: boolean;
    statusCode?: number | null;
    responseTime?: number | null;
    message?: string | null;
    createdAt?: string;
    [key: string]: unknown;
};

type CheckmateMonitor = {
    id: string;
    name: string;
    type?: string;
    status?: string;
    uptimePercentage?: number;
    url?: string;
    port?: number;
    description?: string;
    recentChecks?: CheckmateCheck[];
    dailyChecks?: CheckmateDailyCheck[];
};

type CheckmatePayload = {
    success: boolean;
    data?: {
        statusPage?: {
            id?: string;
            companyName?: string;
            url?: string;
            updatedAt?: string;
            timezone?: string;
        };
        monitors?: CheckmateMonitor[];
        bucketTimezone?: string;
    };
};

type StatusSummary = {
    page: {
        id: string;
        name: string;
        url: string | null;
        updated_at: string;
    };
    status: { indicator: Indicator; description: string };
    components: Array<JsonObject>;
    incidents: JsonObject[];
    scheduled_maintenances: JsonObject[];
    history: JsonObject[];
};

const DEFAULT_ENDPOINT = "https://uptime.dawgcord.lol/api/v1/status-page/50054?type=uptime";
const CACHE_TTL_MS = 15_000;
const ERROR_CACHE_TTL_MS = 5_000;
const DAY_MS = 24 * 60 * 60 * 1000;

let cached: { summary: StatusSummary; expiresAt: number } | undefined;
let pending: Promise<StatusSummary> | undefined;

const isRecord = (value: unknown): value is JsonObject => typeof value === "object" && value !== null && !Array.isArray(value);
const asString = (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback);
const asNumber = (value: unknown, fallback = 0) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);

const statusDescriptions: Record<Exclude<Indicator, "unknown">, string> = {
    none: "All Systems Operational",
    maintenance: "Service Under Maintenance",
    minor: "Degraded Performance",
    major: "Partial System Outage",
    critical: "Major Service Outage",
};

function normalizedMonitorStatus(monitor: CheckmateMonitor): "up" | "down" | "maintenance" | "degraded" | "unknown" {
    const rawStatus = asString(monitor.status, "unknown").toLowerCase();
    if (["paused", "maintenance", "under_maintenance"].includes(rawStatus)) return "maintenance";

    const latestCheck = (monitor.recentChecks ?? []).reduce<CheckmateCheck | undefined>((latest, check) => {
        const timestamp = typeof check.createdAt === "string" ? Date.parse(check.createdAt) : Number.NaN;
        const latestTimestamp = typeof latest?.createdAt === "string" ? Date.parse(latest.createdAt) : Number.NaN;
        return Number.isFinite(timestamp) && (!Number.isFinite(latestTimestamp) || timestamp > latestTimestamp) ? check : latest;
    }, undefined);
    if (typeof latestCheck?.status === "boolean") return latestCheck.status ? "up" : "down";

    if (["up", "working", "operational", "active", "healthy", "online", "ok", "success"].includes(rawStatus)) return "up";
    if (["down", "offline", "failed", "failure", "outage"].includes(rawStatus)) return "down";
    if (["breached", "degraded", "degraded_performance", "partial_outage"].includes(rawStatus)) return "degraded";
    return "unknown";
}

function componentStatus(status: ReturnType<typeof normalizedMonitorStatus>): ComponentStatus {
    switch (status) {
        case "up":
            return "operational";
        case "down":
            return "major_outage";
        case "maintenance":
            return "under_maintenance";
        case "degraded":
            return "degraded_performance";
        default:
            return "unknown";
    }
}

function summaryIndicator(monitors: CheckmateMonitor[]): Indicator {
    if (!monitors.length) return "unknown";
    const states = monitors.map(normalizedMonitorStatus);
    const known = states.filter((status) => status !== "unknown");
    if (!known.length) return "unknown";
    const downCount = known.filter((status) => status === "down").length;
    if (downCount === known.length && known.length === states.length) return "critical";
    if (downCount > 0) return "major";
    if (states.includes("degraded")) return "minor";
    if (states.includes("maintenance")) return "maintenance";
    if (states.includes("unknown")) return "unknown";
    return "none";
}

function percent(value: unknown): number | null {
    if (typeof value !== "number" || !Number.isFinite(value)) return null;
    const normalized = value <= 1 ? value * 100 : value;
    return Math.round(Math.max(0, Math.min(100, normalized)) * 100) / 100;
}

function dateInTimezone(date: Date, timezone: string): string {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(date);
    const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "00";
    return `${part("year")}-${part("month")}-${part("day")}`;
}

function lastDates(today: string, count: number): string[] {
    const [year, month, day] = today.split("-").map(Number);
    const end = Date.UTC(year, month - 1, day);
    return Array.from({ length: count }, (_, index) => new Date(end - (count - index - 1) * DAY_MS).toISOString().slice(0, 10));
}

function mapDailyChecks(monitor: CheckmateMonitor, timezone: string, now: Date) {
    const buckets = new Map((monitor.dailyChecks ?? []).map((bucket) => [bucket.date, bucket]));
    return lastDates(dateInTimezone(now, timezone), 90).map((date) => {
        const bucket = buckets.get(date);
        const totalChecks = bucket ? asNumber(bucket.totalChecks) : 0;
        const upChecks = bucket ? asNumber(bucket.upChecks) : 0;
        const downChecks = bucket ? asNumber(bucket.downChecks) : 0;
        let indicator: "none" | "major" | "critical" | null = null;
        if (totalChecks > 0) {
            // A small number of failed probes should not turn an otherwise healthy day
            // amber. Keep the thresholds consistent with the public uptime bars.
            const successRate = upChecks / totalChecks;
            if (upChecks <= 0) indicator = "critical";
            else if (successRate >= 0.95) indicator = "none";
            else indicator = "major";
        }
        return {
            date,
            indicator,
            total_checks: totalChecks,
            up_checks: upChecks,
            down_checks: downChecks,
        };
    });
}

function latestCheckTime(monitor: CheckmateMonitor): number {
    return (monitor.recentChecks ?? []).reduce((latest, check) => {
        const timestamp = typeof check.createdAt === "string" ? Date.parse(check.createdAt) : Number.NaN;
        return Number.isFinite(timestamp) ? Math.max(latest, timestamp) : latest;
    }, 0);
}

function mapMonitor(monitor: CheckmateMonitor, position: number, timezone: string, now: Date): JsonObject {
    const rawStatus = asString(monitor.status, "unknown").toLowerCase();
    const currentStatus = normalizedMonitorStatus(monitor);
    const buckets = monitor.dailyChecks ?? [];
    const totalChecks = buckets.reduce((total, bucket) => total + asNumber(bucket.totalChecks), 0);
    const successfulChecks = buckets.reduce((total, bucket) => total + asNumber(bucket.upChecks), 0);
    const uptime = percent(monitor.uptimePercentage);
    const lastCheck = latestCheckTime(monitor);
    const updatedAt = lastCheck > 0 ? new Date(lastCheck).toISOString() : now.toISOString();
    const responseBuckets = buckets.filter((bucket) =>
        typeof bucket.avgResponseTime === "number" && Number.isFinite(bucket.avgResponseTime) && bucket.totalChecks > 0,
    );
    const responseWeight = responseBuckets.reduce((total, bucket) => total + bucket.totalChecks, 0);
    const historicalAverage = responseWeight > 0
        ? responseBuckets.reduce((total, bucket) => total + (bucket.avgResponseTime ?? 0) * bucket.totalChecks, 0) / responseWeight
        : null;
    const recentResponseTimes = (monitor.recentChecks ?? [])
        .filter((check) => check.status === true && typeof check.responseTime === "number" && Number.isFinite(check.responseTime))
        .map((check) => check.responseTime as number);
    const recentAverage = recentResponseTimes.length
        ? recentResponseTimes.reduce((total, value) => total + value, 0) / recentResponseTimes.length
        : null;
    const averageResponseMs = historicalAverage ?? recentAverage;

    return {
        id: monitor.id,
        name: monitor.name,
        description: asString(monitor.description) || null,
        position,
        status: componentStatus(currentStatus),
        checkmate_status: rawStatus,
        monitor_type: asString(monitor.type, "unknown"),
        updated_at: updatedAt,
        monitor_url: typeof monitor.url === "string" ? monitor.url : null,
        monitor_enabled: currentStatus !== "maintenance",
        uptime: uptime ?? (totalChecks > 0 ? Math.round((successfulChecks / totalChecks) * 10000) / 100 : null),
        monitor_uptime: uptime ?? (totalChecks > 0 ? Math.round((successfulChecks / totalChecks) * 10000) / 100 : null),
        monitor_avg_response_ms: averageResponseMs == null ? null : Math.round(averageResponseMs),
        // This is the count represented by Checkmate's returned daily buckets.
        // Do not mislabel the last 50 recent samples as a total when history is unavailable.
        monitor_total_checks: totalChecks,
        uptime_days: mapDailyChecks(monitor, timezone, now),
        recent_checks: monitor.recentChecks ?? [],
        daily_checks: buckets,
    };
}

function unknownSummary(): StatusSummary {
    const general = Config.get().general;
    return {
        page: {
            id: general.instanceId,
            name: general.instanceName,
            url: general.frontPage,
            updated_at: new Date(0).toISOString(),
        },
        status: { indicator: "unknown", description: "Status data unavailable" },
        components: [],
        incidents: [],
        scheduled_maintenances: [],
        history: [],
    };
}

export function mapCheckmateStatusPagePayload(payload: unknown, now = new Date()): StatusSummary {
    if (!isRecord(payload) || payload.success !== true || !isRecord(payload.data)) {
        throw new Error("Checkmate returned an unsuccessful or invalid status-page response");
    }

    const data = payload.data as unknown as NonNullable<CheckmatePayload["data"]>;
    const statusPage = data.statusPage;
    const monitors = data.monitors;
    if (!statusPage || !Array.isArray(monitors)) {
        throw new Error("Checkmate status-page response is missing statusPage or monitors");
    }

    const timezone = asString(data.bucketTimezone, asString(statusPage.timezone, "UTC"));
    const pageUpdatedAt = asString(statusPage.updatedAt);
    const parsedPageUpdatedAt = Date.parse(pageUpdatedAt);
    const pageUpdatedTimestamp = Number.isFinite(parsedPageUpdatedAt) ? parsedPageUpdatedAt : 0;
    const latestMonitorCheck = monitors.reduce((latest, monitor) => Math.max(latest, latestCheckTime(monitor)), 0);
    const updatedAt = Math.max(pageUpdatedTimestamp, latestMonitorCheck);
    const indicator = summaryIndicator(monitors);
    const general = Config.get().general;

    return {
        page: {
            id: general.instanceId,
            name: asString(statusPage.companyName, general.instanceName),
            url: general.frontPage || null,
            updated_at: updatedAt > 0 ? new Date(updatedAt).toISOString() : now.toISOString(),
        },
        status: {
            indicator,
            description: indicator === "unknown" ? "Status data unavailable" : statusDescriptions[indicator],
        },
        components: monitors.map((monitor, index) => mapMonitor(monitor, index, timezone, now)),
        // The Checkmate public uptime payload contains monitors and check history, not a
        // legacy Statuspage-style incident list. Do not merge old PostgreSQL incidents:
        // a stale legacy incident must never override the live Checkmate monitor status.
        incidents: [],
        scheduled_maintenances: [],
        history: [],
    };
}

async function fetchJson(endpoint: string): Promise<unknown> {
    const response = await fetch(endpoint, {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) throw new Error(`Checkmate status API returned HTTP ${response.status}`);
    return response.json();
}

function combineLatestAndHistory(latestPayload: unknown, historyPayload: unknown): unknown {
    if (!isRecord(latestPayload) || !isRecord(latestPayload.data)) return latestPayload;
    if (!isRecord(historyPayload) || historyPayload.success !== true || !isRecord(historyPayload.data)) return latestPayload;

    const latestData = latestPayload.data;
    const historyData = historyPayload.data;
    const latestMonitors = Array.isArray(latestData.monitors) ? latestData.monitors : [];
    const historyMonitors = Array.isArray(historyData.monitors) ? historyData.monitors : [];
    const historyById = new Map(
        historyMonitors
            .filter((monitor): monitor is JsonObject => isRecord(monitor) && typeof monitor.id === "string")
            .map((monitor) => [monitor.id as string, monitor]),
    );

    return {
        ...latestPayload,
        data: {
            ...latestData,
            range: historyData.range,
            bucketTimezone: historyData.bucketTimezone ?? latestData.bucketTimezone,
            checkTTLDays: historyData.checkTTLDays,
            monitors: latestMonitors.map((monitor) => {
                if (!isRecord(monitor) || typeof monitor.id !== "string") return monitor;
                const historyMonitor = historyById.get(monitor.id);
                return {
                    ...(historyMonitor ?? {}),
                    ...monitor,
                    // The latest payload carries the most recent samples; the 90-day payload
                    // carries daily buckets and the uptime percentage for that same range.
                    // Prefer the historical percentage so the UI never labels a short-range
                    // percentage as a 90-day value.
                    uptimePercentage: typeof historyMonitor?.uptimePercentage === "number"
                        ? historyMonitor.uptimePercentage
                        : monitor.uptimePercentage,
                    recentChecks: Array.isArray(monitor.recentChecks) ? monitor.recentChecks : [],
                    dailyChecks: Array.isArray(historyMonitor?.dailyChecks) ? historyMonitor.dailyChecks : [],
                };
            }),
        },
    };
}

async function fetchCheckmateSummary(): Promise<StatusSummary> {
    const endpoint = process.env.CHECKMATE_STATUS_PAGE_API_URL?.trim() || DEFAULT_ENDPOINT;
    try {
        const latestUrl = new URL(endpoint);
        latestUrl.searchParams.delete("range");
        const historyUrl = new URL(latestUrl);
        historyUrl.searchParams.set("range", "90d");

        // Checkmate's latest response contains recentChecks; its range response contains
        // dailyChecks. Fetch both and merge by monitor ID so the summary retains the exact
        // latest samples and whatever daily buckets Checkmate still retains for the 90-day range.
        const [latestPayload, historyResult] = await Promise.all([
            fetchJson(latestUrl.toString()),
            fetchJson(historyUrl.toString()).then((payload) => ({ payload })).catch((error) => ({ error })),
        ]);
        let combinedPayload = latestPayload;
        if ("payload" in historyResult) combinedPayload = combineLatestAndHistory(latestPayload, historyResult.payload);
        else console.warn("[Status] Checkmate 90-day history is temporarily unavailable:", historyResult.error instanceof Error ? historyResult.error.message : String(historyResult.error));
        return mapCheckmateStatusPagePayload(combinedPayload);
    } catch (error) {
        const safeEndpoint = (() => {
            try {
                const url = new URL(endpoint);
                return `${url.origin}${url.pathname}`;
            } catch {
                return "configured Checkmate endpoint";
            }
        })();
        console.warn(`[Status] Could not read ${safeEndpoint}:`, error instanceof Error ? error.message : String(error));
        return unknownSummary();
    }
}

export async function getCheckmateStatusSummary(): Promise<StatusSummary> {
    const now = Date.now();
    if (cached && cached.expiresAt > now) return cached.summary;
    if (pending) return pending;

    pending = fetchCheckmateSummary()
        .then((summary) => {
            const failed = summary.status.indicator === "unknown";
            cached = { summary, expiresAt: Date.now() + (failed ? ERROR_CACHE_TTL_MS : CACHE_TTL_MS) };
            return summary;
        })
        .finally(() => {
            pending = undefined;
        });

    return pending;
}
