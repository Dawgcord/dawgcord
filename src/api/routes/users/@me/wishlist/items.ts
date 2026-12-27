import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { assertWishlistSku, loadWishlist, newWishlist, saveWishlist, serializeWishlist, WISHLIST_LIMIT } from "@spacebar/api/util";
import { FieldErrors } from "@spacebar/util";

const router = Router({ mergeParams: true });

router.post("/", route({ responses: { 200: {}, 400: { body: "APIErrorResponse" } } }), async (req: Request, res: Response) => {
    const sku_id = await assertWishlistSku(req.body?.sku_id);
    const wishlist = (await loadWishlist(req.user_id)) ?? newWishlist();
    if (!wishlist.sku_ids.includes(sku_id)) {
        if (wishlist.sku_ids.length >= WISHLIST_LIMIT) throw FieldErrors({ sku_id: { code: "MAX_WISHLIST_ITEMS", message: `A wishlist holds up to ${WISHLIST_LIMIT} items.` } });
        wishlist.sku_ids.unshift(sku_id);
    }
    res.json(await serializeWishlist(req.user_id, await saveWishlist(req.user_id, wishlist)));
});

export default router;
