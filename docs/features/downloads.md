# Downloads and app updates

Stable links to every app's installer (`https://pkgs.dawgcord.lol/…`) are in [packages.md](packages.md).

The desktop apps (Windows, macOS, Linux, Flatpak) and the Android app download releases and updates from one folder on the server, served at `/download/` by `src/api/routes_toplevel/download.ts`. There is no database table and no release API: the folder is filled by FTP/SFTP, and the desktop repository's `docs/RELEASING.md` describes its layout and the upload order.

- The folder is `RELEASES_DIR`. Docker Compose mounts `./installation-files` read-only at `/app/installation-files` and sets `RELEASES_DIR` to it. Without the variable the server uses `installation-files` next to `assets`, or the older `assets/releases` if only that exists.
- `latest.yml`, `latest*.yml`, `.json`, `.sig` and `.blockmap` files are sent with `Cache-Control: no-cache`; installers are sent as attachments, cached for a day and can be resumed with `Range`. Dotfiles, folders and anything outside the folder are 404. Every response has `nosniff` and a sandboxing CSP.
- `/download/` is a page listing what `latest.yml` and `android/latest.json` describe, linking only files that exist.
- `/download/loading.svg` serves the instance's loading animation (`client.loadingSvg`) for the desktop app's loading screen, as `image/svg+xml` with a sandboxing CSP, or 404 when none is set.

## Game art and Rich Presence lookups

Discord's detectable games list only carries a cover image for some games, so game covers in profile widgets fell back to the game's name for most of them. `src/api/util/utility/discordApplications.ts` fills in what the list lacks from Discord's public application data (`/applications/{id}/rpc` and `/oauth2/applications/{id}/assets`), when `externalRequests.discordGames` is on:

- `/games?game_ids=` (the client's game records) uses the cover from that data, or the game's icon when Discord has no cover either.
- `/applications/public`, `/applications/{id}/public` and `/oauth2/applications/{id}/rpc` answer for Discord games and Rich Presence applications that aren't registered on the instance, so activities from games show their name and icon instead of failing.
- `/oauth2/applications/{id}/assets` lists a Discord application's Rich Presence images, and the CDN's `app-assets` route fetches them from Discord the way `app-icons` already did.

Lookups run four at a time, wait at most 2.5 seconds per request (slower ones finish in the background), back off on rate limits and are cached in memory and in `assets/discord-applications.json`: found applications for a week, unknown ones for a day, failures for ten minutes. Only well-formed IDs, hashes and lengths are kept. Custom games added by admins never go to Discord.

`/api/v9/applications/detectable` no longer needs a token: the desktop app's game detection reads it before anyone signs in.

A game with no art anywhere gets a placeholder hash (`fallbackGameArtHash` in `src/api/util/utility/games.ts`, an md5 of its ID) instead of none, in `/games`, the game widgets and `/applications/public`. The CDN's `app-icons` route first tries Discord with every art hash it knows for the game and its linked applications, and when none exists renders a controller tile in a colour picked from the game ID, so Games in Rotation, Favorite Game and Rich Presence never show a bare name. At start-up the API also fetches art for the suggested games in the background, so the first visitor sees real art for them.

## Release channels

Every app reads updates from one of two channels, fixed when it is built:

| | Production | Developer |
| --- | --- | --- |
| Desktop (Electron) | `latest.yml`, `win/latest.yml` | `developer/latest.yml`, `developer/win/latest.yml` |
| Desktop (native) | `latest-native.yml` | `developer/latest-native.yml` |
| Android | `android/latest.json` | `android/developer/latest.json` |
| iPhone and iPad | `ios/latest.json`, `ios/altstore.json` | `ios/developer/latest.json`, `ios/developer/altstore.json` |

A build is a developer build when its version is a pre-release (`3.0.2-dev.1`) or the build sets the channel (`UPDATE_CHANNEL` / `IOS_UPDATE_CHANNEL` repository variables, `updateChannel` in the Electron `package.json`). Production builds never read the developer files, ignore a manifest whose `channel` isn't theirs and ignore pre-release versions, so a developer build can't reach normal users. The release tools (`scripts/release.mjs`, `scripts/release.py`, `tools/release/android-release.mjs`, `scripts/ios-release.py`) take `--channel developer`, write `channel` into each manifest and refuse to publish a production release that is a pre-release, isn't newer than the one already in the folder, or (Android) is signed with another key than the published APK or with CI's throwaway key.

Admin > System > App updates reads every manifest in the folder and lists what would stop the apps from updating: a missing or partly uploaded file, a hand-written `android/latest.json` without `sha256` and `size`, a pre-release or another channel in the production feed, an `altstore.json` that offers another version than `ios/latest.json`, and leftover files like a top-level `apk-info.json`.
