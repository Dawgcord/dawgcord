import cluster from "node:cluster";
import { In, MoreThan } from "typeorm";
import { ConnectedAccount, Session } from "@spacebar/database";
import { Activity, broadcastPresence, ConnectionStore, emitEvent, emitSessionsReplace, isSessionConnected, RefreshableConnection } from "@spacebar/util";
import { ProcessLifecycle } from "../../util/util/ProcessLifecycle";

const DEFAULT_INTERVAL_MS = 5_000;
const MIN_INTERVAL_MS = 3_000;
const IDLE_INTERVAL_MS = 10_000;
const REQUEST_TIMEOUT_MS = 8_000;
const TOKEN_MARGIN_MS = 60_000;
const TRANSIENT_BACKOFF_MS = 15_000;
const AUTH_BACKOFF_MS = 60_000;
const MAX_RATE_LIMIT_PAUSE_MS = 60_000;
const LOG_THROTTLE_MS = 10 * 60_000;
const CONCURRENCY = 4;
const TIMESTAMP_TOLERANCE_MS = 3_000;
const END_GRACE_MS = 2_000;
const TRACK_END_POLL_DELAY_MS = 750;
const LISTENING = 2;
const FLAG_PLAY = 32;
const IMAGE_HOST = "https://i.scdn.co/image/";
const PLAYER_URL = "https://api.spotify.com/v1/me/player/currently-playing?additional_types=track,episode";

export interface SpotifyImage {
    url?: string;
}

export interface SpotifyItem {
    id?: string;
    name?: string;
    duration_ms?: number;
    is_local?: boolean;
    artists?: { id?: string; name?: string }[];
    album?: { id?: string; name?: string; images?: SpotifyImage[] };
    show?: { name?: string; images?: SpotifyImage[] };
    images?: SpotifyImage[];
}

export interface SpotifyPlayback {
    is_playing?: boolean;
    progress_ms?: number | null;
    currently_playing_type?: string;
    item?: SpotifyItem | null;
    context?: { uri?: string } | null;
}

class SpotifyRequestError extends Error {
    constructor(
        public status: number,
        public detail = "",
    ) {
        super(`Spotify answered ${status}${detail ? ` (${detail})` : ""}`);
    }
}

const current = new Map<string, Activity | null>();
const backoffUntil = new Map<string, number>();
const nextPollAt = new Map<string, number>();
const accountStamps = new Map<string, string>();
const refreshing = new Map<string, Promise<string>>();
const loggedAt = new Map<string, number>();
let timer: NodeJS.Timeout | undefined;
let running: Promise<void> | undefined;
let stopping = false;
let rateLimitedUntil = 0;
let intervalMs = DEFAULT_INTERVAL_MS;

function configuredInterval() {
    const raw = process.env.SPOTIFY_PRESENCE_INTERVAL_MS;
    if (raw === undefined || raw.trim() === "") return DEFAULT_INTERVAL_MS;
    const value = Number(raw);
    if (!Number.isFinite(value)) return DEFAULT_INTERVAL_MS;
    if (value <= 0) return 0;
    return Math.max(MIN_INTERVAL_MS, value);
}

function isSpotifyActivity(activity: Activity) {
    return activity.type === LISTENING && activity.name === "Spotify";
}

function logThrottled(key: string, message: string, error?: unknown) {
    const now = Date.now();
    if (now - (loggedAt.get(key) ?? 0) < LOG_THROTTLE_MS) return;
    loggedAt.set(key, now);
    if (error) console.warn(message, error);
    else console.warn(message);
}

export function isSpotifyPresencePoller() {
    return !!timer;
}

export function withSpotifyActivity(activities: Activity[], userId: string, sessionId: string): Activity[] {
    if (!current.has(userId)) return activities;
    const rest = activities.filter((x) => !isSpotifyActivity(x));
    const spotify = current.get(userId);
    return spotify ? [...rest, { ...spotify, session_id: sessionId }] : rest;
}

export async function mergeSpotifyActivity(activities: Activity[], userId: string, sessionId: string): Promise<Activity[]> {
    if (current.has(userId) || isSpotifyPresencePoller()) return withSpotifyActivity(activities, userId, sessionId);
    const managed = await ConnectedAccount.count({ where: { user_id: userId, type: "spotify", revoked: false, show_activity: MoreThan(0) } }).catch(() => 0);
    if (!managed) return activities;
    const stored = await Session.findOne({ where: { session_id: sessionId }, select: { session_id: true, activities: true } }).catch(() => null);
    const spotify = stored?.activities?.find(isSpotifyActivity);
    const rest = activities.filter((x) => !isSpotifyActivity(x));
    return spotify ? [...rest, spotify] : rest;
}

function tokenExpired(account: ConnectedAccount) {
    const data = account.token_data;
    if (!data?.access_token) return true;
    const deadline = Date.now() + TOKEN_MARGIN_MS;
    if (data.expires_at) return data.expires_at < deadline;
    if (data.expires_in) return !data.fetched_at || data.fetched_at + data.expires_in * 1000 < deadline;
    return false;
}

async function freshToken(connection: RefreshableConnection, account: ConnectedAccount, force: boolean): Promise<string> {
    const inFlight = refreshing.get(account.id);
    if (inFlight) return inFlight;
    const work = (async () => {
        const latest = await ConnectedAccount.findOne({
            where: { id: account.id },
            select: { id: true, user_id: true, external_id: true, type: true, revoked: true, token_data: true },
        });
        if (!latest || latest.revoked || !latest.token_data) throw new SpotifyRequestError(401, "connection revoked");
        const changedElsewhere = latest.token_data.access_token !== account.token_data?.access_token;
        account.token_data = latest.token_data;
        if (changedElsewhere && !tokenExpired(latest)) return latest.token_data.access_token;
        if (!force && !tokenExpired(latest)) return latest.token_data.access_token;
        const refreshed = await connection.refresh(latest);
        account.token_data = latest.token_data;
        return refreshed.access_token;
    })().finally(() => refreshing.delete(account.id));
    refreshing.set(account.id, work);
    return work;
}

async function requestPlayback(token: string) {
    return await fetch(PLAYER_URL, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
}

async function errorDetail(response: Response) {
    const body = (await response.json().catch(() => null)) as { error?: { message?: string } | string; error_description?: string } | null;
    if (!body) return "";
    if (typeof body.error === "string") return body.error_description ? `${body.error}: ${body.error_description}` : body.error;
    return body.error?.message ?? "";
}

async function fetchPlayback(connection: RefreshableConnection, account: ConnectedAccount): Promise<SpotifyPlayback | null> {
    if (!account.token_data) throw new SpotifyRequestError(401, "no token");
    let token = tokenExpired(account) ? await freshToken(connection, account, true) : account.token_data.access_token;
    let response = await requestPlayback(token);
    if (response.status === 401) {
        token = await freshToken(connection, account, true);
        response = await requestPlayback(token);
    }
    if (response.status === 204 || response.status === 202) return null;
    if (response.status === 429) {
        const wait = Number(response.headers.get("retry-after"));
        rateLimitedUntil = Date.now() + Math.min(MAX_RATE_LIMIT_PAUSE_MS, (Number.isFinite(wait) && wait > 0 ? wait : 10) * 1000);
        throw new SpotifyRequestError(429);
    }
    if (!response.ok) throw new SpotifyRequestError(response.status, await errorDetail(response));
    const text = await response.text().catch(() => "");
    if (!text.trim()) return null;
    try {
        return JSON.parse(text) as SpotifyPlayback;
    } catch {
        return null;
    }
}

function imageId(images: SpotifyImage[] | undefined) {
    const url = images?.find((x) => typeof x?.url === "string")?.url;
    return url?.startsWith(IMAGE_HOST) ? url.slice(IMAGE_HOST.length) : undefined;
}

export function buildSpotifyActivity(playback: SpotifyPlayback | null, spotifyUserId: string, now = Date.now()): Activity | null {
    const item = playback?.item;
    if (!playback?.is_playing || !item || item.is_local || !item.id || !item.name) return null;
    const duration = Number(item.duration_ms);
    if (!Number.isFinite(duration) || duration <= 0) return null;
    const episode = playback.currently_playing_type === "episode";
    const progress = Math.min(duration, Math.max(0, Number(playback.progress_ms) || 0));
    const start = now - progress;
    const cover = imageId(episode ? (item.images ?? item.show?.images) : item.album?.images);
    const activity = {
        type: LISTENING,
        name: "Spotify",
        id: "spotify:1",
        details: item.name,
        state: episode
            ? (item.show?.name ?? "")
            : (item.artists ?? [])
                  .map((x) => x.name)
                  .filter(Boolean)
                  .join("; "),
        timestamps: { start, end: start + duration },
        party: { id: `spotify:${spotifyUserId}` },
        assets: cover ? { large_image: `spotify:${cover}`, large_text: (episode ? item.show?.name : item.album?.name) ?? item.name } : undefined,
        sync_id: item.id,
        flags: FLAG_PLAY,
        metadata: {
            context_uri: playback.context?.uri,
            album_id: episode ? undefined : item.album?.id,
            artist_ids: episode ? undefined : (item.artists ?? []).map((x) => x.id).filter(Boolean),
            type: episode ? "episode" : "track",
            button_urls: [],
        },
        created_at: now,
    };
    return activity as unknown as Activity;
}

function sameActivity(a: Activity | null | undefined, b: Activity | null | undefined) {
    if (!a || !b) return !a && !b;
    return (
        a.sync_id === b.sync_id &&
        a.details === b.details &&
        a.state === b.state &&
        a.assets?.large_image === b.assets?.large_image &&
        Math.abs((a.timestamps?.start ?? 0) - (b.timestamps?.start ?? 0)) <= TIMESTAMP_TOLERANCE_MS &&
        Math.abs((a.timestamps?.end ?? 0) - (b.timestamps?.end ?? 0)) <= TIMESTAMP_TOLERANCE_MS
    );
}

async function applyToSessions(userId: string, sessions: Session[], desired: Activity | null) {
    let changed = false;
    for (const session of sessions) {
        const existing = session.activities ?? [];
        const stored = existing.find(isSpotifyActivity);
        if (sameActivity(stored, desired)) continue;
        const rest = existing.filter((x) => !isSpotifyActivity(x));
        const activities = desired ? [...rest, { ...desired, session_id: session.session_id }] : rest;
        await Session.update({ session_id: session.session_id }, { activities });
        session.activities = activities;
        changed = true;
    }
    if (!changed) return;
    await emitSessionsReplace(userId);
    await broadcastPresence(userId);
}

async function clearShown(userId: string, sessions: Session[]) {
    if (!current.get(userId)) return;
    current.set(userId, null);
    await applyToSessions(userId, sessions, null);
}

async function clearIfEnded(userId: string, sessions: Session[]) {
    const shown = current.get(userId);
    if (!shown || (shown.timestamps?.end ?? Number.POSITIVE_INFINITY) + END_GRACE_MS > Date.now()) return;
    await clearShown(userId, sessions);
}

function scheduleNext(userId: string, desired: Activity | null) {
    const now = Date.now();
    if (!desired) {
        nextPollAt.set(userId, now + Math.max(intervalMs, IDLE_INTERVAL_MS));
        return;
    }
    const end = desired.timestamps?.end ?? Number.POSITIVE_INFINITY;
    nextPollAt.set(userId, Math.min(now + intervalMs, Math.max(now + 1_000, end + TRACK_END_POLL_DELAY_MS)));
}

async function markRevoked(account: ConnectedAccount) {
    await ConnectedAccount.update({ id: account.id }, { revoked: true, token_data: null });
    const updated = await ConnectedAccount.findOne({ where: { id: account.id } });
    if (updated)
        await emitEvent({
            event: "USER_CONNECTIONS_UPDATE",
            data: { ...updated, token_data: undefined },
            user_id: account.user_id,
        });
    console.log(`[Gateway/Spotify] ${account.user_id} has to connect Spotify again, Spotify refused the saved login`);
}

async function pollUser(connection: RefreshableConnection, userId: string, accounts: ConnectedAccount[], sessions: Session[]) {
    const now = Date.now();
    if ((backoffUntil.get(userId) ?? 0) > now || rateLimitedUntil > now || (nextPollAt.get(userId) ?? 0) > now) {
        await clearIfEnded(userId, sessions);
        return;
    }
    let desired: Activity | null = null;
    let failing: ConnectedAccount | undefined;
    try {
        for (const account of accounts) {
            failing = account;
            desired = buildSpotifyActivity(await fetchPlayback(connection, account), account.external_id);
            if (desired) break;
        }
    } catch (error) {
        if (error instanceof SpotifyRequestError && error.status === 429) {
            logThrottled("rate-limit", "[Gateway/Spotify] Spotify is rate limiting this app, pausing presence polling for a bit");
            await clearIfEnded(userId, sessions);
            return;
        }
        const revoked = error instanceof Error && ((error as { code?: unknown }).code === 40012 || /connection has been revoked|invalid_grant/i.test(error.message));
        const auth = revoked || (error instanceof SpotifyRequestError && (error.status === 401 || error.status === 403));
        const transient = !auth && (error instanceof SpotifyRequestError ? error.status >= 500 : true);
        const delay = transient ? TRANSIENT_BACKOFF_MS : AUTH_BACKOFF_MS;
        backoffUntil.set(userId, Date.now() + delay);
        const reason = error instanceof Error ? error.message : String(error);
        logThrottled(`user:${userId}:${reason}`, `[Gateway/Spotify] could not read playback for ${userId}, trying again in ${delay / 1000}s: ${reason}`);
        if (revoked && failing)
            await markRevoked(failing).catch((e) => logThrottled(`revoke:${userId}`, `[Gateway/Spotify] could not mark ${userId}'s Spotify as disconnected`, e));
        if (auth) await clearShown(userId, sessions);
        else await clearIfEnded(userId, sessions);
        return;
    }
    backoffUntil.delete(userId);
    const previous = current.get(userId);
    if (desired && previous && previous.sync_id === desired.sync_id) desired.created_at = previous.created_at;
    if (desired && previous?.sync_id !== desired.sync_id) console.log(`[Gateway/Spotify] ${userId} is listening to "${desired.details}" by ${desired.state}`);
    else if (!desired && previous) console.log(`[Gateway/Spotify] ${userId} stopped listening (paused or nothing playing)`);
    else if (!desired && previous === undefined) console.log(`[Gateway/Spotify] ${userId} has nothing playing on Spotify right now`);
    current.set(userId, desired);
    scheduleNext(userId, desired);
    await applyToSessions(userId, sessions, desired);
}

function forget(userId: string) {
    current.delete(userId);
    backoffUntil.delete(userId);
    nextPollAt.delete(userId);
    accountStamps.delete(userId);
}

async function release(userIds: string[]) {
    if (!userIds.length) return;
    for (const userId of userIds) {
        if (current.get(userId)) console.log(`[Gateway/Spotify] ${userId} no longer shows a Spotify status (display as status turned off, disconnected or offline)`);
        forget(userId);
    }
    const sessions = await Session.find({
        where: { user_id: In(userIds), is_admin_session: false },
        select: { session_id: true, user_id: true, status: true, activities: true, last_seen: true },
    });
    const byUser = new Map<string, Session[]>();
    for (const session of sessions) byUser.set(session.user_id, [...(byUser.get(session.user_id) ?? []), session]);
    for (const [userId, userSessions] of byUser) await applyToSessions(userId, userSessions, null);
}

async function runPool<T>(items: T[], size: number, work: (item: T) => Promise<void>) {
    const queue = [...items];
    await Promise.all(
        Array.from({ length: Math.min(size, queue.length) }, async () => {
            for (let item = queue.shift(); item !== undefined; item = queue.shift()) await work(item);
        }),
    );
}

const reportedHidden = new Set<string>();
let hiddenCheckedAt = 0;

async function reportHiddenAccounts() {
    if (Date.now() - hiddenCheckedAt < 60_000) return;
    hiddenCheckedAt = Date.now();
    const hidden = await ConnectedAccount.find({ where: { type: "spotify", revoked: false, show_activity: 0 }, select: { id: true, user_id: true } });
    for (const account of hidden) {
        if (reportedHidden.has(account.id)) continue;
        reportedHidden.add(account.id);
        console.log(`[Gateway/Spotify] ${account.user_id} has "Display Spotify as your status" turned off, so their Spotify status is not shown`);
    }
}

function noticeRelinks(accountsByUser: Map<string, ConnectedAccount[]>) {
    for (const [userId, accounts] of accountsByUser) {
        const stamp = accounts
            .map((x) => `${x.id}:${x.token_data?.fetched_at ?? 0}`)
            .sort()
            .join(",");
        const before = accountStamps.get(userId);
        accountStamps.set(userId, stamp);
        if (before === undefined || before === stamp) continue;
        backoffUntil.delete(userId);
        nextPollAt.delete(userId);
    }
}

async function tick() {
    if (stopping || ProcessLifecycle.shutdownRequested) return;
    const found = ConnectionStore.connections.get("spotify");
    const connection = found instanceof RefreshableConnection && found.settings.enabled ? found : undefined;

    if (!connection) logThrottled("disabled", "[Gateway/Spotify] the Spotify connection is disabled or not configured in the admin panel, so no Spotify status is shown");
    else await reportHiddenAccounts();

    const accounts = connection
        ? await ConnectedAccount.find({
              where: { type: "spotify", revoked: false, show_activity: MoreThan(0) },
              select: { id: true, user_id: true, external_id: true, type: true, show_activity: true, revoked: true, token_data: true },
          })
        : [];
    const accountsByUser = new Map<string, ConnectedAccount[]>();
    for (const account of accounts) accountsByUser.set(account.user_id, [...(accountsByUser.get(account.user_id) ?? []), account]);
    noticeRelinks(accountsByUser);

    const sessions = accountsByUser.size
        ? await Session.find({
              where: { user_id: In([...accountsByUser.keys()]), is_admin_session: false },
              select: { session_id: true, user_id: true, status: true, activities: true, last_seen: true },
          })
        : [];
    const now = Date.now();
    const activeByUser = new Map<string, Session[]>();
    for (const session of sessions) {
        if (session.status === "invisible" || !isSessionConnected(session, now)) continue;
        activeByUser.set(session.user_id, [...(activeByUser.get(session.user_id) ?? []), session]);
    }

    if (connection)
        await runPool([...activeByUser.keys()], CONCURRENCY, async (userId) => {
            if (stopping || ProcessLifecycle.shutdownRequested) return;
            const userAccounts = accountsByUser.get(userId)!;
            await pollUser(connection, userId, userAccounts, activeByUser.get(userId)!).catch((e) =>
                logThrottled(`poll:${userId}`, `[Gateway/Spotify] presence update failed for ${userId}`, e),
            );
        });

    await release([...current.keys()].filter((userId) => !activeByUser.has(userId)));
}

export function startSpotifyPresence() {
    if (timer || stopping || ProcessLifecycle.shutdownRequested) return;
    if (cluster.isWorker && cluster.worker?.id !== 1) return;
    intervalMs = configuredInterval();
    if (!intervalMs) {
        console.log("[Gateway/Spotify] Presence polling is off because SPOTIFY_PRESENCE_INTERVAL_MS is 0, so nobody's Spotify status updates. Remove it from .env to turn it on.");
        return;
    }
    console.log(`[Gateway/Spotify] Reading Spotify playback for connected accounts with "display as status" on every ${intervalMs / 1000}s`);
    timer = setInterval(
        () => {
            if (running) return;
            running = tick()
                .catch((e) => logThrottled("tick", "[Gateway/Spotify] presence check failed", e))
                .finally(() => {
                    running = undefined;
                });
        },
        Math.min(intervalMs, 1_000),
    ).unref();
}

export async function stopSpotifyPresence() {
    stopping = true;
    clearInterval(timer);
    timer = undefined;
    await Promise.allSettled([running]);
}
