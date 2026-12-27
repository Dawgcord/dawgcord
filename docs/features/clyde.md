# Clyde

Clyde is a separate bot (the `clyde-dawg` project) that signs in with a bot token. The server knows him by `CLYDE_BOT_USER_ID` and adds him to every new server; `CLYDE_ADD_TO_EXISTING_GUILDS=true` also adds him to existing servers at start-up.

- Nobody can kick, ban (alone or in a bulk ban), time out or prune Clyde. The API answers 403 with "Clyde can't be kicked, banned or timed out…".
- A server admin (`MANAGE_GUILD`) turns him off with `PATCH /guilds/:id/clyde { "enabled": false }`: he leaves at once, `guilds.clyde_enabled` is set to false, and nothing adds him back (new-server join, the start-up sweep, OAuth2 bot authorization) until an admin turns him on again with `{ "enabled": true }`, which adds him back. Removing the Clyde app under Server Settings > Integrations does the same as turning him off. Start-up also removes him from servers that turned him off while he was being added.
- `GET /guilds/:id/clyde` tells a member whether Clyde is available on the instance, on in the server, in it, and whether they may change it.

The switch is in the server menu on the web and desktop (right-click the server or open its name menu: "Turn Clyde off" / "Turn Clyde on", `client/plugins/fosscordClyde`), and under Server Settings > Integrations in the Android and iOS apps.
