import { Request, Response, Router } from "express";
import { storage, setCacheControl, setCacheControlNotFound, fetchUpstreamAsset, sendAsset, sendSvgAsRequested, webmToAnimatedWebp, isWebm } from "../../util";

const router = Router({ mergeParams: true });

// Custom nameplates are stored with the rest of the collectible art, but the web client
// requests them from /assets/collectibles rather than /media/v1/collectibles-shop.
router.get("/*path", setCacheControl, async (req: Request, res: Response) => {
    const asset = ([req.params.path].flat() as string[]).join("/");
    if (!validAssetPath(asset)) return setCacheControlNotFound(req, res);

    if (asset.endsWith("/asset.webp")) return sendMotion(req, res, asset.slice(0, -"/asset.webp".length));

    const nameplate = /^nameplates\/custom\/(\d{1,24})\/(static\.png|asset\.webm)$/.exec(asset);
    if (nameplate) {
        const [, sku, filename] = nameplate;
        const localPaths = filename === "static.png" ? ["static"] : ["video", "animated"];
        for (const slot of localPaths) {
            const file = await storage.get(`collectibles-shop/${sku}/${slot}`);
            if (file && filename === "static.png" && isSvg(file)) return sendSvgAsRequested(res, filename, file, 1200, false);
            if (file) return sendAsset(res, file, asset);
        }
    }

    // Also proxy official collectible assets, so redirecting the global CDN endpoint to this
    // instance does not break stock nameplates or other assets in the same namespace.
    const cachePath = `collectibles-assets-upstream/${asset}`;
    const file = (await storage.get(cachePath)) ?? (await fetchUpstreamAsset(cachePath, `https://cdn.discordapp.com/assets/collectibles/${asset}`));
    if (!file) return setCacheControlNotFound(req, res);
    return sendAsset(res, file, asset);
});

async function motionSource(base: string): Promise<Buffer | null> {
    const custom = /^nameplates\/custom\/(\d{1,24})$/.exec(base);
    if (custom) {
        for (const slot of ["video", "animated"]) {
            const file = await storage.get(`collectibles-shop/${custom[1]}/${slot}`);
            if (file) return file;
        }
        return null;
    }
    const cachePath = `collectibles-assets-upstream/${base}/asset.webm`;
    return (await storage.get(cachePath)) ?? (await fetchUpstreamAsset(cachePath, `https://cdn.discordapp.com/assets/collectibles/${base}/asset.webm`));
}

async function sendMotion(req: Request, res: Response, base: string) {
    const cachePath = `collectibles-motion/${base}/asset.webp`;
    const cached = await storage.get(cachePath);
    if (cached) return res.type("image/webp").send(cached);
    const source = await motionSource(base);
    if (!source) return setCacheControlNotFound(req, res);
    if (!isWebm(source)) return sendAsset(res, source, `${base}/asset`);
    const webp = await webmToAnimatedWebp(source, cachePath);
    if (!webp) return setCacheControlNotFound(req, res);
    await storage.set(cachePath, webp, "system:cache").catch(() => undefined);
    return res.type("image/webp").send(webp);
}

function isSvg(file: Buffer) {
    const head = file.subarray(0, 512).toString("utf8").trimStart();
    return head.startsWith("<svg") || (head.startsWith("<?xml") && head.includes("<svg"));
}

function validAssetPath(asset: string) {
    if (!asset || asset.length > 512) return false;
    const parts = asset.split("/");
    return parts.length <= 8 && parts.every((part) => part !== "." && part !== ".." && /^[a-z0-9][a-z0-9._-]{0,127}$/i.test(part));
}

export default router;
