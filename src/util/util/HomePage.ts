/* SPDX-License-Identifier: AGPL-3.0-only */
import fs from "node:fs";
import path from "node:path";
import { Config } from "./Config";
import { PUBLIC_ASSETS_FOLDER } from "./Constants";
import { brandImageUrls, brandPage, instanceName } from "./Branding";
import { availableReleases, detectPlatform, packageUrl, DOWNLOAD_ARROW, GUIDE_ARROW, Platform, PLATFORM_ICONS, PLATFORM_INFO, PLATFORM_ORDER, primaryFor, Release } from "./Releases";

const escapeHtml = (text: string) => text.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Absolute URLs (the iOS guide) and site paths pass through; release files use the short pkgs URL,
// with /download/<file> as the fallback.
const linkHref = (href: string) => escapeHtml(href.startsWith("/") || /^https?:\/\//i.test(href) ? href : (packageUrl(href) ?? `/download/${encodeURI(href)}`));

const platformLinks = (releases: Release[], current: Platform) => {
    const links: string[] = [];
    const add = (platform: Platform, href: string, label: string, download: boolean) => {
        const note = primaryFor(platform, releases).note;
        links.push(
            `<a href="${linkHref(href)}"${download ? " download" : ""}${platform === current ? " data-current" : ""} data-platform="${platform}" data-note="${escapeHtml(note)}">${PLATFORM_ICONS[platform]}<span>${escapeHtml(label)}</span></a>`,
        );
    };
    const find = (id: Platform) => releases.find((r) => r.id === id);
    const windows = find("windows");
    if (windows) add("windows", windows.files[0].href, "Windows", true);
    const mac = find("macos")?.files.find((f) => f.kind === "dmg");
    if (mac) add("macos", mac.href, "macOS", true);
    const linux = find("linux");
    for (const [kind, label] of [
        ["appimage", "Linux AppImage"],
        ["flatpak", "Linux Flatpak"],
        ["deb", "Linux .deb"],
    ]) {
        const file = linux?.files.find((f) => f.kind === kind);
        if (file) add("linux", file.href, label, !file.open);
    }
    const android = find("android");
    if (android) add("android", android.files[0].href, "Android", true);
    if (find("ios")) add("ios", "https://docs.dawgcord.lol/install/ios", "iPhone & iPad", false);
    return links.join("");
};

export const homePage = (userAgent = "", platformHint = "", siteOrigin = "https://dawgcord.lol") => {
    const { general, register } = Config.get();
    const name = escapeHtml(instanceName());
    const closed = register.disabled || !register.allowNewRegistration;
    const iconPath = brandImageUrls().icon ?? "/static/logo.png";
    let iconUrl: string;
    try {
        iconUrl = new URL(iconPath, new URL(siteOrigin).origin).toString();
    } catch {
        iconUrl = `https://dawgcord.lol${iconPath}`;
    }
    const inviteOnly = !closed && register.requireInvite;
    // This is the public support contact, not the outbound email sender configured by the operator.
    const email = "support@dawgcord.lol";
    const contact = `<a href="mailto:${email}">${email}</a>`;

    const actions = `<a class="button button-primary" href="/register" data-create-account>Create account</a><a class="button button-secondary" href="/login" data-sign-in>Sign in</a>`;
    const joinNote = closed
        ? "New accounts are closed right now. Existing accounts can still sign in."
        : inviteOnly
          ? "You need an invite link from someone already here to create an account."
          : "Signing up takes a minute. No phone number required.";

    const joinAnswer = closed
        ? `<p>${name} isn't taking new accounts right now. If you have a question, contact ${contact}.</p>`
        : inviteOnly
          ? `<p>Ask someone who already has an account for an invite link, then open it to create yours. Accounts created without an invite are turned away.</p>`
          : `<p>Choose <a href="/register">Create account</a>, pick a username and password, and complete the short verification check. An email address is only needed if this instance asks for one.</p>`;

    const faq: [string, string][] = [
        [
            `What is ${name}?`,
            `<p>${name} is a place for communities to chat with text channels, direct messages, voice and video. Make an account, find your people, and build a space of your own.</p>`,
        ],
        [
            "Is this Discord?",
            `<p>No. ${name} is an independent service with its own accounts, servers and data. A Discord account won't sign you in here, and nothing you send here goes to Discord.</p>`,
        ],
        ["How do I join?", joinAnswer],
        [
            "Does it cost anything?",
            "<p>No. Dawgcord is free. There are no paid tiers, no ads and no subscriptions, and every account gets the same features.</p>",
        ],
        [
            "Where can I use it?",
            `<p>In any modern browser, with nothing to install. There are also apps for Windows, macOS, Linux and Android, and an iPhone and iPad version you install with SideStore or AltStore. Your account, servers and messages are the same everywhere. <a href="/download/">See all downloads.</a></p>`,
        ],
        [
            "Can I talk in voice and share my screen?",
            "<p>Yes. Voice channels, video calls and screen sharing work in the browser and in the apps. Your browser or system will ask for permission to use the microphone, camera and screen the first time.</p>",
        ],
        [
            "Who can read my messages?",
            `<p>Direct messages and group DMs are end-to-end encrypted. Depending on your recovery settings, a protected recovery copy of your key backup may exist to help you restore your history, and you can choose a stricter setting that keeps it out of the operators' reach. Messages in server channels are not end-to-end encrypted, so server moderators and the team can read them, and new ones may be checked by automated moderation that flags possible rule-breaking for a person to review. It never looks at DMs. <a href="https://docs.dawgcord.lol/guides/encryption">Read how encryption and recovery work.</a></p>`,
        ],
        [
            "How do I report someone?",
            `<p>Use Report on a message or profile in the app, or send a report from the <a href="/report">report form</a> even if you aren't signed in. Our team reviews every report, and the person you report is never told who sent it. The <a href="/guidelines">Community Guidelines</a> explain what we act on.</p>`,
        ],
        [
            "My account was restricted. What can I do?",
            `<p>Open the <a href="/appeal">appeals page</a>, sign in, and you'll see the reason for the restriction and can ask for a review. Each restriction can be appealed once. If you can't sign in at all, write to ${contact}.</p>`,
        ],
        [
            "Can I build a bot or an app?",
            `<p>Yes. Create an application in the <a href="/developers">Developer Portal</a> to get a bot token or use OAuth2 to sign users in. The <a href="https://docs.dawgcord.lol/developers">developer guides</a> walk through your first bot and choosing scopes.</p>`,
        ],
        [
            "What do you know about me?",
            `<p>Only what's needed to run the service. The <a href="/privacy">Privacy Policy</a> lists what we collect and why, and <a href="/third-parties">Third-party services</a> lists the outside services that help run ${name} and what each of them can see. There are no ad networks and no third-party analytics.</p>`,
        ],
        [
            "Something isn't working. Is it down?",
            `<p>Check the <a href="/status">status page</a> for live service health and the last 90 days of uptime. If everything looks fine and you still have trouble, contact ${contact}.</p>`,
        ],
        [
            `Who runs ${name}?`,
            `<p>${name} is operated independently. You can reach the support team at ${contact}. For the details, read the <a href="/terms">Terms of Service</a>, <a href="/privacy">Privacy Policy</a> and <a href="/guidelines">Community Guidelines</a>.</p>`,
        ],
    ];

    const configuredDescription = general.instanceDescription?.trim();
    const description = configuredDescription ? escapeHtml(configuredDescription) : "A home for your communities, late-night conversations, and all the little moments in between.";
    const releases = availableReleases();
    const current = detectPlatform(userAgent, platformHint);
    const primary = primaryFor(current, releases);
    const primaryButton = `<a class="button button-primary button-big" href="${linkHref(primary.href)}"${primary.download ? " download" : ""} data-download-primary>${PLATFORM_ICONS[primary.platform]}<span data-i18n="dl_${primary.platform}">${escapeHtml(primary.label)}</span>${primary.download ? DOWNLOAD_ARROW : GUIDE_ARROW}</a>`;
    const heroDownload = `<div class="hero-cta-pair">${primaryButton}<a class="button button-secondary button-big" href="/download/" data-other-platforms><span data-i18n="otherPlatforms">Other platforms</span>${GUIDE_ARROW}</a></div>`;
    const platforms = PLATFORM_ORDER.filter((platform) => platform === "web" || releases.some((release) => release.id === platform));
    const platformIcons = platforms.map((platform) => `<span title="${escapeHtml(PLATFORM_INFO[platform].name)}">${PLATFORM_ICONS[platform]}</span>`).join("");
    const platformNames = escapeHtml(platforms.map((platform) => PLATFORM_INFO[platform].name).join(", "));
    const page = fs.readFileSync(path.join(PUBLIC_ASSETS_FOLDER, "index.html"), "utf8");
    return brandPage(
        page
            .replaceAll("__HERO_DOWNLOAD__", heroDownload)
            .replaceAll("__PLATFORM_ICONS__", platformIcons)
            .replaceAll("__PLATFORM_NAMES__", platformNames)
            .replaceAll("__DOWNLOAD_PRIMARY__", primaryButton)
            .replaceAll("__DOWNLOAD_SECONDARY_HIDDEN__", primary.platform === "web" ? " hidden" : "")
            .replaceAll("__DOWNLOAD_PLATFORMS__", platformLinks(releases, current))
            .replaceAll("__DOWNLOAD_NOTE__", escapeHtml(primary.note))
            .replaceAll("__TAGLINE__", description)
            .replaceAll("__ACTIONS__", actions)
            .replaceAll("__JOIN_NOTE__", escapeHtml(joinNote))
            .replaceAll("__FAQ__", faq.map(([question, answer]) => `<details><summary>${question}</summary><div class="answer">${answer}</div></details>`).join(""))
            .replaceAll("__CONTACT__", `<a href="mailto:${email}">Contact support</a>`)
            .replaceAll("__INSTANCE_ICON_URL__", escapeHtml(iconUrl)),
    );
};
