import definePlugin from "@utils/types";
import { FosscordAuthor } from "../fosscordCore/shared";
import "./style.css";

type SocialLink = { label: string; url: string };
type WhatsNewPost = {
    id: string;
    title: string;
    subtitle?: string | null;
    banner_url?: string | null;
    body: string;
    social_links?: SocialLink[];
    created_at?: string;
    published_at?: string | null;
};

const SEEN_KEY = "meowcord:whats-new:last-seen";
let pollHandle: number | undefined;
let currentOverlay: HTMLDivElement | undefined;
let dismissedInMemory = "";
let openingPost = false;

function sessionToken(): string | null {
    try {
        const raw = localStorage.getItem("token");
        if (!raw) return null;
        const value = JSON.parse(raw);
        if (typeof value === "string" && value.length > 0) return value;
        if (value && typeof value === "object" && typeof value.token === "string" && value.token.length > 0) return value.token;
        return null;
    } catch {
        return null;
    }
}

function hasSession(): boolean {
    return sessionToken() !== null;
}

function seenKey(): string {
    // Namespace the local fallback by the active session without storing the token itself.
    const token = sessionToken() || "anonymous";
    let hash = 2166136261;
    for (let index = 0; index < token.length; index++) hash = Math.imul(hash ^ token.charCodeAt(index), 16777619);
    return `${SEEN_KEY}:${(hash >>> 0).toString(16)}`;
}

function isClientRoute(): boolean {
    return !/^\/(?:login|register|verify|admin|status|developers)(?:\/|$)/i.test(location.pathname);
}

function lastSeen(): string {
    try {
        return localStorage.getItem(seenKey()) || dismissedInMemory;
    } catch {
        return dismissedInMemory;
    }
}

function rememberSeen(id: string): void {
    dismissedInMemory = id;
    try {
        localStorage.setItem(seenKey(), id);
    } catch {
        // Remember it for this page lifetime if persistent storage is unavailable.
    }
    const token = sessionToken();
    if (!token) return;
    void fetch(`/api/v9/whats-new/${encodeURIComponent(id)}/read`, {
        method: "POST",
        credentials: "same-origin",
        headers: { Authorization: token },
    }).catch(() => {
        // The per-session fallback still avoids reopening it repeatedly if the read request fails.
    });
}

function cacheServerRead(id: string): void {
    dismissedInMemory = id;
    try {
        localStorage.setItem(seenKey(), id);
    } catch {
        // Server state remains authoritative if storage is unavailable.
    }
}

function safeUrl(value: unknown): string | null {
    if (typeof value !== "string" || !value.trim()) return null;
    const trimmed = value.trim();
    if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.includes("\\")) return trimmed;
    try {
        const url = new URL(trimmed);
        return url.protocol === "https:" && !url.username && !url.password ? url.toString() : null;
    } catch {
        return null;
    }
}

function inlineMarkdown(target: HTMLElement, text: string): void {
    const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\(https:\/\/[^\s)]+\))/g;
    let offset = 0;
    for (const match of text.matchAll(pattern)) {
        const index = match.index ?? 0;
        if (index > offset) target.append(document.createTextNode(text.slice(offset, index)));
        const token = match[0];
        let element: HTMLElement | null = null;
        if (token.startsWith("**")) {
            element = document.createElement("strong");
            element.textContent = token.slice(2, -2);
        } else if (token.startsWith("*")) {
            element = document.createElement("em");
            element.textContent = token.slice(1, -1);
        } else if (token.startsWith("`")) {
            element = document.createElement("code");
            element.textContent = token.slice(1, -1);
        } else {
            const linkMatch = /^\[([^\]]+)\]\((https:\/\/[^\s)]+)\)$/.exec(token);
            if (linkMatch) {
                const href = safeUrl(linkMatch[2]);
                if (href) {
                    const link = document.createElement("a");
                    link.href = href;
                    link.target = "_blank";
                    link.rel = "noopener noreferrer";
                    link.textContent = linkMatch[1];
                    element = link;
                }
            }
        }
        if (element) target.append(element);
        else target.append(document.createTextNode(token));
        offset = index + token.length;
    }
    if (offset < text.length) target.append(document.createTextNode(text.slice(offset)));
}

function renderBody(body: string): HTMLElement {
    const root = document.createElement("div");
    root.className = "mc-whats-new-copy";
    const lines = String(body ?? "").replace(/\r\n?/g, "\n").split("\n");
    let paragraph: string[] = [];
    let list: HTMLUListElement | null = null;
    const flushParagraph = () => {
        if (!paragraph.length) return;
        const p = document.createElement("p");
        inlineMarkdown(p, paragraph.join(" "));
        root.append(p);
        paragraph = [];
    };
    const closeList = () => {
        list = null;
    };
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) {
            flushParagraph();
            closeList();
            continue;
        }
        const heading = /^(#{1,3})\s+(.+)$/.exec(trimmed);
        if (heading) {
            flushParagraph();
            closeList();
            const h = document.createElement(heading[1].length === 1 ? "h2" : heading[1].length === 2 ? "h3" : "h4");
            inlineMarkdown(h, heading[2]);
            root.append(h);
            continue;
        }
        const item = /^[-*]\s+(.+)$/.exec(trimmed);
        if (item) {
            flushParagraph();
            if (!list) {
                list = document.createElement("ul");
                root.append(list);
            }
            const li = document.createElement("li");
            inlineMarkdown(li, item[1]);
            list.append(li);
            continue;
        }
        closeList();
        paragraph.push(trimmed);
    }
    flushParagraph();
    return root;
}

function formattedDate(post: WhatsNewPost): string {
    const date = new Date(post.published_at || post.created_at || Date.now());
    return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
}

function closeModal(postId: string, priorFocus?: HTMLElement | null): void {
    if (currentOverlay) {
        currentOverlay.remove();
        currentOverlay = undefined;
    }
    rememberSeen(postId);
    priorFocus?.focus?.();
}

function showPost(post: WhatsNewPost): void {
    if (currentOverlay || !document.body) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overlay = document.createElement("div");
    overlay.className = "mc-whats-new-overlay";
    overlay.tabIndex = -1;
    overlay.setAttribute("role", "presentation");

    const dialog = document.createElement("section");
    dialog.className = "mc-whats-new-dialog";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "mc-whats-new-title");

    const header = document.createElement("header");
    header.className = "mc-whats-new-header";
    const titleWrap = document.createElement("div");
    titleWrap.className = "mc-whats-new-heading";
    const title = document.createElement("h1");
    title.id = "mc-whats-new-title";
    title.textContent = "What's New";
    titleWrap.append(title);
    const customSubtitle = typeof post.subtitle === "string" ? post.subtitle.trim() : "";
    if (customSubtitle) {
        const subtitle = document.createElement("p");
        subtitle.textContent = customSubtitle;
        titleWrap.append(subtitle);
    } else {
        const date = document.createElement("time");
        date.className = "mc-whats-new-date";
        date.textContent = formattedDate(post);
        if (date.textContent) titleWrap.append(date);
    }
    const close = document.createElement("button");
    close.type = "button";
    close.className = "mc-whats-new-close";
    close.setAttribute("aria-label", "Close What's New");
    const closeIcon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    closeIcon.setAttribute("viewBox", "0 0 24 24");
    closeIcon.setAttribute("aria-hidden", "true");
    const closePath = document.createElementNS("http://www.w3.org/2000/svg", "path");
    closePath.setAttribute("fill", "currentColor");
    closePath.setAttribute("d", "M19.3 20.7a1 1 0 0 0 1.4-1.4L13.42 12l7.3-7.3a1 1 0 0 0-1.42-1.4L12 10.58l-7.3-7.3a1 1 0 0 0-1.4 1.42L10.58 12l-7.3 7.3a1 1 0 1 0 1.42 1.4L12 13.42l7.3 7.3Z");
    closeIcon.append(closePath);
    close.append(closeIcon);
    header.append(titleWrap, close);

    const content = document.createElement("main");
    content.className = "mc-whats-new-content";
    if (post.banner_url) {
        const bannerUrl = safeUrl(post.banner_url);
        if (bannerUrl) {
            const banner = document.createElement("img");
            banner.className = "mc-whats-new-banner";
            banner.src = bannerUrl;
            banner.alt = "";
            banner.loading = "lazy";
            content.append(banner);
        }
    }
    if (post.title && post.title.trim().toLowerCase() !== "what's new") {
        const postTitle = document.createElement("h2");
        postTitle.className = "mc-whats-new-post-title";
        postTitle.textContent = post.title;
        content.append(postTitle);
    }
    content.append(renderBody(post.body));

    const footer = document.createElement("footer");
    footer.className = "mc-whats-new-footer";
    const socials = document.createElement("div");
    socials.className = "mc-whats-new-socials";
    for (const social of (Array.isArray(post.social_links) ? post.social_links : []).slice(0, 8)) {
        const href = safeUrl(social?.url);
        const label = typeof social?.label === "string" ? social.label.trim().slice(0, 32) : "";
        if (!href || !label) continue;
        const link = document.createElement("a");
        link.href = href;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.setAttribute("aria-label", label);
        link.title = label;
        const icon = document.createElement("span");
        icon.className = "mc-whats-new-social-icon";
        icon.setAttribute("aria-hidden", "true");
        const brand = label.toLowerCase().replace(/[^a-z0-9]/g, "");
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("aria-hidden", "true");
        if (brand === "x" || brand === "twitter") {
            const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
            path.setAttribute("fill", "currentColor");
            path.setAttribute("d", "M13.86 10.47 21.15 2h-1.73l-6.33 7.35L8.04 2H2.22l7.64 11.12L2.22 22h1.72l6.68-7.77L15.96 22h5.82l-7.92-11.53Zm-2.36 2.75-.78-1.11L4.57 3.3h2.65l4.97 7.11.77 1.1 6.46 9.25h-2.65l-5.27-7.54Z");
            svg.append(path);
        } else if (brand === "facebook") {
            const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
            path.setAttribute("fill", "currentColor");
            path.setAttribute("d", "M23 12a11 11 0 1 0-12.72 10.87v-7.69h-2.8V12h2.8V9.58c0-2.76 1.64-4.28 4.16-4.28 1.2 0 2.46.21 2.46.21v2.7H15.5c-1.37 0-1.8.86-1.8 1.73V12h3.06l-.49 3.18h-2.56v7.69A11 11 0 0 0 23 12Z");
            svg.append(path);
        } else if (brand === "instagram") {
            svg.setAttribute("stroke-based", "true");
            const frame = document.createElementNS("http://www.w3.org/2000/svg", "rect");
            frame.setAttribute("x", "3.2");
            frame.setAttribute("y", "3.2");
            frame.setAttribute("width", "17.6");
            frame.setAttribute("height", "17.6");
            frame.setAttribute("rx", "5");
            const lens = document.createElementNS("http://www.w3.org/2000/svg", "circle");
            lens.setAttribute("cx", "12");
            lens.setAttribute("cy", "12");
            lens.setAttribute("r", "4");
            const flash = document.createElementNS("http://www.w3.org/2000/svg", "circle");
            flash.setAttribute("cx", "17.6");
            flash.setAttribute("cy", "6.5");
            flash.setAttribute("r", "1");
            svg.append(frame, lens, flash);
        } else {
            const fallback = document.createElement("span");
            fallback.textContent = label.replace(/[^a-z0-9]/gi, "").slice(0, 1).toUpperCase() || "↗";
            icon.append(fallback);
        }
        if (svg.childNodes.length) icon.append(svg);
        link.append(icon);
        socials.append(link);
    }
    const follow = document.createElement("span");
    follow.className = "mc-whats-new-follow";
    follow.textContent = "Follow us for more updates";
    footer.append(socials, follow);

    const closeAndRemember = () => closeModal(post.id, previousFocus);
    close.addEventListener("click", closeAndRemember);
    overlay.addEventListener("click", (event) => {
        if (event.target === overlay) closeAndRemember();
    });
    dialog.addEventListener("click", (event) => event.stopPropagation());
    overlay.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            event.preventDefault();
            closeAndRemember();
        }
        if (event.key === "Tab") {
            const focusable = [...dialog.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')];
            if (!focusable.length) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }
    });

    dialog.append(header, content, footer);
    overlay.append(dialog);
    document.body.append(overlay);
    currentOverlay = overlay;
    close.focus();
}

async function openLatestPostManually(): Promise<void> {
    if (currentOverlay || openingPost || !hasSession()) return;
    openingPost = true;
    try {
        const token = sessionToken();
        if (!token) return;
        const response = await fetch("/api/v9/whats-new", {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store",
            headers: { Accept: "application/json", Authorization: token },
        });
        if (!response.ok) return;
        const data = (await response.json()) as { post?: WhatsNewPost | null };
        const post = data?.post;
        if (!post || typeof post.id !== "string" || !post.id || typeof post.body !== "string") return;

        // The Settings > More item is an explicit request to view the latest post,
        // so do not suppress it just because that post has already been read.
        showPost(post);
    } catch {
        // A failed request should not break the client's Settings menu.
    } finally {
        openingPost = false;
    }
}

function handleMoreMenuClick(event: MouseEvent): void {
    if (event.button !== 0 || !(event.target instanceof Element)) return;
    const item = event.target.closest<HTMLElement>("#settings-footer-more-menu-changelog");
    if (!item || !item.closest("#settings-footer-more-menu")) return;

    // Prevent Discord's built-in changelog action (which points to the upstream
    // modal) and open the Dawgcord-hosted What's New post instead.
    event.preventDefault();
    event.stopImmediatePropagation();

    // Let the native menu handle Escape so it closes using its own state, then
    // open the custom modal after the menu has had a chance to unmount.
    item.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    window.setTimeout(() => void openLatestPostManually(), 0);
}

async function checkForPost(): Promise<void> {
    if (currentOverlay || openingPost || !isClientRoute() || !hasSession() || document.visibilityState === "hidden") return;
    try {
        const token = sessionToken();
        if (!token) return;
        const response = await fetch("/api/v9/whats-new", {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store",
            headers: { Accept: "application/json", Authorization: token },
        });
        if (!response.ok) return;
        const data = (await response.json()) as { post?: WhatsNewPost | null; has_read?: boolean };
        const post = data?.post;
        if (!post || typeof post.id !== "string" || !post.id || typeof post.body !== "string") return;
        if (data.has_read) {
            cacheServerRead(post.id);
            return;
        }
        if (post.id === lastSeen()) return;
        showPost(post);
    } catch {
        // Network failures should not interrupt the client; the next poll will retry.
    }
}

export default definePlugin({
    name: "FosscordWhatsNew",
    description: "Shows instance news and replaces the built-in Settings > More changelog action with Dawgcord's latest post.",
    authors: [FosscordAuthor],
    required: true,
    start() {
        void checkForPost();
        pollHandle = window.setInterval(() => void checkForPost(), 60_000);
        document.addEventListener("visibilitychange", checkForPost);
        document.addEventListener("click", handleMoreMenuClick, true);
    },
    stop() {
        if (pollHandle !== undefined) window.clearInterval(pollHandle);
        pollHandle = undefined;
        document.removeEventListener("visibilitychange", checkForPost);
        document.removeEventListener("click", handleMoreMenuClick, true);
        openingPost = false;
        currentOverlay?.remove();
        currentOverlay = undefined;
    },
});
