import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { canViewWishlist, serializeWishlist } from "@spacebar/api/util";
import { User } from "@spacebar/database";
import { DiscordApiErrors } from "@spacebar/util";

const router = Router({ mergeParams: true });

router.get("/", route({ responses: { 200: {}, 404: { body: "APIErrorResponse" } } }), async (req: Request, res: Response) => {
    const { wishlist_id } = req.params as { [key: string]: string };
    const owner = await User.createQueryBuilder("owner").select(["owner.id"]).addSelect("owner.wishlist").where(`owner.wishlist->>'id' = :wishlist_id`, { wishlist_id }).getOne();
    if (!owner?.wishlist || !(await canViewWishlist(req.user_id, owner.id, owner.wishlist))) throw DiscordApiErrors.UNKNOWN_SKU.withParams("wishlist");
    res.json(await serializeWishlist(owner.id, owner.wishlist));
});

export default router;
