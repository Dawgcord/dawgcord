import crypto from "node:crypto";
import bcrypt from "bcrypt";
import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { signTicket } from "@spacebar/api/util";
import { User } from "@spacebar/database";
import { Email, FieldErrors } from "@spacebar/util";

const router = Router({ mergeParams: true });

export const hashKey = (key: string) => crypto.createHash("sha256").update(key.trim().toLowerCase()).digest("base64url");

router.post(
    "/",
    route({
        responses: {
            200: { body: "BackupCodesChallengeResponse" },
            400: { body: "APIErrorResponse" },
        },
    }),
    async (req: Request, res: Response) => {
        const { password } = req.body as { password?: string };

        const user = await User.findOneOrFail({
            where: { id: req.user_id },
            select: { id: true, username: true, email: true, data: true },
        });

        if (!password || !(await bcrypt.compare(password, user.data.hash || "")))
            throw FieldErrors({
                password: {
                    message: req.t("auth:login.INVALID_PASSWORD"),
                    code: "INVALID_PASSWORD",
                },
            });

        const key = crypto.randomBytes(4).toString("hex");
        const kh = hashKey(key);
        if (!Email.transporter || !user.email) console.log(`[Email] Skipped backup codes verification delivery for user ${user.id}: email delivery is unavailable`);
        else await Email.sendTemplate("backup_codes_key", user, user.email, { code: key });

        res.json({
            nonce: signTicket({ typ: "backup_codes", uid: user.id, kh, regenerate: false, n: crypto.randomUUID() }, 1800),
            regenerate_nonce: signTicket({ typ: "backup_codes", uid: user.id, kh, regenerate: true, n: crypto.randomUUID() }, 1800),
        });
    },
);

export default router;
