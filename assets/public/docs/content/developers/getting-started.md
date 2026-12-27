# Developer overview

Dawgcord is built on an API and gateway model familiar to developers who have worked with Discord-style chat systems. You can create an application, attach a bot identity, and use the REST API to automate messages or connect your own services. Dawgcord's implementation is not guaranteed to support every Discord API feature or third-party library, so verify the endpoints and capabilities your integration depends on.

## The quick path

1. **Sign in to Dawgcord** at [dawgcord.lol](https://dawgcord.lol/).
2. Open the [Developer Portal](https://dawgcord.lol/developers) and create an application.
3. Add or configure a bot user in the application, then copy the bot token.
4. Invite the bot to a server or conversation only with the permissions it needs.
5. Follow [Build your first bot](/developers/bots) to call the API and send a test message.

## API endpoints

The public REST API uses the versioned base URL:

```
https://dawgcord.lol/api/v10
```

Authenticate bot requests with the `Authorization` header using the `Bot` scheme. Use the endpoint's required permissions and request body, and check the HTTP status code before treating a call as successful.

## Keep credentials safe

- Treat a bot token like a password. Keep it in an environment variable or secret manager; never put it in browser JavaScript, a mobile app, a public repository, a screenshot, or a support ticket.
- Do not ask users to send you their login token, password, encryption recovery code, or safety number.
- Give a bot only the permissions it needs. A bot that only posts updates should not be given administrator permissions.
- If a token was exposed, regenerate it in the Developer Portal and update your deployment's secret immediately.
- Use HTTPS for API calls and validate input before posting data to channels.

## Gateway versus REST

Use the **REST API** for discrete actions such as looking up the bot's identity or creating a message. A **gateway connection** is for live events and state updates; it needs a reconnect/heartbeat strategy and correct event intents. Start with REST, then add gateway events only if the bot must react in real time. The gateway URL and supported intents should be taken from the current Dawgcord client/configuration and gateway responses rather than hard-coded from a different service.

## Links

- [Developer Portal](https://dawgcord.lol/developers)
- [Build your first bot](/developers/bots)
- [OAuth2 and integrations](/developers/oauth2)
- [Download Dawgcord](/install/download)
- [Encryption and your messages](/guides/encryption)

Questions? Contact [{{contact}}](mailto:{{contact}}). When you report an API issue, include the endpoint, HTTP status, request ID if available, and a redacted response body—never the token.
