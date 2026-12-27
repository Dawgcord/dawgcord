import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { ownWishlist, saveWishlist, serializeWishlist } from "@spacebar/api/util";

const router = Router({ mergeParams: true });

router.delete("/", route({ responses: { 200: {}, 404: { body: "APIErrorResponse" } } }), async (req: Request, res: Response) => {
    const { wishlist_id, sku_id } = req.params as { [key: string]: string };
    const wishlist = await ownWishlist(req.user_id, wishlist_id);
    wishlist.sku_ids = wishlist.sku_ids.filter((x) => x !== sku_id);
    res.json(await serializeWishlist(req.user_id, await saveWishlist(req.user_id, wishlist)));
});

router.patch("/", route({ responses: { 200: {}, 404: { body: "APIErrorResponse" } } }), async (req: Request, res: Response) => {
    const { wishlist_id, sku_id } = req.params as { [key: string]: string };
    const wishlist = await ownWishlist(req.user_id, wishlist_id);
    const rest = wishlist.sku_ids.filter((x) => x !== sku_id);
    if (rest.length !== wishlist.sku_ids.length) {
        const previous = typeof req.body?.previous_sku_id === "string" ? rest.indexOf(req.body.previous_sku_id) : -1;
        const next = typeof req.body?.next_sku_id === "string" ? rest.indexOf(req.body.next_sku_id) : -1;
        const at = previous >= 0 ? previous + 1 : next >= 0 ? next : 0;
        rest.splice(at, 0, sku_id);
        wishlist.sku_ids = rest;
    }
    res.json(await serializeWishlist(req.user_id, await saveWishlist(req.user_id, wishlist)));
});

export default router;
