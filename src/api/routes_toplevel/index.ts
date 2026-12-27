import { Router, Response, Request } from "express";
import { route } from "@spacebar/api/middlewares";
import { homePage } from "@spacebar/util";

const router = Router({ mergeParams: true });

router.get(
    "/",
    route({
        spacebarOnly: true,
        authentication: "never",
    }),
    (req: Request, res: Response) => {
        res.set("Cache-Control", "no-cache");
        res.set("Vary", "User-Agent, Sec-CH-UA-Platform");
        res.set("Accept-CH", "Sec-CH-UA-Platform");
        return res.type("html").send(homePage(req.get("user-agent") ?? "", req.get("sec-ch-ua-platform") ?? "", `https://${req.hostname || "dawgcord.lol"}`));
    },
);

export default router;
