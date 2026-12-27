# OAuth2 and integrations

OAuth2 lets an integration request narrowly scoped access to an account without asking the user to give the integration their password. Configure your integration through the [Developer Portal](https://dawgcord.lol/developers), and validate the exact scopes and callback behaviour supported by the current Dawgcord deployment.

## Basic setup checklist

1. Create an application in the Developer Portal.
2. Register the exact HTTPS redirect URL your app will use. Local development callbacks should only be enabled for local testing.
3. Request only the scopes required for the feature you provide.
4. Keep the client secret on your server. Do not embed confidential OAuth client secrets in browser or mobile code.
5. Validate the callback's `state` value to protect against cross-site request forgery, and validate the returned authorization code on your server.
6. Store refresh/access tokens as secrets, limit their access, and provide a way to revoke them.

## Bot auth is different

For bot API calls, use the bot token with the `Authorization: Bot ...` scheme. OAuth2 authorization is for user consent and integrations; it is not a reason to collect a user's password, login token, or encryption recovery code.

## Compatibility notes

OAuth2 endpoints, supported scopes, bot permissions, and gateway intents can vary by Dawgcord version. Verify the options exposed by the portal and the server you target before publishing your integration. Do not assume every permission or scope supported elsewhere is implemented here.

See also: [Developer overview](/developers/) and [Build your first bot](/developers/bots).
