import fs from "node:fs/promises";
import path from "node:path";
import { User } from "../../../database/entities";
import { Config } from "../Config";
import { emailImageUrls, instanceName as wordmarkName } from "../Branding";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { JwtKeypairManager } from "../Token";
import { IEmail, IEmailClient } from "./clients/IEmailClient";
import { SendGridEmailClient } from "./clients/SendGridEmailClient";
import { SMTPEmailClient } from "./clients/SMTPEmailClient";
import { MailGunEmailClient } from "./clients/MailGunEmailClient";
import { MailJetEmailClient } from "./clients/MailJetEmailClient";

const ASSET_FOLDER_PATH = path.join(__dirname, "..", "..", "..", "..", "assets");

export enum MailTypes {
    verifyEmail = "verifyEmail",
    resetPassword = "resetPassword",
    changePassword = "changePassword",
}

const escapeHtml = (text: string) => text.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

const publicOrigin = () => {
    const { frontPage, serverName } = Config.get().general;
    const endpoint = Config.get().api.endpointPublic;
    return [frontPage, serverName, endpoint].map((x) => (x && /^https?:\/\//.test(x) ? new URL(x).origin : null)).find(Boolean) ?? "";
};

const FONT_STACK = "'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif";

const WORDMARK_TEXT_STYLE = `color: #f4f4f5; font-family: ${FONT_STACK}; font-size: 24px; font-weight: 800; line-height: 32px; letter-spacing: -0.2px`;

const instanceWordmark = () => {
    const origin = publicOrigin();
    const { icon, logo } = emailImageUrls();
    const name = escapeHtml(wordmarkName());
    if (logo) return `<img src="${origin}${logo}" alt="${name}" width="180" style="width: 180px; max-width: 180px; height: auto; display: block; margin: 0 auto; border: 0; ${WORDMARK_TEXT_STYLE}" />`;
    return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 0 auto"><tr><td style="vertical-align: middle"><img src="${origin}${icon}" alt="" width="40" height="40" style="width: 40px; height: 40px; display: block; border: 0; border-radius: 12px" /></td><td style="vertical-align: middle; padding-left: 12px"><span style="${WORDMARK_TEXT_STYLE}">${name}</span></td></tr></table>`;
};

const PARAGRAPH_STYLE = "margin: 0 0 18px; color: #b8b8bd; font-size: 16px; line-height: 26px";

const button = (href: string, label: string) =>
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 8px 0 24px"><tr><td style="border-radius: 10px; background-color: #3987ff"><a class="dc-button" href="${href}" target="_blank" style="display: inline-block; padding: 14px 28px; font-family: ${FONT_STACK}; font-size: 16px; font-weight: 700; line-height: 20px; color: #ffffff; text-decoration: none; border-radius: 10px; background-color: #3987ff">${label}</a></td></tr></table>`;

const codeBox = (code: string) =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 4px 0 24px"><tr><td align="center" style="padding: 20px 16px; background-color: #101112; border: 1px solid #2a2c30; border-radius: 12px; font-family: 'SFMono-Regular', Menlo, Consolas, 'Liberation Mono', monospace; font-size: 32px; line-height: 40px; font-weight: 700; letter-spacing: 8px; color: #f4f4f5">${code}</td></tr></table>`;

const note = (text: string) => `<p style="margin: 0 0 18px; color: #85868c; font-size: 14px; line-height: 22px">${text}</p>`;

const alert = (text: string) =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 4px 0 20px"><tr><td style="padding: 14px 16px; background-color: #2a1f12; border-left: 4px solid #f5c46b; border-radius: 8px; color: #f4e2bf; font-size: 15px; line-height: 23px">${text}</td></tr></table>`;

const facts = (rows: string) =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 24px; background-color: #101112; border: 1px solid #2a2c30; border-radius: 12px">${rows}</table>`;

const fact = (label: string, value: string) =>
    `<tr><td style="padding: 12px 16px; color: #85868c; font-size: 13px; line-height: 20px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.6px; width: 120px; border-bottom: 1px solid #202123">${label}</td><td style="padding: 12px 16px; color: #f4f4f5; font-size: 15px; line-height: 22px; border-bottom: 1px solid #202123">${value}</td></tr>`;

const fallbackLink = (href: string) =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 8px 0 0; border-top: 1px solid #26282b"><tr><td style="padding: 18px 0 0; color: #85868c; font-size: 13px; line-height: 20px">Button not working? Paste this link into your browser:<br /><a href="${href}" target="_blank" style="color: #78aaff; word-break: break-all; text-decoration: none">${href}</a></td></tr></table>`;

const expandComponents = (fragment: string) =>
    fragment
        .replace(/<dc-button href="([^"]*)">([\s\S]*?)<\/dc-button>/g, (_, href, label) => button(href, label))
        .replace(/<dc-code>([\s\S]*?)<\/dc-code>/g, (_, code) => codeBox(code))
        .replace(/<dc-note>([\s\S]*?)<\/dc-note>/g, (_, text) => note(text))
        .replace(/<dc-alert>([\s\S]*?)<\/dc-alert>/g, (_, text) => alert(text))
        .replace(/<dc-fact label="([^"]*)">([\s\S]*?)<\/dc-fact>/g, (_, label, value) => fact(label, value))
        .replace(/<dc-facts>([\s\S]*?)<\/dc-facts>/g, (_, rows) => facts(rows))
        .replace(/<dc-fallback href="([^"]*)"><\/dc-fallback>/g, (_, href) => fallbackLink(href))
        .replace(/<p>/g, `<p style="${PARAGRAPH_STYLE}">`);

const takeTag = (fragment: string, tag: string) => fragment.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`))?.[1].trim() ?? "";

const withoutTag = (fragment: string, tag: string) => fragment.replace(new RegExp(`<${tag}>[\\s\\S]*?<\\/${tag}>\\s*`), "");

export const composeEmailHtml = (layout: string, fragment: string) => {
    if (/^\s*<!doctype/i.test(fragment)) return fragment;
    const parts = { title: takeTag(fragment, "title"), preheader: takeTag(fragment, "preheader"), eyebrow: takeTag(fragment, "eyebrow"), heading: takeTag(fragment, "heading") };
    const content = ["title", "preheader", "eyebrow", "heading"].reduce(withoutTag, fragment).trim();
    return layout
        .replace("{content}", () => expandComponents(content))
        .replace("{title}", () => parts.title)
        .replace("{preheader}", () => parts.preheader)
        .replace("{eyebrow}", () => parts.eyebrow)
        .replace("{heading}", () => parts.heading);
};

const readTemplate = (name: string) => fs.readFile(path.join(ASSET_FOLDER_PATH, "email_templates", name), { encoding: "utf-8" });

const senderAddress = () => Config.get().email.senderAddress || Config.get().general.correspondenceEmail || "noreply@localhost";

const subjectOf = (html: string) => html.match(/<title>([\s\S]*?)<\/title>/)?.[1].trim() || "";

type TemplateValues = Record<string, string | undefined>;

export const Email: {
    transporter: IEmailClient | null;
    init: () => Promise<void>;
    generateLink: (type: Omit<MailTypes, "changePassword">, id: string) => Promise<string>;
    sendMail: (type: MailTypes, user: User, email: string) => Promise<void>;
    sendVerifyEmail: (user: User, email: string) => Promise<void>;
    sendResetPassword: (user: User, email: string) => Promise<void>;
    sendPasswordChanged: (user: User, email: string) => Promise<void>;
    sendGuildTransferCode: (user: User, email: string, guildName: string, code: string) => Promise<void>;
    sendTemplate: (name: string, user: User, email: string, values?: TemplateValues) => Promise<void>;
    render: (name: string, user: User, values?: TemplateValues) => Promise<{ subject: string; html: string; text: string }>;
    doReplacements: (
        template: string,
        user: User,
        actionUrl?: string,
        ipInfo?: {
            ip: string;
            city: string;
            region: string;
            country_name: string;
        },
        options?: { html?: boolean; values?: TemplateValues },
    ) => string;
} = {
    transporter: null,
    init: async function () {
        const { provider } = Config.get().email;
        if (!provider) return;

        switch (provider) {
            case "smtp":
                this.transporter = new SMTPEmailClient();
                break;
            case "sendgrid":
                this.transporter = new SendGridEmailClient();
                break;
            case "mailgun":
                this.transporter = new MailGunEmailClient();
                break;
            case "mailjet":
                this.transporter = new MailJetEmailClient();
                break;
            default:
                console.error(`[Email] Invalid provider: ${provider}`);
                return;
        }

        if (!this.transporter) return console.error(`[Email] Invalid provider: ${provider}`);
        console.log(`[Email] Initializing ${provider} transport...`);
        await this.transporter.init();
        if (provider === "smtp" && !(this.transporter as SMTPEmailClient).isReady) {
            console.error("[Email] SMTP is unavailable: verification/password reset emails cannot be sent until its configuration is fixed.");
            return;
        }
        console.log(`[Email] ${provider} transport initialized.`);
    },

    doReplacements: function (template, user, actionUrl?, ipInfo?, options = {}) {
        const origin = publicOrigin();
        const plain: [string, string | undefined][] = [
            ["{instanceName}", wordmarkName()],
            ["{userUsername}", user.username],
            ["{userDiscriminator}", user.discriminator],
            ["{userId}", user.id],
            ["{phoneNumber}", user.phone?.slice(-4)],
            ["{userEmail}", user.email],
            ["{actionUrl}", actionUrl],
            ["{ipAddress}", ipInfo?.ip],
            ["{locationCity}", ipInfo?.city],
            ["{locationRegion}", ipInfo?.region],
            ["{locationCountryName}", ipInfo?.country_name],
            ["{origin}", origin],
            ["{originHost}", origin ? new URL(origin).host : undefined],
            ...Object.entries(options.values ?? {}).map(([key, value]) => [`{${key}}`, value] as [string, string | undefined]),
        ];
        const values = new Map<string, string>(plain.filter((entry): entry is [string, string] => !!entry[1]).map(([key, value]) => [key, options.html ? escapeHtml(value) : value]));
        values.set("{instanceWordmark}", instanceWordmark());
        template = template.replace(/\{[A-Za-z]+\}/g, (key) => values.get(key) ?? key);
        return template;
    },

    generateLink: async function (type, id) {
        const user = await User.findOne({
            where: { id },
            select: { id: true, email: true, data: true },
        });
        const reset = type === MailTypes.resetPassword;
        const token = jwt.sign(
            {
                typ: reset ? "password_reset" : "email_verify",
                uid: id,
                email: user?.email,
                ph: crypto
                    .createHash("sha256")
                    .update(user?.data?.hash ?? "")
                    .digest("base64url")
                    .slice(0, 16),
            },
            JwtKeypairManager.keypair.privateKey,
            { algorithm: "ES512", expiresIn: reset ? "1h" : "7d" },
        );
        return `${publicOrigin()}/${reset ? "reset" : "verify"}#token=${token}`;
    },

    render: async function (name, user, values = {}) {
        const [layout, fragment, textTemplate] = await Promise.all([readTemplate("layout.html"), readTemplate(`${name}.html`), readTemplate(`${name}.txt`)]);
        const recipient = { ...user, email: values.userEmail ?? user.email } as User;
        const html = this.doReplacements(composeEmailHtml(layout, fragment), recipient, values.actionUrl, undefined, { html: true, values });
        const text = this.doReplacements(textTemplate, recipient, values.actionUrl, undefined, { values });
        return { subject: subjectOf(html), html, text };
    },

    sendTemplate: async function (name, user, email, values = {}) {
        if (!this.transporter) {
            console.log(`[Email] Skipped ${name} delivery for user ${user.id}: no email provider configured`);
            return;
        }
        const { subject, html, text } = await this.render(name, user, { ...values, userEmail: email });
        await this.transporter.sendMail({ from: senderAddress(), to: email, subject, text, html });
    },

    sendMail: async function (type, user, email) {
        if (!this.transporter) {
            console.log(`[Email] Skipped ${type} delivery for user ${user.id}: no email provider configured`);
            return;
        }
        const templateNames: { [key in MailTypes]: string } = {
            verifyEmail: "verify_email",
            resetPassword: "password_reset_request",
            changePassword: "password_changed",
        };
        const actionUrl = type != MailTypes.changePassword ? await this.generateLink(type, user.id) : undefined;
        return this.sendTemplate(templateNames[type], user, email, { actionUrl });
    },

    sendVerifyEmail: async function (user, email) {
        return this.sendMail(MailTypes.verifyEmail, user, email);
    },

    sendResetPassword: async function (user, email) {
        return this.sendMail(MailTypes.resetPassword, user, email);
    },

    sendPasswordChanged: async function (user, email) {
        return this.sendMail(MailTypes.changePassword, user, email);
    },

    sendGuildTransferCode: async function (user, email, guildName, code) {
        if (!this.transporter) throw new Error("no email provider configured");
        return this.sendTemplate("guild_transfer_code", user, email, { guildName, code });
    },
};
