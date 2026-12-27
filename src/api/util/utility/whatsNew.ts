import { HTTPError } from "lambert-server/HTTPError";
import { WhatsNewPost, WhatsNewSocialLink } from "@spacebar/database";

type PostInput = {
    title?: unknown;
    subtitle?: unknown;
    banner_url?: unknown;
    body?: unknown;
    social_links?: unknown;
    published?: unknown;
};

function optionalText(value: unknown, field: string, maxLength: number): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null || value === "") return null;
    if (typeof value !== "string") throw new HTTPError(`${field} must be text`, 400);
    const text = value.trim();
    if (text.length > maxLength) throw new HTTPError(`${field} must be ${maxLength} characters or fewer`, 400);
    return text || null;
}

function safeHttpsUrl(value: unknown, field: string, allowLocalPath = false): string | null | undefined {
    const text = optionalText(value, field, 2048);
    if (text === undefined || text === null) return text;
    if (allowLocalPath && text.startsWith("/") && !text.startsWith("//") && !text.includes("\\")) return text;
    try {
        const url = new URL(text);
        if (url.protocol !== "https:" || url.username || url.password) throw new Error("invalid url");
        return url.toString();
    } catch {
        throw new HTTPError(`${field} must be an HTTPS URL${allowLocalPath ? " or a site-relative path" : ""}`, 400);
    }
}

function parseSocialLinks(value: unknown): WhatsNewSocialLink[] | undefined {
    if (value === undefined) return undefined;
    if (!Array.isArray(value) || value.length > 8) throw new HTTPError("social_links must contain at most 8 links", 400);
    return value.map((entry, index) => {
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) throw new HTTPError(`social_links[${index}] is invalid`, 400);
        const record = entry as Record<string, unknown>;
        const label = optionalText(record.label, `social_links[${index}].label`, 32);
        const url = safeHttpsUrl(record.url, `social_links[${index}].url`);
        if (!label || !url) throw new HTTPError(`social_links[${index}] needs a label and HTTPS URL`, 400);
        return { label, url };
    });
}

export function parseWhatsNewInput(input: PostInput, partial = false): Partial<WhatsNewPost> {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new HTTPError("Invalid post payload", 400);
    const parsed: Partial<WhatsNewPost> = {};
    const title = optionalText(input.title, "title", 160);
    if (title !== undefined) {
        if (!title) throw new HTTPError("title is required", 400);
        parsed.title = title;
    } else if (!partial) throw new HTTPError("title is required", 400);

    const subtitle = optionalText(input.subtitle, "subtitle", 240);
    if (subtitle !== undefined) parsed.subtitle = subtitle;
    const banner = safeHttpsUrl(input.banner_url, "banner_url", true);
    if (banner !== undefined) parsed.banner_url = banner;
    const body = optionalText(input.body, "body", 30000);
    if (body !== undefined) {
        if (!body) throw new HTTPError("body is required", 400);
        parsed.body = body;
    } else if (!partial) throw new HTTPError("body is required", 400);
    const socialLinks = parseSocialLinks(input.social_links);
    if (socialLinks !== undefined) parsed.social_links = socialLinks;
    if (input.published !== undefined) {
        if (typeof input.published !== "boolean") throw new HTTPError("published must be true or false", 400);
        parsed.published = input.published;
    } else if (!partial) parsed.published = false;
    return parsed;
}

export function serializeWhatsNewPost(post: WhatsNewPost, includeAdminFields = false) {
    return {
        id: post.id,
        title: post.title,
        subtitle: post.subtitle ?? null,
        banner_url: post.banner_url ?? null,
        body: post.body,
        social_links: post.social_links ?? [],
        ...(includeAdminFields ? { published: post.published, created_by: post.created_by ?? null } : {}),
        created_at: post.created_at,
        published_at: post.published_at ?? null,
    };
}
