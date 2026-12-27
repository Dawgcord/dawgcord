import { Relationship, User, UserWishlist } from "@spacebar/database";
import { Collectibles, DiscordApiErrors, FieldErrors, Snowflake } from "@spacebar/util";
import { RelationshipType } from "@spacebar/schemas";

export const WISHLIST_LIMIT = 100;
export const WISHLIST_PUBLIC = 0;
export const WISHLIST_FRIENDS = 1;
export const WISHLIST_PRIVATE = 2;
const COLLECTIBLES_PRODUCT_LINE = 7;

export async function loadWishlist(user_id: string) {
    const user = await User.findOne({ where: { id: user_id }, select: { id: true, wishlist: true } });
    return user?.wishlist ?? null;
}

export async function saveWishlist(user_id: string, wishlist: UserWishlist) {
    wishlist.updated_at = new Date().toISOString();
    await User.update({ id: user_id }, { wishlist });
    return wishlist;
}

export function newWishlist(): UserWishlist {
    return { id: Snowflake.generate(), visibility: WISHLIST_PUBLIC, updated_at: new Date().toISOString(), sku_ids: [] };
}

export async function ownWishlist(user_id: string, wishlist_id: string) {
    const wishlist = await loadWishlist(user_id);
    if (!wishlist || wishlist.id !== wishlist_id) throw DiscordApiErrors.UNKNOWN_SKU.withParams("wishlist");
    return wishlist;
}

export async function canViewWishlist(viewer_id: string, owner_id: string, wishlist: UserWishlist) {
    if (viewer_id === owner_id || wishlist.visibility === WISHLIST_PUBLIC) return true;
    if (wishlist.visibility === WISHLIST_PRIVATE) return false;
    return Relationship.exists({ where: { from_id: owner_id, to_id: viewer_id, type: RelationshipType.FRIEND } });
}

export async function serializeWishlist(user_id: string, wishlist: UserWishlist) {
    const items = [];
    for (const sku_id of wishlist.sku_ids) {
        const product = await Collectibles.product(sku_id);
        if (product) items.push({ ...product, sku_id, sku_product_line: COLLECTIBLES_PRODUCT_LINE });
    }
    return { id: wishlist.id, user_id, visibility: wishlist.visibility, updated_at: wishlist.updated_at, wishlist_items: items, storefront_pricing: null };
}

export function wishlistSettings(wishlist: UserWishlist | null | undefined) {
    if (!wishlist) return {};
    return { [wishlist.id]: { updated_at: wishlist.updated_at, visibility: wishlist.visibility } };
}

export async function assertWishlistSku(sku_id: unknown) {
    if (typeof sku_id !== "string" || !/^\d{1,20}$/.test(sku_id) || !(await Collectibles.product(sku_id)))
        throw FieldErrors({ sku_id: { code: "BASE_TYPE_INVALID", message: "That item isn't in the shop." } });
    return sku_id;
}
