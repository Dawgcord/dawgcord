# Package URLs (pkgs.dawgcord.lol)

Every app's installer has a stable URL that always points at the newest published file, or at an older one by
version. They're read from the same release folder and manifests the apps' updaters use, so publishing a release
(the FTP workflow in [downloads.md](downloads.md)) is all it takes: there is nothing else to upload or edit.

```
https://pkgs.dawgcord.lol/<app>/<channel>/<platform>/<arch>/<version>/<kind>
```

| Part     | Values                                                                                                   |
| -------- | -------------------------------------------------------------------------------------------------------- |
| app      | `desktop` (Electron), `native` (the Rust app), `android`, `ios`                                          |
| channel  | `stable` (also `production`, `latest`) or `developer` (also `dev`, `canary`)                             |
| platform | `win32` (`windows`, `win`), `darwin` (`macos`, `mac`), `linux`, `android`, `ios`                         |
| arch     | `x64` (`amd64`, `x86_64`), `arm64` (`aarch64`), `universal`                                              |
| version  | `latest`, or a version such as `3.0.1` (an older file still in the folder)                               |
| kind     | `setup` (the platform's usual installer), or a file type: `exe`, `msi`, `zip`, `dmg`, `appimage`, `deb`, `rpm`, `tar`, `flatpak`, `apk`, `ipa` |

`setup` means, best first: `exe`, `msi`, `zip` on Windows; `dmg`, `zip` on macOS; `appimage`, `deb`, `rpm`, `tar`,
`flatpak` on Linux; the APK and the IPA on the phones. Leave the kind out to get a JSON list of everything for that
platform, architecture and version.

Examples:

```
https://pkgs.dawgcord.lol/desktop/stable/win32/x64/latest/setup      → the newest Windows installer
https://pkgs.dawgcord.lol/native/stable/linux/x64/latest/appimage    → the native app's AppImage
https://pkgs.dawgcord.lol/desktop/developer/win32/x64/latest/setup   → the developer build
https://pkgs.dawgcord.lol/android/stable/android/universal/latest/apk
https://pkgs.dawgcord.lol/desktop/stable/win32/x64/3.0.0/setup       → an older version, if its file is still there
https://pkgs.dawgcord.lol/desktop/stable/win32/x64/latest            → JSON: every kind, with size and sha256
```

A URL answers with a redirect (302) to the file under `https://dawgcord.lol/download/…`, with the version in
`X-Dawgcord-Version` and the channel in `X-Dawgcord-Channel`. `latest` redirects and the JSON list are never
cached; a redirect for a fixed version may be cached for an hour. Anything that doesn't exist answers 404 with a
message saying what was wrong (unknown app, platform, nothing published in that channel, no such file).

Production and developer never mix: the stable channel reads only the production manifests and never a pre-release
version (`-dev.3`); the developer channel reads only the `developer/` manifests.

| Channel   | Desktop (Electron)     | Native                       | Android                         | iOS                         |
| --------- | ---------------------- | ---------------------------- | ------------------------------- | --------------------------- |
| stable    | `latest.yml`           | `latest-native.yml`          | `android/latest.json`           | `ios/latest.json`           |
| developer | `developer/latest.yml` | `developer/latest-native.yml`| `android/developer/latest.json` | `ios/developer/latest.json` |

## Setting it up

1. **DNS.** Add a record for `pkgs` pointing where `dawgcord.lol` points: an `A` (and `AAAA` if there is one) with
   the same address, or a `CNAME` to `dawgcord.lol`. If you already added the wildcard `*` record for activities,
   it covers `pkgs` too and nothing needs adding.
2. **HTTPS and the proxy.** The Caddyfile has a `pkgs.{$DOMAIN}` site that proxies to the server, and Caddy gets its
   certificate on its own. Reload Caddy after updating the file (`docker compose restart caddy`). The server answers
   any host that starts with `pkgs.` with these URLs, so another proxy (nginx, a Cloudflare tunnel) only has to pass
   `pkgs.dawgcord.lol` to the server like the main site.
3. **CDN (optional).** Behind Cloudflare, proxy the `pkgs` record (orange cloud) and keep the default cache
   behaviour: the server already sends `Cache-Control: no-cache` for `latest` and errors, and the files themselves
   are served from `/download/…` on the main site, which you can cache as usual.
4. **Storage.** Nothing new: the files stay in the release folder (`RELEASES_DIR`, by default `installation-files/`)
   that `/download` serves and the updaters read.

## Publishing

Keep doing what you do now: upload the build's files and its manifest to the release folder over FTP (the release
tools in each app's repo make both). For the developer channel, upload into `developer/` (Electron and native),
`android/developer/` or `ios/developer/`. As soon as the manifest is there, `latest` points at the new version. Old
files can stay: they keep working by version number.

Check a release:

```sh
curl -sI https://pkgs.dawgcord.lol/desktop/stable/win32/x64/latest/setup | grep -i -E "^(location|x-dawgcord)"
curl -s https://pkgs.dawgcord.lol/native/stable/linux/x64/latest
```

Admin > System > App updates shows what's wrong with a manifest (a missing sha256 or size, a file that isn't there)
if a URL answers 404.
