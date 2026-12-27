import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { Response } from "express";
import { Config } from "./Config";
import { ASSETS_FOLDER } from "./Constants";
import { DEFAULT_AVATAR_COLORS } from "./DefaultAvatars";
import { BrandAssetCache } from "./BrandAssetCache";
import { fetchBrandAsset, readBrandAssetFile, withinBrandImageLimits } from "./BrandAssetRequest";
import { DEFAULT_INSTANCE_NAME } from "../config/types/ClientConfiguration";

export const dogGlyph = (fill: string, cut: string) =>
    `<path fill="${fill}" d="M12 4.5C16 4.5 18 7 18 11L18 14C18 18 15.5 20.5 12 20.5C8.5 20.5 6 18 6 14L6 11C6 7 8 4.5 12 4.5Z"/>` +
    `<path fill="${fill}" stroke="${cut}" stroke-width="0.9" stroke-linejoin="round" d="M7.5 5.2C5 4.8 2.6 6.5 2.4 10C2.3 13 3.5 15.5 5.6 15.5C7.2 15.5 7.8 13 7.8 10.5L7.8 6Z"/>` +
    `<path fill="${fill}" stroke="${cut}" stroke-width="0.9" stroke-linejoin="round" d="M16.5 5.2C19 4.8 21.4 6.5 21.6 10C21.7 13 20.5 15.5 18.4 15.5C16.8 15.5 16.2 13 16.2 10.5L16.2 6Z"/>` +
    `<circle cx="9.2" cy="11" r="1.2" fill="${cut}"/>` +
    `<circle cx="14.8" cy="11" r="1.2" fill="${cut}"/>` +
    `<ellipse cx="12" cy="14.2" rx="1.6" ry="1.1" fill="${cut}"/>` +
    `<path fill="none" stroke="${cut}" stroke-width="0.7" stroke-linecap="round" stroke-linejoin="round" d="M12 15.3V16.6M12 16.6C11 17.6 9.8 17.4 9.4 16.6M12 16.6C13 17.6 14.2 17.4 14.6 16.6"/>`;

const DOG_CUTOUT = `<defs><mask id="dog-cut" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">${dogGlyph("#fff", "#000")}</mask></defs><rect width="24" height="24" fill="#fff" mask="url(#dog-cut)"/>`;

export const DEFAULT_FAVICON_FILE = path.join(ASSETS_FOLDER, "public", "branding", "favicon.svg");

export const DEFAULT_ICON_FILE = path.join(ASSETS_FOLDER, "icon.png");

export type BrandImage = { url: string } | { file: string };

export const resolveBrandImage = (value?: string | null): BrandImage | null => {
    const trimmed = value?.trim();
    if (!trimmed) return null;
    if (/^https?:\/\//i.test(trimmed)) return { url: trimmed };
    const file = path.resolve(ASSETS_FOLDER, "..", trimmed);
    return fs.statSync(file, { throwIfNoEntry: false })?.isFile() ? { file } : null;
};

export const instanceIcon = () => resolveBrandImage(Config.get().client.icon) ?? resolveBrandImage(Config.get().general.image);

export const instanceLogo = () => resolveBrandImage(Config.get().client.logo);

export const instanceName = () => {
    const clientName = Config.get().client.instanceName?.trim();
    const generalName = Config.get().general.instanceName?.trim();

    // The server's instance name is authoritative. A default client name such as
    // "Meowcord" must not mask a configured instance name such as "Dawgcord".
    if (generalName && generalName !== DEFAULT_INSTANCE_NAME) return generalName;
    if (clientName && clientName !== DEFAULT_INSTANCE_NAME) return clientName;
    return generalName || clientName || DEFAULT_INSTANCE_NAME;
};

export const helpUrl = () => {
    const url = Config.get().client.helpUrl?.trim();
    return url && /^https?:\/\//i.test(url) ? url : null;
};

const fileVersion = (file: string) => {
    const stat = fs.statSync(file, { throwIfNoEntry: false, bigint: true });
    return stat?.isFile() ? `${file}:${stat.dev}:${stat.ino}:${stat.mtimeNs}:${stat.ctimeNs}:${stat.size}` : null;
};

const version = (image: BrandImage) =>
    createHash("sha1")
        .update("file" in image ? (fileVersion(image.file) ?? JSON.stringify(image)) : JSON.stringify(image))
        .digest("hex")
        .slice(0, 8);

export const brandImageUrls = () => {
    const icon = instanceIcon();
    const logo = instanceLogo();
    return {
        icon: icon ? `/static/logo.png?v=${version(icon)}` : null,
        logo: logo ? `/static/wordmark?v=${version(logo)}` : null,
    };
};

export const BRAND_COLOR = "#2F7BFF";

export type PublicSiteSeason = "none" | "christmas" | "halloween" | "summer";

const PUBLIC_SITE_SEASONS: readonly PublicSiteSeason[] = ["none", "christmas", "halloween", "summer"];

export const publicSiteSeason = (): PublicSiteSeason => {
    const configured = Config.get().general.siteSeason;
    return PUBLIC_SITE_SEASONS.includes(configured as PublicSiteSeason) ? (configured as PublicSiteSeason) : "none";
};

const SEASONAL_ASSET_VERSION = "20261102-season-7";

const SEASONAL_ASSETS: Record<Exclude<PublicSiteSeason, "none">, { stylesheets: string[]; script: string }> = {
    christmas: { stylesheets: ["site-season-theme.css", "site-christmas.css"], script: "site-season-fx.js" },
    halloween: { stylesheets: ["site-season-theme.css", "site-halloween.css"], script: "site-season-fx.js" },
    summer: { stylesheets: ["site-season-theme.css", "site-summer.css"], script: "site-season-fx.js" },
};

const seasonalLogoDecoration = (season: Exclude<PublicSiteSeason, "none">) => {
    if (season === "christmas")
        return `<svg class="brand-seasonal-decoration brand-seasonal-decoration--christmas" viewBox="0 0 48 48" aria-hidden="true"><path d="M8 16.5C11 7.8 18.5 3.8 27.5 7.4L37.5 13.5C29.6 14.7 19.5 17.4 8 16.5Z" fill="#d84a59" stroke="#fff" stroke-width="1.9" stroke-linejoin="round"/><path d="M7.5 16.3C16.5 17.5 27.1 14.8 37.5 13.5L39.1 18.4C29.2 21.2 17.5 23.2 7.1 20.8Z" fill="#f8fbff" stroke="#c9e6ff" stroke-width="1.4"/><circle cx="37.1" cy="12.8" r="4.1" fill="#fff" stroke="#d7eaff" stroke-width="1.2"/><path d="M38 30v8m-4-4h8m-6.8-2.8 5.6 5.6m0-5.6-5.6 5.6" stroke="#bfe6ff" stroke-width="1.8" stroke-linecap="round"/></svg>`;
    if (season === "halloween")
        return `<svg class="brand-seasonal-decoration brand-seasonal-decoration--halloween" viewBox="0 0 48 48" aria-hidden="true"><path d="M8 20.5 22 4.5 36 20.5C26.9 18.2 17.1 18.2 8 20.5Z" fill="#252238" stroke="#a88bea" stroke-width="1.8" stroke-linejoin="round"/><path d="M5.5 20.4C16.7 16.7 29.2 16.7 41 20.4L39.3 25.2C28 22 17.6 22 7 25.2Z" fill="#8d5be8" stroke="#d6c3ff" stroke-width="1.4"/><path d="m22 4.5 2.5-3 2.6 3" fill="none" stroke="#f6a14b" stroke-width="1.8" stroke-linecap="round"/><path d="M39 32c2.3-3.5 4.2-3.5 6.1 0-1.9 3.4-3.8 3.4-6.1 0Z" fill="#ff9b42"/><circle cx="42" cy="31.8" r=".8" fill="#35233d"/></svg>`;
    return `<svg class="brand-seasonal-decoration brand-seasonal-decoration--summer" viewBox="0 0 48 48" aria-hidden="true"><circle cx="34" cy="15" r="8.5" fill="#ffc85b" stroke="#fff0b2" stroke-width="1.5"/><path d="M34 2v4m0 18v4M21 15h4m18 0h4M25 6l3 3m12 12 3 3m0-18-3 3M28 21l-3 3" stroke="#ffd978" stroke-width="2" stroke-linecap="round"/><path d="M6 39c7-5 14-5 21 0" fill="none" stroke="#7bd5c5" stroke-width="2.2" stroke-linecap="round"/></svg>`;
};

export const instanceIconTile = () => {
    const { icon } = brandImageUrls();
    const image = icon
        ? `<img class="brand-icon" src="${escapeXml(icon)}" alt="" />`
        : `<svg class="brand-icon" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="15" fill="${BRAND_COLOR}"/><g transform="translate(6 6) scale(1.5)">${dogGlyph("#fff", BRAND_COLOR)}</g></svg>`;
    const season = publicSiteSeason();
    if (season === "none") return image;
    return `<span class="brand-icon-seasonal-wrap" data-season-logo="${season}">${image}${seasonalLogoDecoration(season)}</span>`;
};

export const brandPage = (html: string) => {
    const season = publicSiteSeason();
    const withSeason = html.replace(/<html\b([^>]*)>/i, (_match, attributes: string) => {
        const cleanAttributes = attributes.replace(/\sdata-season=(?:"[^"]*"|'[^']*')/i, "");
        return `<html${cleanAttributes} data-season="${season}">`;
    });
    const assets = season === "none" ? null : SEASONAL_ASSETS[season];
    const stylesheets = assets ? assets.stylesheets.filter((file) => !withSeason.includes(file)) : [];
    const script = assets && !withSeason.includes(assets.script) ? assets.script : null;
    const tags = [
        ...stylesheets.map((file) => `<link rel="stylesheet" href="/assets/${file}?v=${SEASONAL_ASSET_VERSION}" />`),
        ...(script ? [`<script defer src="/assets/${script}?v=${SEASONAL_ASSET_VERSION}"></script>`] : []),
    ];
    const withStyles = tags.length ? withSeason.replace(/<\/head\s*>/i, `${tags.join("\n")}\n</head>`) : withSeason;
    return withStyles.replaceAll("__INSTANCE_NAME__", escapeXml(instanceName())).replaceAll("__INSTANCE_ICON__", instanceIconTile());
};

export const sendBrandImage = (res: Response, image: BrandImage, cacheControl = "public, max-age=21600") => {
    res.set("Cache-Control", cacheControl);
    if ("url" in image) return res.redirect(302, image.url);
    return res.sendFile(image.file, { cacheControl: false, dotfiles: "allow" });
};

const iconDataUris = new BrandAssetCache<string>();

const MIME_TYPES: Record<string, string> = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
};

const fetchDataUri = async (url: string) => {
    const asset = await fetchBrandAsset(url, true);
    return asset ? `data:${asset.type};base64,${asset.data.toString("base64")}` : null;
};

export const instanceIconDataUri = async () => {
    const icon = instanceIcon();
    if (!icon) return null;
    if ("file" in icon) {
        const fingerprint = fileVersion(icon.file);
        if (!fingerprint) return null;
        return iconDataUris.get(`file:${fingerprint}`, async () => {
            const data = await readBrandAssetFile(icon.file);
            return data ? `data:${MIME_TYPES[path.extname(icon.file).toLowerCase()] ?? "image/png"};base64,${data.toString("base64")}` : null;
        });
    }
    return iconDataUris.get(`url:${icon.url}`, () => fetchDataUri(icon.url));
};

const escapeXml = (text: string) => text.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

const iconMarkup = (x: number, y: number, size: number, iconUri: string | null, cut: string | null = null) =>
    iconUri
        ? `<image href="${escapeXml(iconUri)}" x="${x}" y="${y}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet"/>`
        : `<g transform="translate(${x} ${y}) scale(${size / 24})">${cut ? dogGlyph("#fff", cut) : DOG_CUTOUT}</g>`;

export const wordmarkSvg = (box?: [number, number], iconUri: string | null = null) => {
    const name = instanceName();
    const width = Math.ceil(34 + [...name].length * 12.5);
    const [boxWidth, boxHeight] = box ?? [width, 24];
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${boxWidth}" height="${boxHeight}" viewBox="0 0 ${width} 24" fill="none">${iconMarkup(0, 0, 24, iconUri)}<text x="32" y="19.5" fill="#fff" font-family="'gg sans','Noto Sans','Helvetica Neue',Helvetica,Arial,sans-serif" font-size="20" font-weight="800">${escapeXml(name)}</text></svg>`;
};

export const qrLogoSvg = (iconUri: string | null = null) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#000"/>${iconMarkup(23, 23, 54, iconUri, "#000")}</svg>`;

export const placeholderAvatarSvg = (size: number, background: string, foreground: string, iconUri: string | null = null) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 256 256"><circle cx="128" cy="128" r="128" fill="${background}"/>${
        iconUri
            ? `<image href="${escapeXml(iconUri)}" x="62" y="62" width="132" height="132" preserveAspectRatio="xMidYMid meet" opacity="0.6"/>`
            : `<g transform="translate(62 62) scale(5.5)">${dogGlyph(foreground, background)}</g>`
    }</svg>`;

export const APP_THEME_COLOR = "#121214";

const appIcons = new BrandAssetCache<Buffer>();

const renderAppIcon = async (image: BrandImage, size: number) => {
    const { Jimp } = await import("jimp");
    const source = "file" in image ? await readBrandAssetFile(image.file) : (await fetchBrandAsset(image.url))?.data;
    if (!source || !withinBrandImageLimits(source)) return null;
    const icon = await Jimp.read(source);
    if ("file" in image && image.file === DEFAULT_ICON_FILE) return icon.resize({ w: size, h: size }).getBuffer("image/png");
    const inner = Math.round(size * 0.62);
    icon.scaleToFit({ w: inner, h: inner });
    const canvas = new Jimp({
        width: size,
        height: size,
        color: parseInt(`${APP_THEME_COLOR.slice(1)}ff`, 16),
    });
    canvas.composite(icon, Math.round((size - icon.bitmap.width) / 2), Math.round((size - icon.bitmap.height) / 2));
    return canvas.getBuffer("image/png");
};

export const appIconPng = (size: number) => {
    if (![180, 192, 512].includes(size)) return Promise.resolve(null);
    const image = instanceIcon() ?? { file: DEFAULT_ICON_FILE };
    const key = `${version(image)}:${size}`;
    return appIcons.get(key, () => renderAppIcon(image, size)).then((png) => png ?? appIcons.get(`default:${size}`, () => renderAppIcon({ file: DEFAULT_ICON_FILE }, size)));
};

export const appIconUrl = (size: number) => `/assets/pwa/icon-${size}.png?v=${version(instanceIcon() ?? { file: DEFAULT_ICON_FILE })}`;

const EMAIL_IMAGE_SIDES = { icon: 144, wordmark: 800 };

export type EmailImage = keyof typeof EMAIL_IMAGE_SIDES;

const PNG_SIGNATURE = Buffer.from("89504e470d0a1a0a", "hex");

const emailImages = new BrandAssetCache<Buffer>();

export const emailImageSource = (kind: EmailImage) => (kind === "icon" ? (instanceIcon() ?? { file: DEFAULT_ICON_FILE }) : instanceLogo());

const renderEmailPng = async (image: BrandImage, side: number) => {
    const source = "file" in image ? await readBrandAssetFile(image.file) : (await fetchBrandAsset(image.url))?.data;
    if (!source) return null;
    if (source.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) return source;
    const sharp = (await import("sharp")).default;
    const input = { limitInputPixels: 16777216, animated: false };
    const { format } = await sharp(source, input).metadata();
    return sharp(source, input)
        .resize({ width: side, height: side, fit: "inside", withoutEnlargement: format !== "svg" })
        .png()
        .timeout({ seconds: 5 })
        .toBuffer();
};

export const emailImagePng = (kind: EmailImage) => {
    const image = emailImageSource(kind);
    return image ? emailImages.get(`${kind}:${version(image)}`, () => renderEmailPng(image, EMAIL_IMAGE_SIDES[kind])) : Promise.resolve(null);
};

export const emailImageUrls = () => {
    const logo = instanceLogo();
    return {
        icon: `/static/email/icon.png?v=${version(instanceIcon() ?? { file: DEFAULT_ICON_FILE })}`,
        logo: logo ? `/static/email/wordmark.png?v=${version(logo)}` : null,
    };
};

export const appManifest = () => {
    const name = instanceName();
    return {
        id: "/app",
        name,
        short_name: name,
        start_url: "/app",
        scope: "/",
        display: "standalone",
        background_color: APP_THEME_COLOR,
        theme_color: APP_THEME_COLOR,
        icons: [192, 512].flatMap((size) =>
            ["any", "maskable"].map((purpose) => ({
                src: appIconUrl(size),
                sizes: `${size}x${size}`,
                type: "image/png",
                purpose,
            })),
        ),
    };
};

export const defaultAvatarSvg = (index: number) =>
{
    const background = DEFAULT_AVATAR_COLORS[index % DEFAULT_AVATAR_COLORS.length];
    return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><rect width="256" height="256" fill="${background}"/><g transform="translate(53 54) scale(6.25)">${dogGlyph("#fff", background)}</g></svg>`;
};