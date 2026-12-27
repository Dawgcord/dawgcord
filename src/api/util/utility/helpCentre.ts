/* SPDX-License-Identifier: AGPL-3.0-only */

export interface HelpCategory {
    id: string;
    title: string;
    blurb: string;
    icon: string;
}

export interface HelpArticle {
    slug: string;
    category: string;
    title: string;
    summary: string;
    body: string;
    popular?: boolean;
}

const icon = (d: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

export const HELP_CATEGORIES: HelpCategory[] = [
    { id: "getting-started", title: "Getting started", blurb: "Make an account, find your friends and learn your way around.", icon: icon('<path d="M5 12h14M13 6l6 6-6 6"/>') },
    { id: "account", title: "Account & security", blurb: "Sign-in, two-factor, passwords and keeping your account yours.", icon: icon('<rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>') },
    { id: "servers", title: "Servers, roles & moderation", blurb: "Run a server, set up roles and keep it safe from raids.", icon: icon('<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20a6 6 0 0 1 12 0M14 20a4.5 4.5 0 0 1 7-3.7"/>') },
    { id: "voice", title: "Voice, video & activities", blurb: "Calls, screen share, activities and fixing sound problems.", icon: icon('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>') },
    { id: "safety", title: "Safety & privacy", blurb: "Reporting, blocking, encrypted DMs and how we handle your data.", icon: icon('<path d="M12 3 5 6v6c0 4 3 7.5 7 9 4-1.5 7-5 7-9V6z"/>') },
    { id: "apps", title: "Apps & downloads", blurb: "Desktop, Android, iPhone and the web app.", icon: icon('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>') },
];

export const HELP_ARTICLES: HelpArticle[] = [
    {
        slug: "create-an-account",
        category: "getting-started",
        title: "Creating your __INSTANCE_NAME__ account",
        summary: "Sign up with your email address and verify it.",
        popular: true,
        body: `<p>Open <a href="/register">the sign-up page</a> or the app and fill in your email address, a display name, a username and a password.</p>
<ol><li>Use an email address you can open: it's how you sign in and how you get your account back.</li><li>Pick a strong password you don't use anywhere else.</li><li>Open the link in the verification email. Until you do, you can read but not post, join servers or call.</li></ol>
<p>Everything on __INSTANCE_NAME__ is free. There is nothing to buy and no paid tier.</p>`,
    },
    {
        slug: "sign-in-with-email",
        category: "account",
        title: "Signing in with your email address",
        summary: "Why usernames no longer work on the sign-in screen.",
        popular: true,
        body: `<p>You sign in with the <strong>email address</strong> on your account and your password. Usernames can't be used to sign in any more: they're public, so anyone could try guessing passwords against them.</p>
<p>If you don't remember which email you used, try <a href="/reset">resetting your password</a> with each address you own. If your account has no email address, write to support from the address you'd like to add.</p>`,
    },
    {
        slug: "two-factor-authentication",
        category: "account",
        title: "Turning on two-factor authentication (2FA)",
        summary: "Add a second step to sign-in with an authenticator app or a security key.",
        popular: true,
        body: `<p>Two-factor authentication asks for a code from your phone, or a security key, every time someone signs in to your account. Even if your password leaks, nobody gets in without it.</p>
<ol><li>Open <strong>User Settings → My Account</strong>.</li><li>Choose <strong>Enable Two-Factor Auth</strong> and scan the QR code with an authenticator app.</li><li>Type the 6-digit code to finish, and save your backup codes somewhere safe.</li></ol>
<p>Staff accounts need 2FA to use the admin panel.</p>`,
    },
    {
        slug: "account-got-hacked",
        category: "account",
        title: "I think someone got into my account",
        summary: "Lock them out, then make it harder next time.",
        popular: true,
        body: `<ol><li><strong>Change your password</strong> in User Settings → My Account. This signs out every other device straight away.</li><li>Open <strong>User Settings → Devices</strong> and log out anything you don't recognise.</li><li>Turn on <a href="/help/articles/two-factor-authentication">two-factor authentication</a>.</li><li>If you can't sign in any more, use <a href="/reset">password reset</a> with your email address.</li></ol>
<p>Most stolen accounts come from one of these:</p>
<ul><li><strong>QR code scams</strong>: someone asks you to scan a QR code "to verify" or "for a free gift". Scanning a login QR code signs <em>them</em> in as you. Only scan a QR code shown on your own computer's login screen.</li><li><strong>Fake login pages</strong>: always check the address bar says the real site before typing your password.</li><li><strong>Programs or scripts</strong> someone asks you to run or paste into the console. They can copy your sign-in token.</li></ul>
<p>If your account was used to damage a server, tell that server's owner and <a href="/report">send a report</a> so staff can look at it.</p>`,
    },
    {
        slug: "devices-and-sessions",
        category: "account",
        title: "Seeing and logging out your devices",
        summary: "Check where you're signed in and remove old sessions.",
        body: `<p><strong>User Settings → Devices</strong> lists every device signed in to your account with its rough location and when it was last used. Log out any you don't recognise.</p>
<p>Changing your password logs out every other device at once.</p>`,
    },
    {
        slug: "reset-password",
        category: "account",
        title: "Resetting a forgotten password",
        summary: "Get a reset link sent to your email.",
        body: `<p>On the sign-in screen choose <strong>Forgot your password?</strong>, or open <a href="/reset">the reset page</a>, and enter your account's email address. Open the link in the email within an hour and choose a new password.</p>`,
    },
    {
        slug: "create-a-server",
        category: "servers",
        title: "Creating and setting up a server",
        summary: "Make a server, add channels and invite people.",
        body: `<ol><li>Press <strong>+</strong> at the bottom of the server list and choose a template or start from scratch.</li><li>Add text and voice channels with the <strong>+</strong> next to a category.</li><li>Right-click the server icon and choose <strong>Invite People</strong> to get a link.</li></ol>`,
    },
    {
        slug: "roles-and-permissions",
        category: "servers",
        title: "Roles and permissions explained",
        summary: "Who can do what, and why role order matters.",
        popular: true,
        body: `<p>Roles give members permissions. A member has every permission from every role they hold, and channel overrides can allow or deny things per channel.</p>
<ul><li><strong>Role order matters.</strong> People can only manage roles, kick or ban members whose highest role is below their own.</li><li>Nobody can give a role a permission they don't have themselves.</li><li><strong>Administrator</strong> bypasses every channel override. Only give it to people you'd trust with the whole server.</li></ul>
<p>Give moderators only what they need: <em>Kick</em>, <em>Ban</em> and <em>Timeout</em> are usually enough. <em>Manage Server</em>, <em>Manage Roles</em> and <em>Administrator</em> are the permissions that can wreck a server.</p>`,
    },
    {
        slug: "protecting-your-server",
        category: "servers",
        title: "Protecting your server from raids and nukes",
        summary: "Limits that stop one account from wiping a server.",
        popular: true,
        body: `<p>If someone with moderator permissions goes rogue, or their account is stolen, they could try to ban everyone or delete every channel. __INSTANCE_NAME__ limits how fast that can happen:</p>
<ul><li>More than <strong>15 bans or kicks a minute</strong> from one moderator, or more than <strong>6 channel or role deletions a minute</strong>, pauses all their destructive actions in that server for 10 minutes.</li><li>The server owner isn't limited for bans and kicks, so you can still clear out a raid.</li></ul>
<p>To be safe: keep the moderator list short, ask moderators to turn on <a href="/help/articles/two-factor-authentication">2FA</a>, and check the <strong>Audit Log</strong> in Server Settings to see who did what. If something already happened, the bans can be undone from Server Settings → Bans.</p>`,
    },
    {
        slug: "join-voice",
        category: "voice",
        title: "Joining a voice channel",
        summary: "Talk, share your screen and start an activity.",
        body: `<p>Click a voice channel to join. Use the buttons at the bottom of the channel list to mute, deafen, turn on your camera, share your screen or start an activity together.</p>`,
    },
    {
        slug: "voice-keeps-reconnecting",
        category: "voice",
        title: "Voice keeps disconnecting or reconnecting",
        summary: "What to check when calls drop.",
        popular: true,
        body: `<p>A short network blip no longer kicks you out of voice: your seat in the call is kept while the app reconnects. If calls still drop:</p>
<ul><li>Update the app to the latest version from <a href="/download/">the download page</a>.</li><li>Switch from mobile data to Wi-Fi, or the other way round, and see if it changes.</li><li>Turn off VPNs and battery savers that put the app to sleep.</li><li>In Voice & Video settings, choose your microphone and speakers directly instead of "Default".</li></ul>`,
    },
    {
        slug: "report-a-user",
        category: "safety",
        title: "Reporting a user, message or server",
        summary: "Tell our safety team about something that breaks the rules.",
        popular: true,
        body: `<p>Right-click a message or profile and choose <strong>Report</strong>, or use <a href="/report">the report form</a>. Reports go to __INSTANCE_NAME__ staff, not to the person you report.</p>
<p>If you're in danger, contact your local emergency services first.</p>`,
    },
    {
        slug: "block-someone",
        category: "safety",
        title: "Blocking someone",
        summary: "Stop someone from messaging you.",
        body: `<p>Open their profile, press the <strong>⋯</strong> menu and choose <strong>Block</strong>. They can't send you direct messages or friend requests, and their messages in shared servers are hidden.</p>`,
    },
    {
        slug: "encrypted-dms",
        category: "safety",
        title: "End-to-end encrypted direct messages",
        summary: "How encrypted DMs work and how to keep your key safe.",
        body: `<p>Direct messages can be end-to-end encrypted: only you and the people in the conversation can read them, not the server and not staff. Back up your key in Privacy & Safety so you can read old messages on a new device.</p>`,
    },
    {
        slug: "appeal-a-ban",
        category: "safety",
        title: "Appealing an account suspension",
        summary: "Ask staff to look at a decision again.",
        body: `<p>If your account was limited or suspended, open <a href="/appeal">the appeal page</a>, sign in with your email address and explain what happened. Staff read every appeal.</p>`,
    },
    {
        slug: "screen-share-quality",
        category: "voice",
        title: "Choosing screen share quality",
        summary: "Pick the resolution and frame rate before you go live.",
        popular: true,
        body: `<p>When you press <strong>Share Your Screen</strong>, __INSTANCE_NAME__ asks for the quality first: 480p, 720p, 1080p, 1440p or Source, at 15, 30 or 60 frames per second. Your choice is remembered for next time.</p>
<ul><li>In the desktop app the quality is part of the window picker.</li><li>In a browser (Firefox included) a small quality window appears, then your browser asks what to share.</li><li>Higher settings need a faster connection. If viewers see stutter, try 720p at 30 FPS.</li></ul>
<p>Everyone can stream at every quality. Nothing is locked behind a subscription.</p>`,
    },
    {
        slug: "connections",
        category: "account",
        title: "Connecting your other accounts",
        summary: "Show your GitHub, Steam, Bluesky, Last.fm, your own website and more on your profile.",
        body: `<p>Open <strong>User Settings → Connections</strong> and pick an account to link. You can connect GitHub, Steam, Bluesky, Roblox, Bungie, Last.fm, Reddit, Twitch and others, and you can prove you own a website by adding a DNS record.</p>
<ul><li>Turn <strong>Display on profile</strong> off to keep a connection private.</li><li>Link Last.fm to show what you're listening to as your activity.</li><li>To verify a domain, add the TXT record shown in the dialog to your domain's DNS, then press <strong>Verify</strong>. DNS changes can take a few minutes to show up.</li></ul>`,
    },
    {
        slug: "profile-privacy",
        category: "safety",
        title: "Who can see your profile",
        summary: "Limit your profile to friends and people you share servers with.",
        body: `<p>In your privacy settings you can choose who sees your full profile. People outside that group only see your name and avatar, not your bio, connections or badges.</p>`,
    },
    {
        slug: "typing-indicator",
        category: "getting-started",
        title: "Customising your typing indicator",
        summary: "Change the \u201cis typing\u201d text and emoji others see.",
        body: `<p>Open your profile editor and choose <strong>Typing indicator</strong>. Pick a style, write your own text and choose an emoji from the picker. Friends see it whenever you're typing.</p>`,
    },
    {
        slug: "download-the-app",
        category: "apps",
        title: "Downloading the apps",
        summary: "Windows, macOS, Linux, Android and iPhone.",
        body: `<p>Get every app from <a href="/download/">the download page</a>. You can also use __INSTANCE_NAME__ in your browser without installing anything.</p>`,
    },
    {
        slug: "is-it-free",
        category: "getting-started",
        title: "Does __INSTANCE_NAME__ cost anything?",
        summary: "No. Every feature is free.",
        body: `<p>No. There's no paid tier, no boosts to buy and no shop prices: every feature is free for everyone.</p>`,
    },
    {
        slug: "join-the-team",
        category: "getting-started",
        title: "Applying to be a moderator or staff member",
        summary: "How to apply through a ticket on the official server.",
        body: `<p>See <a href="/careers">open roles</a>. To apply, join the official __INSTANCE_NAME__ server and open a ticket in the applications channel.</p>`,
    },
];

export const helpArticle = (slug: string) => HELP_ARTICLES.find((article) => article.slug === slug);
export const helpCategory = (id: string) => HELP_CATEGORIES.find((category) => category.id === id);
