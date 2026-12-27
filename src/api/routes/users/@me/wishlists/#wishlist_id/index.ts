import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { ownWishlist, saveWishlist, serializeWishlist, WISHLIST_PRIVATE, WISHLIST_PUBLIC } from "@spacebar/api/util";
import { FieldErrors } from "@spacebar/util";

const router = Router({ mergeParams: true });

router.patch("/", route({ responses: { 200: {}, 400: { body: "APIErrorResponse" } } }), async (req: Request, res: Response) => {
    const { wishlist_id } = req.params as { [key: string]: string };
    const wishlist = await ownWishlist(req.user_id, wishlist_id);
    const visibility = Number(req.body?.visibility);
    if (req.body?.visibility !== undefined) {
        if (!Number.isInteger(visibility) || visibility < WISHLIST_PUBLIC || visibility > WISHLIST_PRIVATE)
            throw FieldErrors({ visibility: { code: "BASE_TYPE_CHOICES", message: "Choose who can see your wishlist." } });
        wishlist.visibility = visibility;
    }
    res.json(await serializeWishlist(req.user_id, await saveWishlist(req.user_id, wishlist)));
});

export default router;
