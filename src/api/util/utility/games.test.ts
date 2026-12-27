import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import { DetectableGames } from "./games";
import { DiscordApplications, type DiscordApplicationInfo } from "./discordApplications";

afterEach(() => mock.restoreAll());

test("game serialization reuses the available art hash for icon and cover", () => {
    const game = DetectableGames.toGame({
        id: "123456789012345678",
        name: "Cover-only game",
        cover_image_hash: "0123456789abcdef0123456789abcdef",
    });

    assert.deepEqual(game.media.icon, { type: "hash", value: "0123456789abcdef0123456789abcdef" });
    assert.deepEqual(game.media.cover, { type: "hash", value: "0123456789abcdef0123456789abcdef" });
});

test("game media enrichment fills missing icon and application details", async () => {
    const id = "123456789012345678";
    const app: DiscordApplicationInfo = {
        id,
        name: "Resolved game",
        icon: "0123456789abcdef0123456789abcdef",
        cover_image: "abcdef0123456789abcdef0123456789",
        description: "A game description",
        summary: "A short game summary",
        flags: 8,
        hook: true,
        aliases: ["Resolved alias"],
    };
    mock.method(DiscordApplications, "get", async () => new Map([[id, app]]));

    const [game] = await DetectableGames.withDiscordMedia(
        [{ id, name: "Resolved game", icon_hash: null, cover_image_hash: null }],
        1,
    );

    assert.equal(game.icon_hash, app.icon);
    assert.equal(game.cover_image_hash, app.cover_image);
    assert.equal(game.description, app.description);
    assert.equal(game.summary, app.summary);
    assert.deepEqual(game.aliases, app.aliases);
});
