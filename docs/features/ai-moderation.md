# AI moderation and account deletion update

This update builds on the moderation and email fix archive. Email fixes, server bans, unbanning, recent message activity and existing rules remain available.

## Install on the VPS

Extract the ZIP and copy the contents of its `meowcord` directory over the existing `/opt/meowcord` source directory. Keep the existing `.env`, `config.json`, JWT keys, Docker volumes and stored files. Take your usual database backup before rebuilding.

Append one of these configurations to the existing `.env`. Do not replace the entire file with `.env.example`.

For Groq:

```dotenv
AI_MODERATION_ENABLED=true
AI_MODERATION_PROVIDER=groq
GROQ_API_KEY=your_groq_key
AI_MODERATION_GROQ_MODEL=qwen/qwen3.8-27b
```

For Gemini:

```dotenv
AI_MODERATION_ENABLED=true
AI_MODERATION_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_key
AI_MODERATION_GEMINI_MODEL=gemini-3.8-flash
```

Both keys can be stored in `.env`; only the selected provider is used. Change `AI_MODERATION_PROVIDER` and recreate the container to switch. A plain Docker restart does not reload Compose environment values.

```bash
cd /opt/meowcord
docker compose up -d --build server
docker compose logs --tail=100 server
```

The AI queue migration runs at startup. Leave `APPLY_DB_MIGRATIONS` enabled. Source installations instead need `bun install`, `bun run build:src` and a process restart with the new environment.

## Review messages

Open `/admin`, then Reports. Select AI moderation in Report source. Open a report to see its saved message revision, attached media, detected language, categories, explanation, provider and model. Dismiss false positives. To remove a confirmed violation, select Delete reported message and resolve the report. Removal requires `MANAGE_MESSAGES`; reviewing reports requires `MANAGE_USERS`. Decisions record the reviewer, time and note. Nothing is automatically removed or banned.

New unencrypted server messages and edits enter a durable database queue. Existing messages are not swept automatically. Use Scan latest 100 messages with a server ID to submit a bounded historical batch. This requires `MANAGE_GUILDS` as well as `MANAGE_USERS`. Duplicate message revisions do not create duplicate flags. Review a newer flag if the message has changed; removal from an older AI snapshot returns 409 rather than deleting different content.

The status card shows the selected provider, whether a key is configured, queued/running counts and the latest 20 failures. Configuration status does not prove that a key is valid. A scan gets three attempts with backoff. Failed scans keep their evidence and can be retried from Reports after fixing the key, model, quota or network issue. Restarted workers reclaim expired running jobs. Malformed responses, HTTP errors and timeouts never count as clean verdicts.

## Coverage and limits

The classifier explicitly evaluates Hungarian, English, mixed language, missing Hungarian accents, Hungarian suffixes, leetspeak and obfuscated slurs. Categories cover hate, targeted harassment, threats, suspected exploitation or harmful illegal activity, scams, doxxing, explicit sexual material, graphic violence, self-harm encouragement and spam. Its instructions distinguish ordinary Hungarian swearing and neutral identity terms from targeted abuse. A confidence score is a model estimate, not proof or a legal determination.

Text and supported image bytes are sent to the selected external provider only when moderation is enabled and its key is configured. Private DMs, group DMs, ephemeral replies and encrypted content are excluded. Document this server-message processing in your instance privacy information. AI can miss abuse and flag harmless content, so every flag requires a human decision. No live provider accuracy test was possible without your API key.

Only actual stored message attachments are read for image scanning. The worker does not fetch user-controlled URLs or follow embed links. JPEG, PNG, WebP and the first GIF frame are supported. Inputs are limited to 8 MiB and 16 million pixels per image, resized to at most 1024 by 1024, and sent as PNG. At most three images are sent per message. Unsupported files, additional images and remaining animation frames generate manual-review flags even when the scanned text is clean. Videos up to 20 MiB are intended to be scanned through up to three representative frames sampled across the clip with ffprobe/ffmpeg; audio is not assessed and frames between samples may be missed. If video tools are unavailable or extraction fails, media requires human review. Audio, PDFs, SVGs, external linked media and full animated-image timelines are not AI-scanned.

Clean completed jobs discard message snapshots. AI reports retain flagged snapshots for review, including after message edits. Failed jobs retain their snapshots for retry. Completed job metadata expires after seven days; reports remain until managed by staff. Images are referenced by their original attachment, not copied into an independent archive, and can become unavailable after removal.

## Deletion fix

Admin deletion locks the target account and commits the ban, direct/group-message cleanup, server ownership changes, membership cleanup, optional foreign-key references, settings and account deletion in one transaction. Optional emoji-creator, ban-executor, team-owner and similar restrictive references are cleared before deleting the account. A surviving server transfers to an active member, ranked by highest role position. A sole-member server is deleted. Nonempty group DMs transfer ownership to a remaining recipient. The existing behavior of removing the deleted user's messages and direct-message conversations is preserved.

An error before commit rolls back the changes. Repeating deletion of an already missing account succeeds. Gateway notification failures after commit are logged without turning successful deletion into a 500 response. Existing operator protections remain enforced. Expected invalid-token responses still reject deleted accounts with 401; routine authentication rejections no longer repeatedly print stack traces. Set `LOG_AUTH=true` temporarily for authentication diagnostics.

## Validation

The TypeScript build, changed-source lint, admin JavaScript bundling and focused regression tests pass. Database checks use an isolated PostgreSQL-compatible database and cover restrictive references, guild ownership, sole-member deletion, group ownership, idempotent migration, rollback after an injected failure, notification outages, queue claims, deduplication and creation of Hungarian evidence reports.

Run the database regression on a test PostgreSQL service, after building:

```bash
ADMIN_DELETION_TEST_DATABASE=postgres://testuser:testpassword@localhost/testdb bun test scripts/tests/admin-user-deletion.postgres.cjs
```

It creates and drops only a uniquely named schema. The broad suite recorded 1,055 passes, 85 skips and the same 18 failures as the original archive. The 35 focused regression tests pass. This update does not claim to fix unrelated features. No live VPS deployment, browser end-to-end encryption probe or real Groq/Gemini classification was performed.

Provider references: [Groq vision](https://console.groq.com/docs/vision), [Gemini image understanding](https://ai.google.dev/gemini-api/docs/image-understanding), [Gemini structured output](https://ai.google.dev/gemini-api/docs/structured-output), [Gemini model availability](https://ai.google.dev/gemini-api/docs/deprecations).


## Exemptions, names and the admin page

- **Staff are never scanned.** An account with an instance staff role or any staff right is skipped when the message is queued and again when the scan runs, so someone made staff while a job waits is still skipped. Bots and apps are skipped too. Server owners and a list of user IDs can be exempted as well (Rules and exemptions).
- **Member names are hidden.** Usernames, display names and nicknames of the server's members that appear in a message as whole words are replaced by `[name]` before the AI reads it, and the prompt tells the model to ignore them. This stops a name such as "blackhu" being read as a slur. The saved report keeps the real text for reviewers.
- **Safe words.** Words staff add (from a report's "Mark safe" box or the rules list) are hidden the same way.
- **Confidence.** A flag below its category's confidence is dropped and never becomes a report. Defaults are 60% overall, with higher bars for hate (80%), harassment, spam, scams and illegal activity. Unscanned media and provider blocks always go to a human.
- **Servers.** Scanning is on for every server unless switched off on the AI Moderation page. Settings are stored in `ai_moderation_settings` and `ai_moderation_guilds` (migration `1793500000000-AiModerationSettings`).
- **Scans.** The page lists servers with a search; a scan takes a server, an optional channel, a count up to 500 and a time window, and Preview shows what would be queued first.
- **Results and testing.** The page shows scans, flags, dismissals and the false positive rate for the last 1 to 30 days, and a Test a message box shows what the AI would read and decide without saving anything.

Rights: reading needs `VIEW_MODERATION`; safe words, server switches and testing need `MODERATE_USERS`; changing the rules and scanning history need `MANAGE_USERS` (scanning also `MANAGE_GUILDS`).
