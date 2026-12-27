# Third-party services

Dawgcord relies on a small number of outside providers to operate. This page lists each one, what it does and what information it can access. We will update this page before we start using a new provider.

| Service | Purpose | Information it can access | Location |
| --- | --- | --- | --- |
| **[Hosting provider]** | Hosts the servers that run Dawgcord | All data stored on our servers. Direct messages are stored only in encrypted form | [Country] |
| **cors.estrogen.delivery** | Media proxy for link previews. It fetches the pages behind links posted in server channels, and the images and videos shown in previews | The link or media URL, and the IP address of anyone who views the preview | Global |
| **Brevo** | Sends account verification and password-reset emails | Your email address and the content of the email | France (EU) |
| **Groq** | Automated moderation. It checks new server-channel messages and flags possible rule-breaking for a member of staff to review. It cannot remove content or act on accounts | Message text, attachment file names and up to three resized images from server channels. It never receives direct messages | United States |
| **Google Firebase Cloud Messaging** | Delivers push notifications to the Android app | Your device's notification token and the notification itself: the sender's name, the server and channel name and, for server messages, the beginning of the message. Nothing from encrypted DMs | Global |
| **Klipy** | Powers the GIF picker | The search terms you enter in the GIF picker. Requests are sent from our server, not from your device | Global |

## Embedded and optional services

- **Embedded players:** when a link preview contains a video from a site such as YouTube, pressing play may load that site's own player. The video site can then see your IP address and may set its own cookies, under its own privacy policy.
- **Browser push notifications:** if you turn on notifications in a browser, they are delivered through the push service operated by your browser's developer. That service sees the notification, which never includes the text of encrypted DMs.
- **Connected accounts:** if you link an account such as Spotify or YouTube in your settings, that service handles the sign-in and shares only what you authorize with Dawgcord. You can disconnect it at any time.
- **Discord's public assets:** our server may download standard assets, such as sticker packs and avatar decorations, from Discord's public content network. Discord sees our server's address, not yours.

## What we do not use

- No advertising networks.
- No third-party analytics or tracking.
- No third-party captcha. Our human verification runs on our own servers.
- No IP reputation or spam-list lookups for new accounts.

## Questions

If you have questions about any of these providers, contact [{{contact}}](mailto:{{contact}}). Our [Privacy Policy](/legal/privacy) explains how we handle your information more broadly.
