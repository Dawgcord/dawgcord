import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { DIRECTORY_CATEGORIES } from "@spacebar/api/util/handlers/Application";

const router = Router({ mergeParams: true });

router.get("/", route({}), async (_req: Request, res: Response) => {
    res.json(DIRECTORY_CATEGORIES.map(({ id, name }) => ({ id, name })));
});

export default router;
