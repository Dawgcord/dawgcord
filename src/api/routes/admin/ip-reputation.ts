import { Request, Response, Router } from "express";
import { isIP } from "node:net";
import { HTTPError } from "lambert-server/HTTPError";
import { route } from "@spacebar/api/middlewares";
import { ipReputation } from "@spacebar/api/util";
import { Config } from "@spacebar/util";

const router = Router({ mergeParams: true });

router.get(
    "/",
    route({
        right: "OPERATOR",
        spacebarOnly: true,
        description: "Check an IP address against the sign-up and sign-in VPN rules",
    }),
    async (req: Request, res: Response) => {
        const ip = String(req.query.ip ?? "").trim() || req.ip || "";
        if (!isIP(ip)) throw new HTTPError("Enter a valid IPv4 or IPv6 address", 400);
        const { externalRequests, security, register, login } = Config.get();
        const missing = [
            ...(externalRequests.thirdParty ? [] : ["third_party_requests_off"]),
            ...(security.ipdataApiKey ? [] : ["no_api_key"]),
        ];
        const verdict = missing.length ? null : await ipReputation(ip);
        res.json({
            ip,
            yours: ip === req.ip,
            missing,
            checked: verdict?.checked ?? false,
            blocked: verdict?.blocked ?? false,
            reason: verdict?.reason ?? null,
            threats: verdict?.threats ?? [],
            asn: verdict?.asn ?? null,
            applies_to: { register: register.enableIpData, login: login.blockVpn === true },
        });
    },
);

export default router;
