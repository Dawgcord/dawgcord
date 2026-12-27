/* SPDX-License-Identifier: AGPL-3.0-only */

export interface InviteOpenGraphMetadata {
    title: string;
    siteName: string;
    description: string;
    canonicalUrl: string;
    imageUrl: string;
    imageAlt: string;
}

const escapeHtml = (value: string) =>
    value.replace(/[&<>"']/g, (character) => {
        switch (character) {
            case "&":
                return "&amp;";
            case "<":
                return "&lt;";
            case ">":
                return "&gt;";
            case '"':
                return "&quot;";
            default:
                return "&#39;";
        }
    });

const meta = (attribute: "name" | "property", key: string, value: string) =>
    `<meta ${attribute}="${escapeHtml(key)}" content="${escapeHtml(value)}">`;

/**
 * Inject crawler-readable invite metadata into the SPA document.
 * Existing social tags are removed first so scrapers do not pick a stale or
 * generic title/image. The app root and scripts remain untouched for browsers.
 */
export function injectInviteOpenGraph(html: string, data: InviteOpenGraphMetadata): string {
    const title = escapeHtml(data.title);
    const cleanHtml = html
        .replace(/<meta\b[^>]*>/gi, (tag) =>
            /\b(?:property|name)\s*=\s*["'](?:og:|twitter:|description\b)/i.test(tag) ? "" : tag,
        )
        .replace(/<link\b[^>]*>/gi, (tag) => (/\brel\s*=\s*["']canonical["']/i.test(tag) ? "" : tag));

    const tags = [
        meta("name", "description", data.description),
        meta("property", "og:type", "website"),
        meta("property", "og:site_name", data.siteName),
        meta("property", "og:title", data.title),
        meta("property", "og:description", data.description),
        meta("property", "og:url", data.canonicalUrl),
        meta("property", "og:image", data.imageUrl),
        meta("property", "og:image:alt", data.imageAlt),
        meta("name", "twitter:card", "summary"),
        meta("name", "twitter:title", data.title),
        meta("name", "twitter:description", data.description),
        meta("name", "twitter:image", data.imageUrl),
        `<link rel="canonical" href="${escapeHtml(data.canonicalUrl)}">`,
    ].join("\n    ");

    const withTitle = cleanHtml.replace(/<title\b[^>]*>[\s\S]*?<\/title>/i, `<title>${title}</title>`);
    const headEnd = withTitle.toLowerCase().indexOf("</head>");
    if (headEnd === -1) return withTitle;
    return `${withTitle.slice(0, headEnd)}${tags}\n    ${withTitle.slice(headEnd)}`;
}
