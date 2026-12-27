/* SPDX-License-Identifier: AGPL-3.0-only */
import { Request, Response, Router } from "express";
import { HTTPError } from "lambert-server/HTTPError";
import { route } from "@spacebar/api/middlewares";
import { AutomodAppeal } from "@spacebar/database";
import { AdminAutomodAppealDecisionSchema } from "@spacebar/schemas";
import { assertCanActOnUser, resolveAutomodAppeal } from "@spacebar/api/util";
const router = Router({ mergeParams: true });
router.post("/", route({ right: "MODERATE_USERS", spacebarOnly: true, requestBody: "AdminAutomodAppealDecisionSchema",
    description: "Accept or deny an account restriction appeal." }), async (req: Request, res: Response) => {
    const { decision } = req.body as AdminAutomodAppealDecisionSchema;
    const appeal = await AutomodAppeal.findOne({ where: { id: req.params.appeal_id as string } });
    if (!appeal) throw new HTTPError("Unknown appeal", 404);
    if (appeal.user_id === req.user_id) throw new HTTPError("You can't review your own appeal", 403);
    await assertCanActOnUser(req, appeal.user_id);
    if (appeal.status !== "pending" || !(await resolveAutomodAppeal(appeal, decision === "accept", req.user_id)))
        throw new HTTPError("Appeal has already been resolved", 400);
    res.sendStatus(204);
});
export default router;
