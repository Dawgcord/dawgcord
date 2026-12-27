/* SPDX-License-Identifier: AGPL-3.0-only */
import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { escapeHtml, sendSitePage } from "@spacebar/api/util";
import { Guild, Invite } from "@spacebar/database";
import { Config, instanceName } from "@spacebar/util";

const router = Router({ mergeParams: true });

interface Role {
    title: string;
    team: string;
    about: string;
    looking: string[];
}

const ROLES: Role[] = [
    {
        title: "Community Moderator",
        team: "Safety",
        about: "Keep the official server and public spaces friendly: answer questions, handle reports and step in when things get heated.",
        looking: ["Active most days and calm under pressure", "Knows the Community Guidelines well", "Two-factor authentication on your account"],
    },
    {
        title: "Trust & Safety Staff",
        team: "Safety",
        about: "Review reports and appeals across the whole platform and take action on accounts and servers that break the rules.",
        looking: ["Moderation experience on large servers", "Good judgement and clear written English", "Comfortable handling sensitive reports"],
    },
    {
        title: "Administrator",
        team: "Operations",
        about: "Help run the platform day to day: badges, announcements, server discovery and supporting the moderators.",
        looking: ["Has been a moderator with us for a while", "Trusted by the community and the team", "Two-factor authentication on your account"],
    },
    {
        title: "Support Helper",
        team: "Support",
        about: "Help people with their accounts, apps and servers in the support channels, and turn common questions into Help Centre articles.",
        looking: ["Patient and friendly", "Knows the apps inside out", "Writes clear step-by-step answers"],
    },
    {
        title: "Events & Community",
        team: "Community",
        about: "Plan game nights, contests and seasonal events, and make the official server a place people want to hang out in.",
        looking: ["Ideas, energy and follow-through", "Experience running community events", "Available on weekends"],
    },
    {
        title: "Open Source Contributor",
        team: "Engineering",
        about: "Fix bugs and build features in the server, client plugins or apps. Every merged change is credited.",
        looking: ["TypeScript, Kotlin or Swift experience", "Can read an existing codebase and follow its style", "A GitHub account"],
    },
];

const VALUES = [
    { title: "Everything stays free", text: "Nothing on the platform is for sale. We build things because people want them, not to sell an upgrade." },
    { title: "People first", text: "Every decision starts with the people who use it every day: their safety, their privacy and their time." },
    { title: "Small team, real impact", text: "What you do shows up for everyone, quickly. Volunteers shape the product as much as anyone." },
];

const glyph = (d: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;

const PERKS = [
    { icon: glyph('<path d="M12 3 5 6v6c0 4 3 7.5 7 9 4-1.5 7-5 7-9V6z"/>'), title: "A staff badge", text: "Your role shows on your profile, and moderators keep an alumni badge when they step down." },
    { icon: glyph('<path d="M12 2v4M12 18v4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M2 12h4M18 12h4"/>'), title: "Early access", text: "Try new features before everyone else and help decide what ships." },
    { icon: glyph('<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20a6 6 0 0 1 12 0M14 20a4.5 4.5 0 0 1 7-3.7"/>'), title: "A friendly team", text: "A private staff space, regular team calls and people who have your back." },
    { icon: glyph('<path d="M4 19V5h16v14z"/><path d="M8 9h8M8 13h5"/>'), title: "Real experience", text: "Moderation, support, community and engineering work you can point to." },
    { icon: glyph('<path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z"/>'), title: "Your own hours", text: "Volunteer when it suits you. We only ask that you tell us when you're away." },
    { icon: glyph('<path d="M8 6 2 12l6 6M16 6l6 6-6 6"/>'), title: "Open source credit", text: "Every merged contribution is credited in the project history." },
];

const FAQ: [string, string][] = [
    ["Are these paid jobs?", "No. Every role is a volunteer position, and nothing on the platform is for sale."],
    ["How old do I need to be?", "Old enough to use the platform under the Terms of Service. Some safety roles need more experience; we'll tell you in your ticket."],
    ["Can I apply for more than one role?", "Yes. Say which ones in your ticket and we'll talk about where you'd fit best."],
    ["How long does it take?", "We usually reply within a week. If we're busy, your ticket stays open until someone gets to it."],
    ["What if I'm not picked?", "You can apply again after 30 days. We'll tell you what would help next time."],
];

async function applyLink() {
    const guildId = Config.get().guild.discovery.officialGuildId;
    if (!guildId) return null;
    const guild = await Guild.findOne({ where: { id: guildId }, select: { id: true, vanity_url_code: true } });
    if (!guild) return null;
    if (guild.vanity_url_code) return `/invite/${encodeURIComponent(guild.vanity_url_code)}`;
    const invites = await Invite.find({ where: { guild_id: guildId }, select: { code: true, max_age: true, max_uses: true, uses: true, expires_at: true }, take: 50 });
    const open = invites.find((invite) => invite.max_age === 0 && (invite.max_uses === 0 || invite.uses < invite.max_uses));
    return open ? `/invite/${encodeURIComponent(open.code)}` : `/channels/${guildId}`;
}

const page = (link: string | null) => {
    const name = escapeHtml(instanceName());
    const join = link
        ? `<a class="hc-button" href="${escapeHtml(link)}">Join the official server</a>`
        : `<span class="hc-button hc-button-soft" aria-disabled="true">Official server link coming soon</span>`;
    return `<main id="main" class="wrap hc-main" tabindex="-1">

<div class="hc-wrap">
<section class="hc-section"><h2>What we care about</h2><div class="hc-grid hc-grid-3">${VALUES.map((value) => `<div class="hc-card hc-card-static"><strong>${escapeHtml(value.title)}</strong><small>${escapeHtml(value.text)}</small></div>`).join("")}</div></section>
<section class="hc-section" id="roles"><h2>Open roles</h2><p class="hc-muted">All roles are volunteer positions. Applications are open all year.</p><div class="hc-roles">${ROLES.map(
        (role) =>
            `<details class="hc-role"><summary><span><strong>${escapeHtml(role.title)}</strong><small>${escapeHtml(role.team)} · Remote · Volunteer</small></span><span class="hc-role-chevron" aria-hidden="true"></span></summary><div class="hc-role-body"><p>${escapeHtml(role.about)}</p><h3>We're looking for</h3><ul>${role.looking.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul></div></details>`,
    ).join("")}</div></section>
<section class="hc-section"><h2>What you get</h2><div class="hc-grid">${PERKS.map((perk) => `<div class="hc-card hc-card-static"><span class="hc-card-icon" aria-hidden="true">${perk.icon}</span><strong>${escapeHtml(perk.title)}</strong><small>${escapeHtml(perk.text)}</small></div>`).join("")}</div></section>
<section class="hc-section"><h2>How to apply</h2><ol class="hc-steps">
<li><strong>Join the official ${name} server.</strong><span>${link ? `Use <a href="${escapeHtml(link)}">this invite</a>.` : "The invite will be posted here soon."}</span></li>
<li><strong>Open a ticket.</strong><span>Go to the applications or support channel and open a ticket. Say which role you're applying for.</span></li>
<li><strong>Tell us about yourself.</strong><span>Your age range, time zone, how active you are and any moderation, support or development experience.</span></li>
<li><strong>Have a chat with the team.</strong><span>We'll reply in your ticket, usually within a week. Make sure two-factor authentication is on before you start.</span></li>
</ol><p class="hc-muted">We never ask for your password, sign-in code or a QR code scan. Anyone who does isn't us: <a href="/report">report them</a>.</p></section>
<section class="hc-section"><h2>Questions</h2><div class="hc-roles">${FAQ.map(([q, answer]) => `<details class="hc-role"><summary><span><strong>${escapeHtml(q)}</strong></span><span class="hc-role-chevron" aria-hidden="true"></span></summary><div class="hc-role-body"><p>${escapeHtml(answer)}</p></div></details>`).join("")}</div></section>
<section class="hc-contact"><div><h2>Ready?</h2><p>Open a ticket on the official server and we'll take it from there.</p></div><div class="hc-contact-buttons">${join}<a class="hc-button hc-button-soft" href="/help">Help Centre</a></div></section>
</div></main>`;
};

router.get("/", route({ spacebarOnly: true, authentication: "never", description: "Volunteer roles and how to apply" }), async (_req: Request, res: Response) => {
    const link = await applyLink().catch(() => null);
    sendSitePage(res, {
        path: "/careers",
        title: "Careers",
        description: `Volunteer roles at ${instanceName()} and how to apply through a ticket on the official server.`,
        hero: {
            title: "Help build the home for",
            highlight: "your people",
            lead: `${escapeHtml(instanceName())} is run by a small team of volunteers. If you care about safe, friendly communities, there's a place for you.`,
            extra: `<div class="hero-actions">${link ? `<a class="button button-primary" href="${escapeHtml(link)}">Join the official server</a>` : ""}<a class="button button-secondary" href="#roles">See open roles</a></div>`,
        },
        bodyClass: "page-careers",
        main: page(link),
    });
});

export default router;
