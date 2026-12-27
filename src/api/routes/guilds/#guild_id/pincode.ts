import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { currentGuildTransferCode, guildTransferCodeDeliverable } from "@spacebar/api/util";
import { Guild, User } from "@spacebar/database";
import { ApiError, DiscordApiErrors, Email } from "@spacebar/util";

const router = Router({ mergeParams: true });

async function sendCode(req: Request, res: Response) {
    const { guild_id } = req.params as { [key: string]: string };
    const guild = await Guild.findOne({ where: { id: guild_id }, select: { id: true, name: true, owner_id: true } });
    if (!guild) throw DiscordApiErrors.UNKNOWN_GUILD;
    if (guild.owner_id !== req.user_id) throw DiscordApiErrors.MISSING_PERMISSIONS;
    const user = await User.findOneOrFail({ where: { id: req.user_id }, select: { id: true, username: true, discriminator: true, email: true } });
    const code = currentGuildTransferCode(guild.id, user.id);
    if (!guildTransferCodeDeliverable(user)) {
        console.log(`[Guild/${guild.id}] ownership transfer code requested by ${user.id}, no email can be sent so any 6 digit code is accepted`);
        return res.sendStatus(204);
    }
    await Email.sendGuildTransferCode(user, user.email!, guild.name, code).catch((e) => {
        console.error(`[Guild/${guild.id}] could not email the ownership transfer code to ${user.id}`, e);
        throw new ApiError("We couldn't send the code to your email. Try again in a few minutes.", 0, 500);
    });
    res.sendStatus(204);
}

const options = route({ responses: { 204: {}, 403: { body: "APIErrorResponse" }, 404: { body: "APIErrorResponse" } } });
router.post("/", options, sendCode);
router.put("/", options, sendCode);

export default router;
