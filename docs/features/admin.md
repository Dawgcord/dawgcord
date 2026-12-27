# Admin dashboard

The dashboard is served at `/admin/`. Operators see every page, and [setup.md](../self-hosting/setup.md#operator-account) explains how to grant the operator right. Staff with a staff role or a narrower staff right see only the pages and controls their rights allow. It has pages for profiles, servers, the shop, sticker packs, badges, games, announcements, reports, automod and appeals, AI moderation, staff roles, the audit log, status, moderation, security, site settings and performance.

Reports come from the client menus and from the public report form at `/report`, see [site-reports.md](site-reports.md).

## Staff roles

A staff role is a named set of instance rights stored in `staff_roles`, with a position, a color and a badge switch. `staff_role_members` links accounts to roles. An account's effective rights are its own `rights` ORed with the rights of every role it holds. The REST middleware, the gateway and `getRights` all read effective rights through `src/util/util/StaffRoles.ts`, which caches the roles and their members for 10 seconds and drops the cache as soon as a role or an assignment changes in the same process. A role can never carry `OPERATOR`.

The first startup after the migration seeds four roles. Operators can rename, edit, reorder or delete them afterwards, and the seed never runs again.

| Role            | Position | Rights                                                                                                     | Badge |
| --------------- | -------- | ---------------------------------------------------------------------------------------------------------- | ----- |
| Admin           | 4        | `MANAGE_USERS`, `MANAGE_GUILDS`, `MANAGE_MESSAGES`, `MANAGE_STAFF`, `VIEW_AUDIT_LOG` and everything below  | yes   |
| Moderator       | 3        | `MODERATE_USERS`, `VIEW_MODERATION`, `VIEW_USERS`, `MANAGE_MESSAGES`                                       | yes   |
| Support         | 2        | `SUPPORT_USERS`, `VIEW_USERS`, `VIEW_MODERATION`, `RESEND_VERIFICATION_EMAIL`                               | yes   |
| Read-only audit | 1        | `VIEW_AUDIT_LOG`, `VIEW_MODERATION`                                                                        | no    |

The staff rights split what `MANAGE_USERS` used to cover alone:

| Right             | Bit | Allows                                                                                                    |
| ----------------- | --- | --------------------------------------------------------------------------------------------------------- |
| `VIEW_USERS`      | 51  | Search accounts, open an account, list addresses, badges, the shop catalog and instance invites.         |
| `MODERATE_USERS`  | 52  | Violations, suspensions, disabling, IP bans, report decisions, automod actions, join requests, raids.    |
| `VIEW_MODERATION` | 53  | Read reports, violations, IP bans and the automod pages.                                                  |
| `SUPPORT_USERS`   | 54  | Password reset links, turning off 2FA, signing out sessions and marking an email verified.               |
| `MANAGE_STAFF`    | 55  | Create, edit, reorder and delete staff roles and assign them.                                             |
| `VIEW_AUDIT_LOG`  | 56  | Read the staff audit log.                                                                                 |

`MANAGE_USERS` implies `VIEW_USERS`, `MODERATE_USERS`, `VIEW_MODERATION` and `SUPPORT_USERS`, and `MODERATE_USERS` implies `VIEW_MODERATION`, so accounts that already had `MANAGE_USERS` keep every page they had. `MANAGE_USERS` alone still covers profile and cosmetic edits, account deletion, automod settings, instance invites and the other instance-wide user settings. Instance configuration and the system pages still need `OPERATOR`.

Hierarchy:

- An account's level is the highest position among its roles. Operators are above every role.
- Staff can't act on an account whose level is at or above their own, can't assign or remove a role at or above their own, and can't create or move a role to their own position or above. Only operators can change their own roles.
- Staff can't put a right on a role that they don't have themselves.
- An account that holds staff rights directly in its `rights` column, without a role, ranks above every role, so only operators can act on it. An account with `MANAGE_USERS` and no role acts at level 0 and can act only on accounts with no staff rights.
- Reading an account is not hierarchy gated. Every write is.

The Staff roles page under Staff lists the roles by position with buttons to move them up and down. Opening a role edits its name, position, color, badge and rights, lists its members, adds members through a user search and deletes the role. The user drawer has a Staff roles card with a checkbox per role the viewer can assign. `scripts/ops/operator.mjs` still grants and revokes `OPERATOR` directly.

| Route                                       | Right                       |
| ------------------------------------------- | --------------------------- |
| `GET /api/v9/admin/staff/roles`             | `MANAGE_STAFF`              |
| `POST /api/v9/admin/staff/roles`            | `MANAGE_STAFF`              |
| `PATCH /api/v9/admin/staff/roles`           | `MANAGE_STAFF`, reorders    |
| `PATCH /api/v9/admin/staff/roles/:role_id`  | `MANAGE_STAFF`              |
| `DELETE /api/v9/admin/staff/roles/:role_id` | `MANAGE_STAFF`              |
| `GET /api/v9/admin/users/:user_id/staff-roles` | `VIEW_USERS`             |
| `PUT /api/v9/admin/users/:user_id/staff-roles` | `MANAGE_STAFF`, `role_ids` |

A role with the badge switch on puts a staff badge named after the instance and the role, such as "Meowcord Moderator", on its members' profiles through `GET /users/:user_id/profile`. Only the highest role with the switch on shows, and an account that already has the staff badge keeps that one.

`GET /api/v9/admin` returns the viewer's `access` keys, its `rights` and its `staff_roles`, and the dashboard hides navigation entries, pages, form fields and buttons the viewer can't use.

## Audit log

Every staff action is written to the existing `audit_logs` table with no guild: the actor, the target, the action, the area, the request body's keys and values with secrets redacted, and the time. The writes are:

- every successful `POST`, `PUT`, `PATCH` or `DELETE` under `/api/v9/admin`, recorded as the method and the route pattern, such as `PATCH /admin/users/:user_id`;
- every successful request on a route outside `/admin` that needs a staff right;
- staff role creation, edits, deletion, assignment and removal, as `staff_role.create`, `staff_role.update`, `staff_role.delete`, `staff_role.assign` and `staff_role.remove`;
- user customization edits and official messages, which already wrote there;
- actions where a staff right let someone past missing server permissions, such as deleting a message or editing a server they don't moderate. The entry names the right that was used.

Refused requests are not logged. The Audit log page under Staff reads `GET /api/v9/admin/audit-log`, which needs `VIEW_AUDIT_LOG` and filters by `actor_id`, `target_id`, `area`, `action`, `after` and `before`, newest first, 50 at a time with `before_id` paging.

## Navigation and editors

Navigation is grouped and searchable with Command+K or Ctrl+K. Editors open in drawers that contain focus, protect unsaved changes and have mobile layouts. Leaving a page cancels its pending requests.

Each form records its edit version before a request. A successful save clears the dirty state only when no later edit happened, so later text, checkbox, multiselect and file drafts stay protected. User and server editors refresh only while their original form is still connected, visible and clean, and a save that finishes after its drawer closed does not reopen it. At most three notifications show at once, and pointer events pass through them.

Closing a drawer restores focus to the control that opened it when that control is still connected, visible, enabled and outside inert content. Otherwise focus moves to dashboard search, or to the login field after sign-out. Cancelling the unsaved-edit confirmation leaves the drawer open. Dismissal restores both body overflow axes and their CSS priorities.

Returning to sign-in, for example after the session expires, cancels pending page reads, clears cached identity and view content and closes stale drawers even when they have unsaved edits. The Users and Servers lists keep their existing rows while refreshing and after a failed refresh, and Retry fetches the current query.

## Design

The dashboard has two designs with the same pages and controls. Classic is the dark layout with the purple accent. Material is a layout in the homepage hero colors, with rounded cards, pill navigation and a blue header on each page. The choice is stored in `general.adminDesign` (`classic` or `material`, default `classic`) and applies to every staff member. An instance that saved the design under its earlier name, `blushie`, gets Material. The server writes the design onto the page as `data-admin-design`, so the login screen and the dashboard load in the right design without a flash.

Operators switch the design with the Design control at the bottom of the sidebar. The switch applies at once without reloading and saves through `PATCH /api/v9/admin/settings`. If the save fails, the previous design comes back. Staff without the operator right see the control but can't change it.

Material has a light and a dark mode. The Mode control under the design switch offers Light, Dark and System, and only shows while Material is on. The mode is a choice for each browser, kept in `localStorage` under `admin-scheme`, and System follows the operating system and updates when it changes. A small script in the page head applies the saved mode before the first paint.

Destructive actions ask in a styled dialog that names the action, such as Delete or Ban, and puts focus on Cancel. The unsaved-changes prompts that block navigation still use the browser dialog. Below 860 pixels the sidebar becomes a menu that slides in from the left and closes on Escape, on the backdrop and after choosing a page. A page that fails to load shows the error and a Try again button.

## Profiles and accounts

Profile controls cover usernames, display names, pronouns, bios, uploaded avatars and banners, profile colors, badges, instance rights, decorations, nameplates, effects and frames. Cosmetic selectors search local packs and render at most 100 matching options while keeping the current selection. Profile changes reach observers through the public user projection, so an open friend profile shows a changed banner.

With `MANAGE_USERS`, operators can also manage another user's pride badges, profile widget layout and client preferences. These routes keep the operator-target protection, the badge catalog validation and the widget eligibility rules. Every change writes a customization history entry with the actor, the target, the section and the changed field names, without raw preference values or secrets. Pride badge and widget changes commit together with their history entry. Preference writes keep the existing legacy and protobuf mutation flow and append the history entry after saving, so those two are not one transaction yet.

Admin user responses use an explicit projection that leaves out password hashes, session tokens, OAuth tokens, MFA secrets, private encryption keys, sealed backups and recovery codes. MFA reports only whether an authenticator is set up. Password-reset links are a separate explicit action that needs `SUPPORT_USERS`.

`PATCH /api/v9/admin/users/:user_id` checks each field: `disabled`, `suspended_until`, `account_standing` and `join_status` need `MODERATE_USERS`, `verified` needs `SUPPORT_USERS`, `rights` needs `OPERATOR`, and every other field needs `MANAGE_USERS`.

[admin-api-coverage.md](../development/admin-api-coverage.md) maps which API operations the dashboard covers.

## Removing spam accounts

The Users page has checkboxes on every row. The header checkbox selects the page, and once the whole page is selected a button selects every account that matches the search and filter, up to the newest 5,000. The bar above the list then disables or deletes the selected accounts. Disabling can also delete every message they sent, which needs `MANAGE_MESSAGES`. Deleting always removes their messages, because the database deletes them with the account. The confirmation names the exact number of accounts.

- `POST /api/v9/admin/users/bulk` takes `user_ids` (1 to 500), `action` (`delete` or `disable`), `delete_messages`, `ban` and `reason`, and needs `MODERATE_USERS`. Deleting also needs `MANAGE_USERS`, and accounts at or above the caller's staff level are skipped. The dashboard sends 100 ids per request and shows its progress. The response lists the processed ids, the skipped ids with a reason (`unknown`, `self`, `operator` or `failed`), the number of deleted messages and the number of ended sessions.
- `GET /api/v9/admin/users/bulk` returns the ids behind a search. It takes the same `q`, `ip` and `filter` as the user search.
- Your own account is always skipped, and operators are skipped unless you are an operator.
- Accounts are handled in batches of 50. Disabling sets `disabled`, ends every session with `SB_SESSION_REMOVE` and then deletes messages. Deleting goes through the same code as the single-account delete in the user drawer: it ends sessions, deletes messages, removes DMs and group DMs, hands owned servers to the member with the highest role or deletes them when nobody is left, removes server memberships with `GUILD_MEMBER_REMOVE` and deletes the account.
- Messages are deleted 500 at a time with one `MESSAGE_DELETE_BULK` per channel, so open clients drop them right away.
- The server log records who ran each bulk action and which ids it changed.

## IP addresses

Registration stores the address it came from in `users.registration_ip`, using the request address Express gives after the `security.trustedProxies` setting. Sessions keep the last address they were used from in `last_seen_ip`. Accounts made before this column existed show only their session addresses, and a session's address goes away when the session ends.

- The user drawer shows the registration address and every address the account's sessions used, with the last time each was seen, how many accounts share it and whether it is banned.
- Typing an address into the Users search, or passing `ip`, lists the accounts that registered on it or have a session from it. `::ffff:203.0.113.7` and `203.0.113.7` are the same address.
- The IP addresses view of the Users page, `GET /api/v9/admin/ips`, lists addresses with the most accounts first, with the number of accounts, how many registered there and when the address was last seen. `q` filters by the start of an address.
- Opening an address shows its accounts and removes all of them with the same bulk endpoint. It bans the address too unless you untick that.

## IP bans

IP bans are `instance_bans` rows with `ip_address` set. `GET /api/v9/admin/ips/bans` lists them, `POST` to the same path adds one and `DELETE /api/v9/admin/ips/bans/:ban_id` lifts one. Listing needs `VIEW_MODERATION`, adding and lifting need `MODERATE_USERS`, and the Users page lists them below the addresses.

- Registration from a banned address returns 403 before the captcha is checked, and so does password sign-in.
- Tokens already issued stop working when they are used from a banned address. The account that used one gets an instance ban of its own, which is how instance bans already spread. Lifting the address ban also lifts the bans it spread.
- You can't ban the address you are using.

## Servers, channels and roles

Server controls cover artwork, descriptions, locale, verification and content filtering, notifications, premium tier, NSFW and AFK settings and feature flags. "Manage channels and roles" edits channel names, topics, categories and slow mode, and role names, colors and permission bits. It also creates categories, text, voice and community channels and roles, with validated permissions and the instance limits. Lists report truncation above 1,000 resources.

## Shop

The catalog editors manage custom packs and items and local overrides for mirrored packs. The compact catalog response is serialized once per snapshot and supports private conditional ETags. Prices are always zero.

- Mirrored packs can get local names, summaries, order, banners and logos. The overrides sit on top of the local catalog and leave the vendor item metadata intact. Uploaded artwork is served locally. Reset restores the original metadata and artwork URLs and removes the local banner and logo files, without changing the pack's visibility. A hidden built-in category leaves the shop but keeps product lookup and equipped decorations working.
- Custom items can change position or move to another custom pack and keep their ID, artwork and settings. Equal positions and creation times sort by numeric ID.
- Names and summaries are trimmed. Blank names, fractional positions, invalid artwork, unknown palettes, excessive effect durations and excessive frame overflow return 400.
- Frame uploads prepare every new layer before deleting an old one, and a refused upload removes the layers it already accepted.
- Deleting a custom item or pack clears its avatar decoration, nameplate, profile effect and profile frame from global and server profiles in the same transaction. Deleted IDs are recorded in `store_item_deletions`, and PostgreSQL guards stop later profile writes from restoring them. Artwork removal starts only after the transaction commits.

## Sticker packs

The Sticker packs page manages the packs every account gets in the sticker picker, below the stickers of its servers. Packs imported from Discord and packs made on the instance are in one list and are edited the same way. [stickers.md](../self-hosting/stickers.md) covers importing Discord's catalog and its artwork. The routes are under `/api/v9/admin/sticker-packs` and need the operator right.

- A pack has a name, a description, an order number, a cover sticker and a "Show in the picker" switch. Packs sort by order number, lowest first, then by ID, oldest first. A new pack gets 0, so it comes after the imported packs until it gets a lower number.
- Hiding a pack takes it out of the picker. Messages that used its stickers keep them and the artwork stays served. Deleting a pack deletes its stickers and their artwork and removes those stickers from the messages that used them, so hide a pack to retire it.
- A pack without stickers stays out of the picker.
- "Add stickers" takes one or more PNG, APNG, GIF, WebP or Lottie JSON files of at most 4 MiB each, and each file becomes a sticker named after it. Other formats, such as JPEG, return 400. A Lottie file returns 400 when it names an address outside the file or an image it does not embed.
- A sticker has a name of 2 to 30 characters, a description of up to 100 characters, search words of up to 200 characters and an order number inside its pack. It can move to another pack and keeps its ID and artwork. Its artwork can be replaced, and browsers that already loaded the old artwork keep it for up to 6 hours.
- Moving or deleting the cover sticker of a pack resets the cover to the first sticker.
- The checkboxes in the list hide, show or delete several packs at once.
- A pack holds up to 200 stickers and an instance up to 500 packs.
- Lottie stickers show a placeholder in the dashboard, because it has no Lottie player. The client plays them.
- An open client fetches the packs again after an hour and picks up new and edited packs then. A hidden or deleted pack stays in an open client until it reloads.
- While `externalRequests.discordStickerPacks` is on, an instance with no packs at all imports Discord's catalog again. Hide the imported packs instead of deleting every pack, or turn that setting off first.

## Reports

The Reports page lists what people sent from the client's Report menus, newest first, filtered by status or by the reported user. The server decides what each report points at, so a reporter can't attach a server, channel or message they made up:

- A message report needs a message the reporter can see. The author, server and channel come from the stored message, not from the request.
- Server, discovery and directory reports blame the server's owner. Event reports blame the event's creator, and the reporter has to be in that server. App reports blame the app's owner.
- A stage report names a speaker only if that person is in the server.
- A user report keeps a server only when the reporter and the reported user are both members of it, and drops any channel or message id.
- Reporting the same thing again while the first report is open updates that report instead of adding a second one, so one account can't stack the count.

Message reports save the 15 messages before the reported one and the 10 after it, as they were at report time, so deleting the conversation later doesn't remove the context. In encrypted channels the reporter's client also shares the keys of the context messages it can read, and the server checks each one the same way as the reported message. A context message the reporter couldn't read is saved without its text.

The report drawer shows:

- how many open reports point at the same message or user and from how many people, with an option to close all of them at once;
- the reported user's join date, active and total violations, and how often they were reported and how often those reports were upheld;
- how many of the reporter's past reports were upheld or dismissed, with a "Mostly dismissed" badge for someone with at least 5 dismissed reports and three times as many dismissed as upheld.

## Slowmode

Sends in a slowmode channel serialize per user and channel across processes with a PostgreSQL transaction advisory lock. The send rechecks the cooldown and saves the message, read state, member and channel pointers and a successful-send marker in one short transaction. A failed send rolls these back and uses no cooldown. The marker expires after six hours, the longest channel slowmode, and the current channel setting decides how much cooldown remains. Deleting the last message does not reset the cooldown.

Slowmode applies to owners, administrators and members with Manage messages, Manage channels or Bypass slowmode. Turning on `limits.channel.allowSlowmodeBypass` in Site settings restores those permission exemptions. Edits and webhook messages do not use the cooldown. A rejected send returns HTTP 429 with code 20016 and `retry_after` in seconds, and the client shows its countdown and keeps the draft.

## System

The System page needs the operator right. It shows the bundled client and its patch check, link previews, voice and the Shop catalogue. The Link previews card reads `GET /admin/system/network`, which reports whether `PUBLIC_FETCH_PROXY` names a SOCKS5 proxy, says `direct`, is unset or is invalid, whether that proxy accepts a TCP connection within 2 seconds, and whether `externalRequests.thirdParty` is on. With the variable unset or invalid, link previews and components media fail, and the card says so.

## Performance

The Performance page needs the operator right. It reports this process's uptime, memory, event-loop delay, database connectivity, mean route latency, request counts, 5xx errors and rate limiting. These are process-lifetime numbers, not distributed telemetry or per-route percentiles. Overview counts refresh every 30 seconds, and the revision is read once at startup.

## Where settings live

Site settings expose user, guild, message and channel limits, default server features and the external request policy. Feature pages describe the settings they own:

- [signup.md](signup.md) for Cap mode and registration policy,
- [identity-moderation.md](identity-moderation.md) for blocked identity words,
- [loading-screen.md](loading-screen.md) for loading tips and the loading SVG,
- [announcements.md](announcements.md) for encrypted announcements,
- [e2ee.md](e2ee.md) for encryption rate limits,
- [external-services.md](../self-hosting/external-services.md) for GIF search and other outbound requests.

Third-party integrations need `externalRequests.thirdParty`, and configured provider keys alone do not bypass it. A missing collectibles snapshot does not trigger a GitHub download. Operators who set `COLLECTIBLES_EXTERNAL_REFRESH=true` and a source URL still get remote catalog refresh; that environment switch is separate from the dashboard policy. Everything else is in the configuration file described in [deploy.md](../self-hosting/deploy.md#configuration-file).

## AI moderation and reliable deletion

Reports includes a review-only AI queue for unencrypted server messages and attachments, with Groq or Gemini, explicit Hungarian and English coverage, source filters, scan status and retries. Admin account deletion commits cleanup atomically and treats post-commit notification outages separately. See [ai-moderation.md](ai-moderation.md) for setup, review controls, supported media and validation.
