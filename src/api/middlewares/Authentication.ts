import { NextFunction, Request, Response } from "express";
import { Session, User } from "@spacebar/database";
import { Random } from "@spacebar/extensions";
import { checkOAuth2Token, checkToken, effectiveRights, getClientPlatform, isOAuth2AccessToken, Rights, UserTokenData } from "@spacebar/util";
import { storageOwnership } from "../../cdn/util/storageOwnership";
import { CORS } from "./CORS";

declare global {
    // eslint-disable-next-line @typescript-eslint/no-namespace
    namespace Express {
        interface Request {
            user_id: string;
            user_bot: boolean;
            tokenData: UserTokenData;
            token: { id: string; iat: number; ver?: number; did?: string };
            user: User;
            session?: Session;
            rights: Rights;
            fingerprint?: string;
            isAuthenticated: boolean;
            oauth2?: UserTokenData["oauth2"];
        }
    }
}

export async function Authentication(req: Request, res: Response, next: NextFunction) {
    if (req.method === "OPTIONS") return CORS(req, res, next);
    if (req.isAuthenticated !== undefined) return next();

    if (req.headers.cookie?.split("; ").find((x) => x.startsWith("__sb_sessid=")))
        req.fingerprint = req.headers.cookie
            .split("; ")
            .find((x) => x.startsWith("__sb_sessid="))!
            .split("=")[1];
    else
        res.setHeader(
            "Set-Cookie",
            `__sb_sessid=${(req.fingerprint = Random.getString("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789", 32))}; Secure; HttpOnly; SameSite=None; Path=/`,
        );

    await handleAuthentication(req);

    const adminRefusal = adminAccessRefusal(req);
    if (adminRefusal) return res.status(403).json(adminRefusal);

    if (req.isAuthenticated && SECURITY_SENSITIVE.test(`${req.method} ${req.path}`)) res.once("finish", () => logSensitive(req, res.statusCode));

    return req.isAuthenticated && req.user_id ? storageOwnership.run(`user:${req.user_id}`, () => next()) : next();
}

export async function handleAuthentication(req: Request) {
    if (!req.headers.authorization || /^Basic\s/i.test(req.headers.authorization)) {
        req.isAuthenticated = false;
        return;
    }

    try {
        const options = { ipAddress: req.ip, fingerprint: req.fingerprint };
        const { decoded, user, session, oauth2 } = (req.tokenData = isOAuth2AccessToken(req.headers.authorization)
            ? await checkOAuth2Token(req.headers.authorization, options)
            : await checkToken(req.headers.authorization, options));

        req.token = decoded;
        req.user_id = decoded.id;
        req.user_bot = user.bot;
        req.user = user;
        req.session = session;
        req.oauth2 = oauth2;
        req.rights = await effectiveRights(user.id, user.rights);
        req.isAuthenticated = true;

        const superProperties = req.headers["x-super-properties"];
        if (session && !session.client_info?.os && typeof superProperties === "string") {
            const properties = (() => {
                try {
                    return JSON.parse(Buffer.from(superProperties, "base64").toString("utf8"));
                } catch {
                    return null;
                }
            })();
            if (typeof properties?.os === "string" && properties.os) {
                const browser = typeof properties.browser === "string" ? properties.browser : undefined;
                session.client_info = {
                    ...session.client_info,
                    os: properties.os,
                    browser,
                    platform: getClientPlatform({ os: properties.os, browser }),
                };
                await Session.update({ session_id: session.session_id }, { client_info: session.client_info });
            }
        }
    } catch (e) {
        req.isAuthenticated = false;
        const expected = e instanceof Error && "code" in e && [401, 403, 418].includes(Number(e.code));
        if (!expected || process.env.LOG_AUTH === "true") console.error("[Authentication] Token rejected:", expected ? e.message : e);
    }
}

const ADMIN_PATH = /^\/api(?:\/v\d+)?\/admin(?:\/|$)/;

function adminAllowedFrom(ip: string | undefined) {
    const allowed = (process.env.ADMIN_ALLOWED_IPS ?? "")
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean);
    if (!allowed.length) return true;
    const address = (ip ?? "").replace(/^::ffff:/, "");
    return allowed.some((entry) => (entry.endsWith("*") ? address.startsWith(entry.slice(0, -1)) : address === entry));
}

export function adminAccessRefusal(req: Request): { message: string; code: number } | null {
    if (!ADMIN_PATH.test(req.path ?? req.originalUrl ?? "") || !req.isAuthenticated) return null;
    if (req.oauth2 || req.user_bot) return { message: "The admin panel can only be used with a normal sign-in.", code: 50001 };
    if (!adminAllowedFrom(req.ip)) return { message: "The admin panel can't be used from this network.", code: 50001 };
    if (!req.user?.mfa_enabled && process.env.ADMIN_ALLOW_NO_MFA !== "true")
        return { message: "Turn on two-factor authentication (User Settings → My Account) to use the admin panel.", code: 60003 };
    return null;
}

const SECURITY_SENSITIVE =
    /^(?:PUT \/api(?:\/v\d+)?\/guilds\/\d+\/(?:bans\/\d+|members\/\d+\/roles\/\d+)|POST \/api(?:\/v\d+)?\/guilds\/\d+\/(?:bulk-ban|prune|roles)|PATCH \/api(?:\/v\d+)?\/guilds\/\d+(?:\/members\/\d+|\/roles(?:\/\d+)?)?|DELETE \/api(?:\/v\d+)?\/(?:guilds\/\d+(?:\/members\/\d+|\/roles\/\d+|\/members\/\d+\/roles\/\d+)?|channels\/\d+(?:\/permissions\/\d+)?)|PUT \/api(?:\/v\d+)?\/channels\/\d+\/permissions\/\d+|POST \/api(?:\/v\d+)?\/(?:auth\/login|users\/@me\/remote-auth(?:\/finish)?)|[A-Z]+ \/api(?:\/v\d+)?\/admin\/(?!app-errors\b)\S+)$/;

function logSensitive(req: Request, status: number) {
    if (req.method === "GET") return;
    const agent = String(req.headers["user-agent"] ?? "").slice(0, 160);
    console.log(`[Security] ${req.method} ${req.path} -> ${status} user=${req.user_id} session=${req.token?.did ?? "none"} ip=${req.ip} oauth2=${req.oauth2 ? "yes" : "no"} ua="${agent}"`);
}
