# Activities

Activities are embedded apps that run in an iframe inside a voice channel or a DM call. The client already ships the whole Discord flow: the shelf behind the rocket button in the call controls, the activity panel, the "Join Activity" tile and the postMessage RPC bridge the Embedded App SDK talks to. The server provides the data and hosts the apps.

## Hosting

The client loads an activity from `<application id>.<ACTIVITY_APPLICATION_HOST>`. On Discord that host is `discordsays.com`. Here `src/bundle/TestClient.ts` sets it to `client.activityApplicationHost` from the config, and when that is empty to `//<instance host>`, so the Whiteboard on `chat.example.com` loads from `https://1234567890123456789.chat.example.com`. That needs a wildcard DNS record and a wildcard certificate for the instance host. Set `client.activityApplicationHost` to something like `activities.example.com` to keep activities on their own domain instead.

Without that DNS record the client's first request, `GET https://<id>.<host>/.discord/prewarm`, fails with `ERR_NAME_NOT_RESOLVED` and the activity never loads. Admin > System > Activities resolves the Whiteboard's host from the server and requests its `/.discord/prewarm` over HTTPS, and says which of the two is missing:

- **DNS:** add `*.<host>` pointing at the same address as the instance (an A/AAAA record, or a CNAME to the instance host). On Cloudflare a proxied wildcard record is covered by the free certificate.
- **Certificate:** the bundled Caddy (`docker/Caddyfile`) serves `*.{$DOMAIN}` with on-demand TLS. It gets a certificate for an activity subdomain the first time it is opened, after `GET /activity-tls?domain=<host>` on the server answers 200, which it only does for `<id>.<activity host>` where `<id>` is an activity. With another proxy, route the wildcard to the server with its Host header and a wildcard certificate.

`/.discord/prewarm` answers 204 on every activity host. In development `*.localhost` resolves to 127.0.0.1, so `http://<id>.fosscord.localhost:3202` works without any setup.

`src/api/activities/ActivityHost.ts` runs before everything else in the bundle. A request whose host is an application id followed by the activity host is answered from that application's URL mappings and never reaches the client or the API. The path is matched with and without Discord's `/.proxy` prefix, and the longest matching prefix wins:

- `builtin://<name>` targets serve one of the activities bundled with the server.
- `https://` targets are reverse proxied with the request method, headers, cookies and body. WebSocket upgrades are not proxied yet.

- Any other target is a domain, optionally with a path, and is reverse proxied over https. The proxy refuses targets that resolve to a private address.

The mappings live in `embedded_activities.url_mappings`.

## Your own activities

Developers turn activities on for their app in the developer portal at `/developers`, under Activities. That sets the `EMBEDDED` application flag (`1 << 17`), creates the `embedded_activities` row with `on_shelf` off and adds a `launch` primary entry point command. The same page edits the URL mappings, the supported platforms and the age gate. Turning activities off clears the flag and keeps the row, so the activity host and launches stop answering until it is turned on again.

An activity starts out unreleased. Only the owner and the app testers (Applications > App Testers, friends of the owner, up to 50) can start it, and it shows up in their shelf. Anyone in the channel can still join a running instance. Release to everyone sets `EMBEDDED_RELEASED` (`1 << 1`) and lets anyone start it from the entry point command. The global shelf stays curated: only rows with `on_shelf` appear there for everyone.

## API

| Route                                                                         | Use                                                                                                                                                     |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /activities/shelf`                                                       | Activity configs, applications and image assets for every row with `on_shelf`, plus the user's own and tested unreleased activities.                    |
| `GET`, `PATCH /applications/:id/embedded-activity-config`                     | Owner only. Reads and edits the activity config: supported platforms, orientation locks, age gate, preview asset.                                       |
| `GET`, `PUT /applications/:id/proxy-config`                                   | Owner only. Reads and replaces the URL mappings as `{ url_map: [{ prefix, target }] }`.                                                                 |
| `GET`, `POST`, `DELETE /oauth2/applications/:id/allowlist`                    | Owner only. App testers, added by username.                                                                                                             |
| `POST /applications/:id/proxy-tickets`                                        | A signed ticket for the user, valid for 12 hours. The client appends it to the iframe URL as `discord_proxy_ticket`.                                    |
| `POST /interactions`                                                          | Running a primary entry point command whose handler is `DISCORD_LAUNCH_ACTIVITY` starts the activity. This is how the client starts one from the shelf. |
| `POST /activities/:channel_id/:application_id`                                | Joins the running instance, which is how "Join Activity" works.                                                                                         |
| `POST /applications/:id/activities/:location_id/instances/:instance_id/leave` | Leaves it.                                                                                                                                              |
| `GET /applications/:id/activity-instances/:instance_id`                       | Bot token only. Lets an activity backend check who is in an instance.                                                                                   |
| `GET /oauth2/applications/:id/rpc`, `GET /oauth2/applications/:id/assets`     | Application details the RPC bridge and the shelf ask for. Assets combine the app's Rich Presence assets with the activity's own images.                 |

A bot can also answer an interaction with callback type 12 (`LAUNCH_ACTIVITY`) to start its activity for the user who ran the command.

Launching needs a voice state in the channel, and in guilds the `USE_EMBEDDED_ACTIVITIES` permission. There is one instance per application and channel. A user is in at most one instance at a time, and leaving the voice channel or closing the gateway removes them. The instance ends when the last participant leaves. Every change is sent as `EMBEDDED_ACTIVITY_UPDATE_V2` to the guild, or to the DM recipients, and `READY_SUPPLEMENTAL` lists the running instances of each guild. Startup removes participants whose voice state is gone or belongs to another session.

## Built-in activities

Every built-in activity is registered on startup as an application owned by the `official` system account, with a `launch` entry point command, and is put on the shelf for everyone. The icon and cover come from `icon.png` and `cover.png` in the activity's folder under `assets/activities`. Startup uploads them again when either file changes, using a hash stored in `embedded_activities.config.builtin_asset_hash`.

| Key              | Name              | Players     | What it is                                                                                                     |
| ---------------- | ----------------- | ----------- | -------------------------------------------------------------------------------------------------------------- |
| `watch-together` | Watch Together    | any         | Synced YouTube player with a shared queue, history, skip votes, playback speed and an optional host-only mode. Direct `https` links to mp4 and webm files play too. |
| `whiteboard`     | Whiteboard        | any         | Shared boards with pen, highlighter, eraser, text, sticky notes, 7 shapes, images, stickers, pan and zoom.      |
| `telephone`      | Doodle Telephone  | 2 or more   | Write, draw what someone wrote, describe what someone drew, then reveal every chain as an album.               |
| `draw-guess`     | Draw & Guess      | 2 or more   | One player draws a secret word, the rest guess it in the chat. Hungarian and English word lists, custom words. |
| `color-clash`    | Color Clash       | 2 to 10     | Shedding card game with skip, reverse, draw two, wild and wild draw four, optional stacking, last card calls.  |
| `jigsaw`         | Jigsaw Puzzle     | any, co-op  | 12 to 300 pieces from 6 built-in pictures or an uploaded image. Pieces snap to each other and to the board.     |
| `chess`          | Chess             | 2, watchers | Full rules including castling, en passant, promotion, checkmate, stalemate, repetition and the 50-move rule.  |
| `blackjack`      | Blackjack         | 1 to 7      | Play chips against the dealer with hit, stand, double and split. The dealer stands on 17.                      |
| `battleship`     | Battleship        | 2, watchers | Hidden fleets of 5, 4, 3, 3 and 2. A hit earns another shot.                                                   |
| `five-in-a-row`  | Five in a Row     | 2, watchers | 15 by 15 board, five or more in a row wins.                                                                    |
| `connect-four`   | Connect Four      | 2, watchers | 7 by 6 grid, four in a row wins.                                                                               |
| `checkers`       | Checkers          | 2, watchers | 8 by 8 draughts with forced captures, multi-jumps and kings.                                                   |
| `reversi`        | Reversi           | 2, watchers | Standard 8 by 8 Reversi with automatic passes.                                                                 |
| `memory`         | Memory Match      | any         | Turn-based pair finding with 16 to 48 cards.                                                                   |
| `minesweeper`    | Co-op Minesweeper | any, co-op  | 9 by 9, 16 by 16 or 30 by 16 boards. The first click is always safe.                                           |

The interfaces follow the browser language and switch between English and Hungarian.

Every built-in application gets a bot user on startup. The client only shows the Launch button on an app's detail page when the app has both a primary entry point command and a bot user.

### Doodle Telephone modes

The lobby has a Presets tab and a Custom settings tab. A preset fills in the custom settings, and changing any setting switches to Custom.

| Setting      | Values                                                                                                   |
| ------------ | -------------------------------------------------------------------------------------------------------- |
| Time         | Slow (150 s draw, 60 s write), Normal (90, 40), Fast (50, 20), Faster each turn (70 s shrinking by 20% a turn, at least 12 s), Dynamic (no clock until half the players are done, then 30 or 15 s), No limit. |
| Task flow    | Write and draw alternating, draw first, only drawings, only sentences, sandwich (write, draws, write), write then only drawings, a single drawing. |
| Turns        | One per player (at least 3), or 1 to 20.                                                                  |
| Keep drawing | Off, continue the previous drawing, connected at the top (the next player sees the bottom strip), missing piece (the previous drawing loses one quarter). |
| First drawing| Blank, random lines, background (stays under every animation frame).                                      |
| Scoreboard   | Players vote on revealed entries during the album. Each vote is a point for the entry's author.         |
| Secrecy      | The canvas and the text field hide what the player makes.                                               |
| Animation    | Drawing turns are frames. Players see the previous frame as onion skin, and the album plays the chain.  |
| Solo chains  | Every player keeps their own chain.                                                                       |
| Memorize     | The drawing to copy disappears after 3, 6 or 10 seconds.                                                 |

Presets: Normal, Knock-off, Animation, Icebreaker, Exquisite Corpse, Complement, Masterpiece, Story, Missing Piece, Secret, Co-op, Score, Sandwich, Background and Solo. The album reads every revealed sentence aloud with the browser's speech synthesis in the interface language, and each player can turn that off.

### Draw & Guess chat

Chat messages and wrong guesses go through `games/chatGuard.ts`. Common Hungarian and English swear words are replaced with asterisks, including spellings with digits and repeated letters. A player who sends more than 5 messages in 6 seconds, or the same message 3 times in 20 seconds, is muted for 15 seconds.

### Room engine

Everything except the Whiteboard runs on `src/api/activities/rooms/engine.ts`. A game is a `GameModule` in `src/api/activities/games` with `create`, `view`, `action` and an optional `peopleChanged`. The server owns the state, so hidden information such as card hands, the dealer's hole card or a fleet layout never reaches the other players. `view` builds a separate view for each user.

Each activity page talks to its own host under `/.proxy/api/instances/<instance id>`:

| Route                      | Use                                                                                                    |
| -------------------------- | ------------------------------------------------------------------------------------------------------ |
| `GET /events`              | Server-sent events. `hello` and `state` carry the user's view and the participants, other events are game specific. |
| `POST /action`             | `{ type, ... }`. A rejected action answers 400 with a message key the page translates.                |
| `POST /blobs`, `GET /blobs/:id` | Images for games that allow uploads, such as the jigsaw. Kept in memory until the instance ends. |
| `POST /share`              | A PNG the user sends to the chat of the voice channel or call, as a normal message with an attachment. Encrypted DMs refuse it. |
| `POST /diagnostics`        | Browser errors for Admin > App errors.                                                                 |

Every request carries the proxy ticket and is checked against the instance's participants. Actions are rate limited per user. A room is created on the first request and dropped when the instance ends.

The pages share `assets/activities/_shared`: `room.js` (connection, translations, toasts, sending to chat), `base.css`, `draw.js` (the drawing pad used by Doodle Telephone and Draw & Guess) and `table.js` (the two-player table games).

`bun scripts/dev/activity-sandbox.ts` serves every room activity on `http://<key>.localhost:3210` without a database. Open the links on its index page in several windows to play against yourself. `scripts/tests/activity-games.test.ts` covers the game rules.

### Whiteboard

`src/api/activities/whiteboard.ts` keeps its own streaming backend because pen strokes are sent in small batches while they are drawn. A board is a list of items: strokes, shapes, text, sticky notes, images and stickers. Anyone can move, resize, recolor or delete an item, and only the author can edit the text of a text item or a note. Selecting an item shows who added it. Undo and redo work on your own changes.

Boards are saved per channel in `whiteboard_boards`, 2 seconds after the last change and when the instance ends, and images go to `whiteboard_images`. A channel holds up to 50 boards. The board menu lists them, creates, renames and opens them for everyone in the session, and deletes a board when its creator asks. Boards not changed for 90 days are deleted on startup and every 12 hours.

The share menu downloads the board as a PNG, copies it, sends it to the chat, and saves or loads a `.whiteboard.json` file that embeds its images, so a board can move between channels and instances. Images can also be pasted or dropped on the board.

### Built-in activities in your own app

The developer portal has an Activity Library at `/developers/activities`, backed by `GET /activities/builtin`. Each built-in activity has a `builtin://<key>` target. Mapping `/` to that target in an app's URL mappings, which the library does in one click, serves the activity under the app's own name, icon and testers.

## Not done yet

- The RPC `AUTHORIZE` and `AUTHENTICATE` commands need OAuth2 access tokens: a code grant without a redirect URI, `POST /oauth2/token` and bearer tokens with scopes on `GET /oauth2/@me`. Until then activities only get the handshake and the commands that need no scope.
- An owner-facing endpoint to enable an application as an activity and edit its URL mappings, with checks that keep proxy targets off private addresses.
- Proxying WebSocket upgrades to external targets.
