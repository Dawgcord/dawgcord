import { Router, Response, Request } from "express";
import { HTTPError } from "lambert-server/HTTPError";
import { fileTypeFromBuffer } from "file-type";
import { storage, setCacheControl, setCacheControlNotFound, internalUpload, validateServerAuth, fetchUpstreamAsset, sendAsset } from "../../../util";
import { CollectibleItemType, Collectibles, Config } from "@spacebar/util";
import crypto from "node:crypto";

const ANIMATED_MIME_TYPES = ["image/apng", "image/gif", "image/gifv"];
const STATIC_MIME_TYPES = ["image/png", "image/jpeg", "image/webp", "image/avif", "image/svg+xml", "image/svg"];

const router = Router({ mergeParams: true });

router.get("/:sku_id/static", setCacheControl, async (req: Request, res: Response) => {
    const { sku_id } = req.params as { [key: string]: string };
    const basePath = `collectibles-shop/${sku_id}`;

    let file: Buffer<ArrayBufferLike> | null;
    if (await storage.exists(basePath + "/static")) {
        file = await storage.get(basePath + "/static");
    } else if (await storage.exists(basePath + "/animated")) {
        file = await storage.get(basePath + "/animated");
    } else {
        const art = (await upstreamBuffer(`${sku_id}/static`)) ?? (await previewArt(sku_id));
        if (!art) return setCacheControlNotFound(req, res);
        return sendAsset(res, art, `${sku_id}/static`);
    }

    const type = await fileTypeFromBuffer(file!);

    res.set("Content-Type", type?.mime);

    return res.send(file);
});

router.get("/:sku_id/animated", setCacheControl, async (req: Request, res: Response) => {
    const { sku_id } = req.params as { [key: string]: string };
    const basePath = `collectibles-shop/${sku_id}`;

    let file: Buffer<ArrayBufferLike> | null = null;
    if (await storage.exists(basePath + "/animated")) {
        file = await storage.get(basePath + "/animated");
    } else if (await storage.exists(basePath + "/static")) {
        file = await storage.get(basePath + "/static");
    }

    if (file) {
        const type = await fileTypeFromBuffer(file);
        res.set("Content-Type", type?.mime);
        return res.send(file);
    }

    // nothing stored locally: ask Discord for the animated art, and if the SKU has none
    // (static-only items), fall back to its static art instead of returning a 404
    const upstream = (await upstreamBuffer(`${sku_id}/animated`)) ?? (await upstreamBuffer(`${sku_id}/static`)) ?? (await previewArt(sku_id));
    if (!upstream) return setCacheControlNotFound(req, res);
    return sendAsset(res, upstream, `${sku_id}/animated`);
});

// any other art (nameplate videos, frame layers, the admin panel's uploads) is served from storage first
router.get("/*path", setCacheControl, async (req: Request, res: Response) => {
    const asset = ([req.params.path].flat() as string[]).join("/");
    if (!validAssetPath(asset)) return setCacheControlNotFound(req, res);
    const file = await storage.get(`collectibles-shop/${asset}`);
    if (!file) return sendUpstream(req, res, asset);
    res.set("Content-Type", (await fileTypeFromBuffer(file))?.mime ?? "application/octet-stream");
    return res.send(file);
});

const validAssetPath = (asset: string) => {
    const segments = asset.split("/");
    return segments.length <= 4 && segments.every((x) => /^[a-z0-9_-]{1,64}$/i.test(x));
};

async function upstreamBuffer(asset: string): Promise<Buffer | null> {
    if (!validAssetPath(asset)) return null;
    const path = `collectibles-shop-upstream/${asset}`;
    const mediaAsset = (await storage.get(path)) ?? (await fetchUpstreamAsset(path, `https://cdn.discordapp.com/media/v1/collectibles-shop/${asset}`));
    if (mediaAsset) return mediaAsset;

    // Some profile-effect catalogues still reference the legacy profile_effects namespace.
    // Fall back only for opaque SHA-256 asset ids; SKU routes and admin-managed paths remain
    // scoped to collectibles-shop and are never reinterpreted.
    if (/^[0-9a-f]{64}$/i.test(asset)) {
        const legacyPath = `collectibles-profile-effects-upstream/${asset}`;
        return (
            (await storage.get(legacyPath)) ??
            (await fetchUpstreamAsset(legacyPath, `https://cdn.discordapp.com/assets/profile_effects/${asset}`))
        );
    }
    return null;
}

async function previewArt(sku_id: string): Promise<Buffer | null> {
    if (!/^\d{1,20}$/.test(sku_id)) return null;
    for (const slot of ["thumbnail", "effect"]) {
        const file = await storage.get(`collectibles-shop/${sku_id}/${slot}`);
        if (file) return file;
    }
    const frame = await Collectibles.item(sku_id, CollectibleItemType.PROFILE_FRAME).catch(() => undefined);
    const layers = ((frame?.layers ?? []) as { id?: unknown; order?: string; anchor?: string }[])
        .filter((layer) => typeof layer.id === "string" && /^[a-z0-9_-]{1,64}$/i.test(layer.id))
        .sort((a, b) => Number(a.order !== "front") - Number(b.order !== "front") || Number(a.anchor !== "top") - Number(b.anchor !== "top"));
    for (const layer of layers) {
        const asset = `${sku_id}/${layer.id}/static`;
        const file = (await storage.get(`collectibles-shop/${asset}`)) ?? (await upstreamBuffer(asset));
        if (file) return file;
    }
    return null;
}

async function sendUpstream(req: Request, res: Response, asset: string) {
    const file = await upstreamBuffer(asset);
    if (!file) return setCacheControlNotFound(req, res);
    return sendAsset(res, file, asset);
}

router.post(
    "/:sku_id/animated",
    validateServerAuth,
    internalUpload(async (req: Request, res: Response) => {
        if (!req.file) throw new HTTPError("Missing file");
        const { buffer, size } = req.file;
        const { sku_id } = req.params as { [key: string]: string };

        let hash = crypto.createHash("md5").update(buffer).digest("hex");

        const type = await fileTypeFromBuffer(buffer);
        if (!type || !ANIMATED_MIME_TYPES.includes(type.mime)) throw new HTTPError("Invalid file type");
        if (ANIMATED_MIME_TYPES.includes(type.mime)) hash = `a_${hash}`; // animated icons have a_ infront of the hash

        const path = `collectibles-shop/${sku_id}/animated`;
        await storage.set(path, buffer);

        return res.json({
            id: sku_id,
            hash: hash,
            content_type: type.mime,
            size,
            url: `${Config.get().cdn.endpointPublic}media/v1/collectibles-shop/${sku_id}/animated`,
        });
    }),
);

router.post(
    "/:sku_id/static",
    validateServerAuth,
    internalUpload(async (req: Request, res: Response) => {
        if (!req.file) throw new HTTPError("Missing file");
        const { buffer, size } = req.file;
        const { sku_id } = req.params as { [key: string]: string };

        const hash = crypto.createHash("md5").update(buffer).digest("hex");

        const type = await fileTypeFromBuffer(buffer);
        if (!type || !STATIC_MIME_TYPES.includes(type.mime)) throw new HTTPError("Invalid file type");

        const path = `collectibles-shop/${sku_id}/static`;
        await storage.set(path, buffer);

        return res.json({
            id: sku_id,
            hash: hash,
            content_type: type.mime,
            size,
            url: `${Config.get().cdn.endpointPublic}media/v1/collectibles-shop/${sku_id}/static`,
        });
    }),
);

// the admin panel's store uploads: any art slot under a SKU, such as <sku>/video or <sku>/<layer id>/static
const UPLOAD_MIME_TYPES = [...STATIC_MIME_TYPES, ...ANIMATED_MIME_TYPES, "video/webm", "video/mp4"];

router.post(
    "/*path",
    validateServerAuth,
    internalUpload(async (req: Request, res: Response) => {
        if (!req.file) throw new HTTPError("Missing file");
        const asset = ([req.params.path].flat() as string[]).join("/");
        if (!validAssetPath(asset) || asset.split("/").length < 2) throw new HTTPError("Invalid asset path");
        const { buffer, size } = req.file;
        const type = await fileTypeFromBuffer(buffer);
        if (!type || !UPLOAD_MIME_TYPES.includes(type.mime)) throw new HTTPError("Invalid file type");
        await storage.set(`collectibles-shop/${asset}`, buffer);
        return res.json({
            id: asset,
            hash: crypto.createHash("md5").update(buffer).digest("hex"),
            content_type: type.mime,
            size,
        });
    }),
);

router.delete("/*path", validateServerAuth, async (req: Request, res: Response) => {
    const asset = ([req.params.path].flat() as string[]).join("/");
    if (!validAssetPath(asset)) throw new HTTPError("Invalid asset path");
    if (await storage.exists(`collectibles-shop/${asset}`)) await storage.delete(`collectibles-shop/${asset}`);
    return res.json({ success: true });
});

export default router;
