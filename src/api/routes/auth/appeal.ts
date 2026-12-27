/* SPDX-License-Identifier: AGPL-3.0-only */
import bcrypt from "bcrypt";
import { Request, Response, Router } from "express";
import {
    APPEAL_MESSAGE_LIMIT, appealState, assertLoginNotLocked, clearFailedLogins, guardedMfaAttempt,
    loginMfaResponse, MfaInvalidCode, MfaInvalidTicket, publicAppealState, readTicket,
    recordFailedLogin, signTicket, submitAppeal, verifyMfaMethod,
} from "@spacebar/api/util";
import { route } from "@spacebar/api/middlewares";
import { User } from "@spacebar/database";
import { FieldErrors } from "@spacebar/util";
import { AutomodAppealSchema } from "@spacebar/schemas";
const router: Router = Router({ mergeParams: true });
router.post("/", route({ requestBody: "AutomodAppealSchema", authentication: "never", spacebarOnly: true,
    description: "Verify a restricted account and submit one appeal for its current restriction." }), async (req: Request, res: Response) => {
    const { login, password, message, ticket, method, code, appeal_ticket } = req.body as AutomodAppealSchema;
    const invalid = () => FieldErrors({
        login: { message: req.t("auth:login.INVALID_LOGIN"), code: "INVALID_LOGIN" },
        password: { message: req.t("auth:login.INVALID_LOGIN"), code: "INVALID_LOGIN" },
    });
    const user = await User.findOne({ where: User.loginWhere(login), select: {
        id: true, data: true, username: true, join_status: true, suspended_until: true,
        disabled: true, flags: true, account_standing: true,
        mfa_enabled: true, totp_secret: true,
    } });
    if (!user) throw invalid();
    await assertLoginNotLocked(user.id);
    if (!(await bcrypt.compare(password, user.data.hash || ""))) {
        await recordFailedLogin(user.id);
        throw invalid();
    }
    await clearFailedLogins(user.id);
    // An MFA-enabled account must prove possession of its second factor before details are shown.
    if (readTicket(appeal_ticket, "appeal")?.uid !== user.id) {
        if (ticket) {
            const decoded = readTicket<{ typ: string; uid?: string; appeal?: string }>(ticket, "login");
            if (!decoded?.uid || decoded.uid !== user.id || decoded.appeal !== user.id) throw MfaInvalidTicket();
            if (!method || !["totp", "backup", "webauthn"].includes(method)) throw MfaInvalidCode();
            if (!(await guardedMfaAttempt(ticket, () => verifyMfaMethod(user.id, method, code, decoded)))) throw MfaInvalidCode();
        } else {
            const mfa = await loginMfaResponse(req, user, { appeal: user.id });
            if (mfa) return res.json({ mfa: true, ticket: mfa.ticket, totp: mfa.totp, backup: mfa.backup, webauthn: mfa.webauthn });
        }
    }
    const verified = { appeal_ticket: signTicket({ typ: "appeal", uid: user.id }, 30 * 60) };
    const text = message?.trim();
    if (message !== undefined && !text) throw FieldErrors({ message: { code: "BASE_TYPE_REQUIRED", message: "Write a message for the moderators." } });
    if (!text) return res.json({ ...publicAppealState(await appealState(user)), ...verified });
    const { state, created } = await submitAppeal(user, text);
    if (state.restricted && !created && state.appeal && state.appeal.message !== text.slice(0, APPEAL_MESSAGE_LIMIT))
        throw FieldErrors({ message: { code: "APPEAL_ALREADY_SENT", message: "You already submitted an appeal for this restriction." } });
    res.status(created ? 201 : 200).json({ ...publicAppealState(state), ...verified });
});
export default router;
