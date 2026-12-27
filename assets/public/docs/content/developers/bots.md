# Build your first bot

This walkthrough creates an application bot, verifies its token, and sends a simple message. You can run it on your computer or on a server. You do not need a framework for this first API check.

## 1. Create a bot application

1. Sign in to [Dawgcord](https://dawgcord.lol/).
2. Open the [Developer Portal](https://dawgcord.lol/developers) and create an application.
3. Configure its bot user, then copy the bot token from the application settings.
4. Invite the bot to a test server or channel. Grant only the permissions required for the actions you intend to test.

The portal UI may change as Dawgcord evolves; if a setting is named differently, use the current application settings rather than assuming another platform's UI is identical.

## 2. Save the token as a secret

On Linux or macOS, set an environment variable for the current terminal session:

```sh
export DAWGCORD_BOT_TOKEN='paste-your-bot-token-here'
```

In Windows PowerShell:

```powershell
$env:DAWGCORD_BOT_TOKEN = 'paste-your-bot-token-here'
```

Do not commit the token to Git. For a production service, configure it through your host's secret/environment-variable settings instead of storing it directly in a source file.

## 3. Verify authentication

This endpoint should return the bot user if the token and API access are valid:

```sh
curl --fail-with-body \
  https://dawgcord.lol/api/v10/users/@me \
  -H "Authorization: Bot $DAWGCORD_BOT_TOKEN"
```

If you get `401 Unauthorized`, check that the token is complete, current, and prefixed with `Bot ` in the header. If you get `403 Forbidden`, the bot may be missing access or permission. A `404` can mean the path is unsupported or incorrect; do not assume every Discord API route is implemented identically.

## 4. Send a message with Node.js

Requires a modern Node.js version with built-in `fetch`. Save this as `bot.mjs`:

```js
const token = process.env.DAWGCORD_BOT_TOKEN;
const channelId = process.env.DAWGCORD_CHANNEL_ID;

if (!token || !channelId) {
  throw new Error("Set DAWGCORD_BOT_TOKEN and DAWGCORD_CHANNEL_ID first.");
}

const response = await fetch(
  `https://dawgcord.lol/api/v10/channels/${encodeURIComponent(channelId)}/messages`,
  {
    method: "POST",
    headers: {
      Authorization: `Bot ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ content: "Hello from my Dawgcord bot!" }),
  },
);

if (!response.ok) {
  const details = await response.text();
  throw new Error(`Dawgcord returned ${response.status}: ${details}`);
}

console.log("Message sent:", await response.json());
```

Set `DAWGCORD_CHANNEL_ID` to a channel the bot can access and run `node bot.mjs`. This example uses the common create-message route; test it on a private channel first and verify current permissions/feature support on your instance.

## 5. Add events only when you need them

A bot that only posts scheduled messages can use REST on a timer. A bot that reacts to messages, joins, or other events usually needs a persistent gateway connection. For a gateway-based bot, make sure your library supports the Dawgcord endpoints/behaviour you are targeting, and implement:

- heartbeat and reconnect/resume handling;
- exponential backoff when connections fail;
- the minimum intents needed for your feature;
- safe shutdown and logging with tokens redacted.

Do not assume a gateway URL or set of intents from an unrelated server is guaranteed to work on Dawgcord. Check the live connection configuration and response payloads.

## Common problems

| Result | What to check |
|---|---|
| `401` | Token typo, rotated/revoked token, or missing `Bot ` prefix. |
| `403` | Missing channel permission, role access, or endpoint permission. |
| `404` | Wrong ID/path, or an API route not supported by this Dawgcord version. |
| `429` | Rate limit. Respect `Retry-After` and avoid tight retry loops. |
| Network/TLS error | Confirm HTTPS, DNS, outbound access and system time. |

For help, provide the endpoint and status code with the token and user data removed. Never paste a token into public logs or support chats.
