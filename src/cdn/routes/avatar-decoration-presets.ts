import { Router, Response, Request } from "express";
import { fileTypeFromBuffer } from "file-type";
import { AvatarDecoration } from "@spacebar/database";
import { CollectibleItemType, Collectibles } from "@spacebar/util";
import { storage, setCacheControl, setCacheControlNotFound, fetchUpstreamAsset } from "../util";

const router = Router({ mergeParams: true });

router.get("/:avatar_decoration_data_asset", setCacheControl, async (req: Request, res: Response) => {
    const { avatar_decoration_data_asset } = req.params as { [key: string]: string };
    // Clients ask for "<asset>.png" (the web client) or the bare asset; files and records may be under either.
    const asset = avatar_decoration_data_asset.replace(/\.(?:png|gif|webp|jpe?g)$/i, "");
    if (!/^[\w-]{1,128}$/.test(asset)) return setCacheControlNotFound(req, res);

    const file = (await storage.get(`avatar-decoration-presets/${avatar_decoration_data_asset}`)) ?? (asset !== avatar_decoration_data_asset ? await storage.get(`avatar-decoration-presets/${asset}`) : null);
    if (!file) {
        if (await tryReturnFromCollectiblesShop(req, res, asset)) return;
        if (!/^(a_)?[0-9a-f]{32}$/.test(asset)) return setCacheControlNotFound(req, res);
        const passthrough = req.query.passthrough !== "false";
        const upstream = await fetchUpstreamAsset(
            `avatar-decoration-presets-upstream/${asset}${passthrough ? "" : "-static"}`,
            `https://cdn.discordapp.com/avatar-decoration-presets/${asset}.png?size=240&passthrough=${passthrough}`,
        );
        if (!upstream) return setCacheControlNotFound(req, res);
        res.set("Content-Type", (await fileTypeFromBuffer(upstream))?.mime ?? "image/png");
        return res.send(upstream);
    }
    const type = await fileTypeFromBuffer(file);

    res.set("Content-Type", type?.mime ?? "image/png");

    return res.send(file);
});

async function tryReturnFromCollectiblesShop(req: Request, res: Response, avatar_decoration_data_asset: string) {
    // The instance's own decorations: an uploaded preset, or a decoration from the shop's custom packs (its art is
    // kept under the item's SKU) — whichever owns this asset.
    const coll = (await AvatarDecoration.findOne({ where: { asset: avatar_decoration_data_asset } })) ?? (await AvatarDecoration.findOne({ where: { asset: `${avatar_decoration_data_asset}.png` } }));
    const shopItem = coll ? undefined : [...(await Collectibles.get()).items.values()].find((item) => item.type === CollectibleItemType.AVATAR_DECORATION && item.asset === avatar_decoration_data_asset);
    const owner = coll?.id ?? shopItem?.sku_id;
    if (!owner) return false;

    const basePath = `collectibles-shop/${owner}`;

    let file: Buffer<ArrayBufferLike> | null;
    if (await storage.exists(basePath + "/animated")) {
        file = await storage.get(basePath + "/animated");
    } else if (await storage.exists(basePath + "/static")) {
        file = await storage.get(basePath + "/static");
    } else return false;

    const type = await fileTypeFromBuffer(file!);

    res.set("Content-Type", type?.mime);

    res.send(file);
    return true;
}

export default router;
