/* SPDX-License-Identifier: AGPL-3.0-only */
import crypto from "node:crypto";

const MAX_ENTRIES = 512;
const cache = new Map<string, Promise<Buffer | null>>();

export function rasterizeSvg(svg: string | Buffer, size: number, square = true) {
    const source = typeof svg === "string" ? Buffer.from(svg) : svg;
    const key = `${size}:${square ? "s" : "w"}:${crypto.createHash("sha1").update(source).digest("hex")}`;
    const hit = cache.get(key);
    if (hit) return hit;
    const pending = (async () => {
        try {
            const sharp = require("sharp") as typeof import("sharp");
            const image = sharp(source, { density: 300 });
            return await (square ? image.resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }) : image.resize({ width: size })).png().toBuffer();
        } catch {
            cache.delete(key);
            return null;
        }
    })();
    if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value!);
    cache.set(key, pending);
    return pending;
}

export async function sendSvgAsRequested(res: import("express").Response, requested: string, svg: string | Buffer, size: number, square = true) {
    const extension = requested.toLowerCase().split("?")[0].split(".").pop();
    if (extension === "png" || extension === "jpg" || extension === "jpeg" || extension === "webp") {
        const png = await rasterizeSvg(svg, size, square);
        if (png && extension === "webp") {
            try {
                const sharp = require("sharp") as typeof import("sharp");
                return res.type("image/webp").send(await sharp(png).webp({ lossless: true }).toBuffer());
            } catch {
                return res.type("image/png").send(png);
            }
        }
        if (png) return res.type("image/png").send(png);
    }
    return res.type("image/svg+xml").send(svg);
}
