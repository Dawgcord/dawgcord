/* SPDX-License-Identifier: AGPL-3.0-only */
import { Request, Response, Router } from "express";
import { HTTPError } from "lambert-server/HTTPError";
import { MoreThan } from "typeorm";
import { route } from "@spacebar/api/middlewares";
import { Report, User } from "@spacebar/database";

const router = Router({ mergeParams: true });

const REASONS: Record<string, string> = {
    impersonation: "Impersonation",
    harassment: "Harassment, bullying or hate speech",
    threats: "Threats or encouragement of harm",
    explicit: "Sexual, graphic or unsafe content",
    scam: "Scams, phishing or malicious links",
    spam: "Spam or repeated unwanted messages",
    privacy: "Sharing private or identifying information",
    copyright: "Copyright infringement or stolen content",
    other: "Other safety concern",
};

const REPORTS_PER_HOUR = 200;

const clean = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max) : "");

const targetName = (value: string) =>
    value
        .replace(/^https?:\/\/[^/]+\//i, "")
        .replace(/^@/, "")
        .split(/[/?#\s]/)[0]
        .slice(0, 64);

router.post(
    "/",
    route({
        authentication: "optional",
        spacebarOnly: true,
        description: "Send a report about a user or a page from the public report form. Signing in is optional.",
    }),
    async (req: Request, res: Response) => {
        const body = (req.body ?? {}) as Record<string, unknown>;
        if (clean(body.website, 200)) return res.json({ ok: true });

        const target = targetName(clean(body.target, 300));
        const reason = REASONS[clean(body.reason, 32)];
        const details = clean(body.details, 1000);
        if (!target) throw new HTTPError("Tell us which page or username this is about.", 400);
        if (!reason) throw new HTTPError("Pick what is wrong.", 400);
        if (reason === REASONS.other && !details) throw new HTTPError("Tell us a little about what is wrong.", 400);

        const recent = await Report.count({ where: { type: "site", created_at: MoreThan(new Date(Date.now() - 60 * 60 * 1000)) } });
        if (recent >= REPORTS_PER_HOUR) throw new HTTPError("We are getting a lot of reports right now. Try again in a little while.", 429);

        const reported = await User.createQueryBuilder("user").select(["user.id"]).where("LOWER(user.username) = :name", { name: target.toLowerCase() }).getOne();

        const link = clean(body.link, 300);
        const contact = clean(body.contact, 200);
        const elements: Record<string, string> = { target, source: "Report form" };
        if (link) elements.link = link;
        if (details) elements.details = details;
        if (contact) elements.contact = contact;

        await Report.create({
            type: "site",
            reporter_id: req.isAuthenticated ? req.user_id : null,
            reported_user_id: reported?.id ?? null,
            reason,
            elements,
        }).save();

        res.json({ ok: true });
    },
);

export default router;
