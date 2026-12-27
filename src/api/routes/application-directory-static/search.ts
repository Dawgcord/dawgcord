import { randomUUID } from "node:crypto";
import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { directoryCategory, DIRECTORY_CATEGORIES, listDirectoryApplications } from "@spacebar/api/util/handlers/Application";

const router = Router({ mergeParams: true });

router.get("/", route({}), async (req: Request, res: Response) => {
    const pageSize = Math.min(Math.max(Number(req.query.page_size) || 20, 1), 50);
    const page = Math.max(Number(req.query.page) || 1, 1);
    const query = String(req.query.query ?? "");
    const category = directoryCategory(req.query.category_id);
    const { applications, total } = await listDirectoryApplications(query, (page - 1) * pageSize, pageSize, category?.kind);
    const counts = await Promise.all(DIRECTORY_CATEGORIES.map(async ({ id, kind }) => [id, (await listDirectoryApplications(query, 0, 1, kind)).total] as const));
    res.json({
        results: applications.map((data) => ({ type: 1, data })),
        counts_by_category: Object.fromEntries(counts.filter(([, count]) => count > 0)),
        result_count: total,
        num_pages: Math.ceil(total / pageSize),
        type: 1,
        load_id: randomUUID(),
    });
});

export default router;
