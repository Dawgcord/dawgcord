/* SPDX-License-Identifier: AGPL-3.0-only */
import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { assertCanActOnUser } from "@spacebar/api/util";
import { InstanceUserDeleteSchema } from "@spacebar/schemas";
import { deleteInstanceUser } from "../../../util/utility/adminUserDeletion";

const router = Router({ mergeParams: true });

router.post(
    "/",
    route({ right: "MANAGE_USERS", requestBody: "InstanceUserDeleteSchema", responses: { 204: {}, 403: { body: "APIErrorResponse" } } }),
    async (req: Request, res: Response) => {
        await assertCanActOnUser(req, req.params.user_id as string);
        await deleteInstanceUser(req.params.user_id as string, req.user_id, req.rights, (req.body as InstanceUserDeleteSchema | undefined) ?? {});
        console.info(`[Admin/Delete] ${req.user_id} deleted account ${req.params.user_id}`);
        res.sendStatus(204);
    },
);

export default router;
