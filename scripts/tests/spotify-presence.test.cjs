process.env.DATABASE ??= "postgres://localhost/fosscord_spotify_presence_unit_unused";
const assert = require("node:assert/strict");
const test = require("node:test");
const { buildSpotifyActivity } = require("../../dist/gateway/util/SpotifyPresence");

const now = 1_800_000_000_000;
const track = {
    is_playing: true,
    progress_ms: 30_000,
    currently_playing_type: "track",
    context: { uri: "spotify:album:alb1" },
    item: {
        id: "trackA",
        name: "Song A",
        duration_ms: 200_000,
        artists: [
            { id: "ar0", name: "Artist 1" },
            { id: "ar1", name: "Artist 2" },
        ],
        album: { id: "alb1", name: "Album One", images: [{ url: "https://i.scdn.co/image/cover640" }, { url: "https://i.scdn.co/image/cover64" }] },
    },
};

test("a playing track becomes a Listening to Spotify activity", () => {
    const activity = buildSpotifyActivity(track, "spotifyuser", now);
    assert.equal(activity.type, 2);
    assert.equal(activity.name, "Spotify");
    assert.equal(activity.details, "Song A");
    assert.equal(activity.state, "Artist 1; Artist 2");
    assert.equal(activity.sync_id, "trackA");
    assert.deepEqual(activity.party, { id: "spotify:spotifyuser" });
    assert.deepEqual(activity.assets, { large_image: "spotify:cover640", large_text: "Album One" });
    assert.deepEqual(activity.timestamps, { start: now - 30_000, end: now - 30_000 + 200_000 });
    assert.deepEqual(activity.metadata, {
        context_uri: "spotify:album:alb1",
        album_id: "alb1",
        artist_ids: ["ar0", "ar1"],
        type: "track",
        button_urls: [],
    });
    assert.equal(activity.created_at, now);
});

test("a podcast episode shows the show as its state and uses the show cover", () => {
    const activity = buildSpotifyActivity(
        {
            is_playing: true,
            progress_ms: 5000,
            currently_playing_type: "episode",
            item: { id: "ep1", name: "Episode 1", duration_ms: 3_000_000, show: { name: "My Show", images: [{ url: "https://i.scdn.co/image/showimg" }] } },
        },
        "spotifyuser",
        now,
    );
    assert.equal(activity.details, "Episode 1");
    assert.equal(activity.state, "My Show");
    assert.equal(activity.assets.large_image, "spotify:showimg");
    assert.equal(activity.metadata.type, "episode");
    assert.equal(activity.metadata.album_id, undefined);
});

test("nothing is shown while paused, on ads, for local files or for unusable data", () => {
    assert.equal(buildSpotifyActivity(null, "u", now), null);
    assert.equal(buildSpotifyActivity({ ...track, is_playing: false }, "u", now), null);
    assert.equal(buildSpotifyActivity({ is_playing: true, currently_playing_type: "ad", item: null }, "u", now), null);
    assert.equal(buildSpotifyActivity({ ...track, item: { ...track.item, is_local: true } }, "u", now), null);
    assert.equal(buildSpotifyActivity({ ...track, item: { ...track.item, id: undefined } }, "u", now), null);
    assert.equal(buildSpotifyActivity({ ...track, item: { ...track.item, duration_ms: 0 } }, "u", now), null);
});

test("a cover that does not come from Spotify's image host is left out instead of shown", () => {
    const activity = buildSpotifyActivity({ ...track, item: { ...track.item, album: { id: "alb1", name: "Album One", images: [{ url: "https://example.com/x.png" }] } } }, "u", now);
    assert.equal(activity.assets, undefined);
});

test("a missing or negative progress starts the song now instead of in the future", () => {
    assert.equal(buildSpotifyActivity({ ...track, progress_ms: null }, "u", now).timestamps.start, now);
    assert.equal(buildSpotifyActivity({ ...track, progress_ms: -500 }, "u", now).timestamps.start, now);
});
