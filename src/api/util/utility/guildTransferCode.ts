import crypto from "node:crypto";
import { Request } from "express";
import { User } from "@spacebar/database";
import { Config, Email, FieldErrors } from "@spacebar/util";
import { consumeBackupCode, requireMfa, verifyTotp } from "./mfa";

const WINDOW_MS = 10 * 60_000;

function codeFor(guildId: string, userId: string, window: number) {
    const digest = crypto.createHmac("sha256", Config.get().security.requestSignature).update(`guild-transfer:${guildId}:${userId}:${window}`).digest();
    return String(digest.readUInt32BE(0) % 1_000_000).padStart(6, "0");
}

export function guildTransferCodeDeliverable(user: Pick<User, "email">) {
    return !!Email.transporter && !!user.email;
}

export function currentGuildTransferCode(guildId: string, userId: string, now = Date.now()) {
    return codeFor(guildId, userId, Math.floor(now / WINDOW_MS));
}

export function verifyGuildTransferCode(guildId: string, userId: string, code: string, now = Date.now()) {
    const given = String(code ?? "").replace(/\D/g, "");
    if (given.length !== 6) return false;
    const window = Math.floor(now / WINDOW_MS);
    return [window, window - 1].some((w) => crypto.timingSafeEqual(Buffer.from(codeFor(guildId, userId, w)), Buffer.from(given)));
}

const invalidTransferCode = () =>
    FieldErrors({
        code: { code: "INVALID_PINCODE", message: "That code is wrong or expired. Check your email or authenticator app for the newest code." },
    });

export async function verifyOwnershipTransfer(req: Request, guildId: string, code: string | undefined) {
    const owner = await User.findOne({ where: { id: req.user_id }, select: { id: true, email: true, mfa_enabled: true, totp_secret: true } });
    if (!owner) throw invalidTransferCode();
    if (code !== undefined && owner.mfa_enabled && (verifyTotp(owner.totp_secret, code) || (await consumeBackupCode(owner.id, code)))) return;
    if (code !== undefined && guildTransferCodeDeliverable(owner) && !verifyGuildTransferCode(guildId, owner.id, code)) throw invalidTransferCode();
    if (owner.mfa_enabled) await requireMfa(req);
}
