import assert from "node:assert/strict";
import { after, before, test, mock } from "node:test";
import { ConnectedAccount, Session } from "@spacebar/database";
import { ConnectionStore, RefreshableConnection } from "@spacebar/util";
import * as presence from "@spacebar/util/util/Presence";
import * as events from "@spacebar/util/util/ipc/Event";
import { startSpotifyPresence, stopSpotifyPresence } from "./SpotifyPresence";

const userId = "200000000000000001";
const sessionId = "spotify-test-session";

interface Track {
    id: string;
    name: string;
    progress: number;
}

let playing: Track | null = null;
let token = "token-1";
let refreshes = 0;
let refreshFails = false;
let revoked = false;
let presenceBroadcasts = 0;
const session = { session_id: sessionId, user_id: userId, status: "online", activities: [] as Record<string, unknown>[], last_seen: new Date() };
const account = {
    id: "acc-1",
    user_id: userId,
    external_id: "spotify-user",
    type: "spotify",
    show_activity: 1,
    revoked: false,
    token_data: { access_token: "token-1", refresh_token: "refresh", expires_in: 3600, fetched_at: Date.now() },
};

class FakeSpotify extends RefreshableConnection {
    id = "spotify";
    friendlyName = "Spotify";
    setupUrl = "";
    requiredScopes = [];
    settings = { enabled: true };
    get isConfigured() {
        return true;
    }
    init() {}
    getAuthorizationUrl() {
        return "";
    }
    async handleCallback() {
        return null;
    }
    async refreshToken() {
        refreshes++;
        if (refreshFails) throw new Error("The connection has been revoked");
        token = `token-${refreshes + 1}`;
        return { access_token: token, token_type: "Bearer", scope: "", refresh_token: "refresh", expires_in: 3600 };
    }
}

const nativeFetch = globalThis.fetch;

before(() => {
    process.env.SPOTIFY_PRESENCE_INTERVAL_MS = "3000";
    ConnectionStore.connections.set("spotify", new FakeSpotify() as unknown as RefreshableConnection);
    mock.method(ConnectedAccount, "find", async () => (revoked ? [] : [structuredClone(account)]));
    mock.method(ConnectedAccount, "findOne", async () => structuredClone(account));
    mock.method(ConnectedAccount, "count", async () => 1);
    mock.method(ConnectedAccount, "update", async (_where: unknown, changes: Record<string, unknown>) => {
        if (changes.revoked) revoked = true;
        if (changes.token_data) account.token_data = changes.token_data as typeof account.token_data;
    });
    mock.method(Session, "find", async () => [{ ...session, last_seen: new Date() }]);
    mock.method(Session, "update", async (_where: unknown, changes: { activities: Record<string, unknown>[] }) => {
        session.activities = changes.activities;
    });
    mock.method(presence, "emitSessionsReplace", async () => []);
    mock.method(presence, "broadcastPresence", async () => {
        presenceBroadcasts++;
    });
    mock.method(events, "emitEvent", async () => undefined);
    globalThis.fetch = (async (_url: string, init: { headers: Record<string, string> }) => {
        if (init.headers.Authorization !== `Bearer ${token}`) return new Response(JSON.stringify({ error: { status: 401, message: "The access token expired" } }), { status: 401 });
        if (!playing) return new Response(null, { status: 204 });
        return new Response(
            JSON.stringify({
                is_playing: true,
                progress_ms: playing.progress,
                currently_playing_type: "track",
                item: { id: playing.id, name: playing.name, duration_ms: 200_000, artists: [{ id: "a", name: "Artist" }], album: { id: "b", name: "Album", images: [] } },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
        );
    }) as typeof fetch;
    startSpotifyPresence();
});

after(async () => {
    globalThis.fetch = nativeFetch;
    await stopSpotifyPresence();
    mock.restoreAll();
});

const spotify = () => session.activities.find((x) => x.name === "Spotify") as { sync_id?: string; details?: string; timestamps?: { start: number } } | undefined;

async function waitFor(check: () => boolean, ms = 8_000) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
        if (check()) return;
        await new Promise((r) => setTimeout(r, 100));
    }
    assert.fail("timed out");
}

test("shows the song, follows song changes, rewinds and pauses, and survives an expired token", { timeout: 60_000 }, async () => {
    playing = { id: "song-a", name: "Song A", progress: 10_000 };
    await waitFor(() => spotify()?.sync_id === "song-a");

    playing = { id: "song-b", name: "Song B", progress: 1_000 };
    await waitFor(() => spotify()?.sync_id === "song-b");

    const before = spotify()!.timestamps!.start;
    playing = { id: "song-b", name: "Song B", progress: 0 };
    await waitFor(() => Math.abs(spotify()!.timestamps!.start - before) > 0);

    token = "rotated-by-spotify";
    account.token_data = { ...account.token_data, access_token: "stale" };
    playing = { id: "song-c", name: "Song C", progress: 0 };
    await waitFor(() => spotify()?.sync_id === "song-c");
    assert.ok(refreshes >= 1);

    playing = null;
    await waitFor(() => !spotify(), 15_000);
    assert.ok(presenceBroadcasts >= 5);
});

test("a login Spotify refused clears the status and marks the connection revoked", { timeout: 30_000 }, async () => {
    playing = { id: "song-d", name: "Song D", progress: 0 };
    await waitFor(() => spotify()?.sync_id === "song-d", 15_000);
    refreshFails = true;
    token = "expired-for-good";
    await waitFor(() => revoked && !spotify(), 15_000);
});
