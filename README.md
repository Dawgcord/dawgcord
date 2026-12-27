<p align="center">
  <img src="assets/readme-banner.png" alt="Dawgcord — self-hosted chat for you and your people, a fork of Meowcord" width="100%" />
</p>

<p align="center">
  <a href="https://dawgcord.lol"><b>dawgcord.lol</b></a> ·
  <a href="docs/self-hosting/setup.md">Self-hosting</a> ·
  <a href="docs/README.md">Docs</a> ·
  <a href="CONTRIBUTING.MD">Contributing</a>
</p>

<p align="center">
  <img alt="License: AGPL-3.0-only" src="https://img.shields.io/badge/license-AGPL--3.0--only-2F7BFF" />
  <img alt="Status: alpha" src="https://img.shields.io/badge/status-alpha-orange" />
  <img alt="Runtime: Bun" src="https://img.shields.io/badge/runtime-Bun-black" />
  <img alt="Fork of Meowcord" src="https://img.shields.io/badge/fork%20of-Meowcord-5A9BFF" />
</p>

**Dawgcord is a self-hosted, Discord-compatible chat platform.** It is a fork of [Meowcord](https://github.com/meowcorded/meowcord), which itself builds on the [Spacebar](https://github.com/spacebarchat/server) server. Dawgcord serves a patched web client with [Equicord](https://github.com/Equicord/Equicord) built in and brands it as your instance. Anyone can sign up on your instance and chat in servers, DMs and voice, without an account anywhere else.

The public instance runs at [dawgcord.lol](https://dawgcord.lol).

> [!WARNING]
> Dawgcord is in **early alpha**. Expect bugs and breaking changes, and don't rely on it for anything important yet. End-to-end encryption comes from Meowcord and **has not been audited**. If you find a problem, please open an issue or a pull request.

## What Dawgcord adds

On top of Meowcord, Dawgcord has:

- **Admin panel** with grouped navigation, a safety overview, reports, AI moderation, automod and appeals, IP bans, staff roles, an audit log, app error reports and performance stats.
- **AI moderation** that scans messages with a configurable provider (for example Groq) and files reports automatically.
- **VPN and proxy blocking** at sign-up and sign-in through ipdata.co, with a staff exemption and a built-in IP test.
- **Activities**: built-in games such as chess, checkers, connect four, draw & guess, minesweeper and watch together.
- **Connections** with more services, like Steam, Bluesky, Roblox and Last.fm, plus domain verification.
- **Profiles**: badges (including The Void and pride badges), profile effects and frames, profile widgets, private profiles and a custom typing indicator.
- **Screen sharing** with a resolution and frame-rate picker, from 480p to source and from 15 to 60 FPS.
- **Site pages**: a status page, blog, Help Centre, careers and open source pages, with Halloween and winter themes.
- **Clyde**, an AI chat assistant you can mention in chat.
- **Apps**: native [Android](https://github.com/Blackhu4/dawgcord-android), [iOS](https://github.com/Blackhu4/dawgcord-ios) and [desktop](https://github.com/Blackhu4/dawgcord-desktop) apps in their own repositories.

Nothing on Dawgcord can be bought. Every feature is free for everyone.

## Dawgcord repositories

| Repository | What it is |
|---|---|
| [dawgcord](https://github.com/Blackhu4/dawgcord) | The server and the web app |
| [dawgcord-android](https://github.com/Blackhu4/dawgcord-android) | Native Android app (Kotlin, Jetpack Compose) |
| [dawgcord-ios](https://github.com/Blackhu4/dawgcord-ios) | Native iPhone and iPad app (SwiftUI) |
| [dawgcord-desktop](https://github.com/Blackhu4/dawgcord-desktop) | Desktop app for Windows, macOS and Linux (Rust) |

## Getting started

Follow [the setup guide](docs/self-hosting/setup.md) for Docker, local development and the source archive. [Deploying](docs/self-hosting/deploy.md) covers domains, reverse proxies and Cloudflare.

For Docker, copy `.env.example` to `.env` and set your domain, PostgreSQL password and public voice address. Then run:

```sh
docker compose up -d --build
```

The first account to sign up is an ordinary account. To make it the operator, grant it access using its numeric account ID:

```sh
docker compose exec server bun scripts/ops/operator.mjs grant <account-id>
```

After that, everything else is set up from the admin panel at `/admin`.

## Development

Dawgcord uses [Bun](https://bun.sh) only.

```sh
bun install
bun run build:src
bun run generate:schema   # after adding or changing request schemas
```

Read [CONTRIBUTING.MD](CONTRIBUTING.MD) for code conventions and the checks to run before opening a pull request. AI-assisted contributions are welcome during the alpha.

## Credits

- [Meowcord](https://github.com/meowcorded/meowcord), the project Dawgcord is forked from
- [Spacebar](https://github.com/spacebarchat/server) and its contributors, for the original server
- [Equicord](https://github.com/Equicord/Equicord), the client mod that Dawgcord's plugins are built on

Dawgcord is not affiliated with Discord Inc.

## License

AGPL-3.0-only, see [LICENSE](LICENSE). If you run a modified version for other people, you must make its source available to them. Code from before the Meowcord fork is by [Spacebar](https://github.com/spacebarchat/server) and its contributors. Code from before the Dawgcord fork is by the Meowcord contributors.
