import crypto from "node:crypto";
import { Router, Response, Request } from "express";
import { fileTypeFromBuffer } from "file-type";
import { HTTPError } from "lambert-server/HTTPError";
import { Config } from "@spacebar/util";
import { storage, internalUpload, setCacheControl, setCacheControlNotFound, fetchUpstreamAsset, gameArtCandidates, fallbackGameTile, rasterizeSvg } from "../util";
import { fallbackGameArtHash } from "@spacebar/api/util/utility/games";

// TODO: check premium and animated pfp are allowed in the config
// TODO: generate different sizes of icon
// TODO: generate different image types of icon
// TODO: delete old icons

const ANIMATED_MIME_TYPES = ["image/apng", "image/gif", "image/gifv"];
const STATIC_MIME_TYPES = ["image/png", "image/jpeg", "image/webp", "image/avif", "image/svg+xml", "image/svg"];
const ALLOWED_MIME_TYPES = [...ANIMATED_MIME_TYPES, ...STATIC_MIME_TYPES];

const router = Router({ mergeParams: true });

const pathPrefix = "app-icons";
router.post(
    "/:guild_id",
    internalUpload(async (req: Request, res: Response) => {
        if (req.headers.signature !== Config.get().security.requestSignature) throw new HTTPError("Invalid request signature");
        if (!req.file) throw new HTTPError("Missing file");
        const { buffer, size } = req.file;
        const { guild_id } = req.params as { [key: string]: string };

        let hash = crypto.createHash("md5").update(buffer).digest("hex");

        const type = await fileTypeFromBuffer(buffer);
        if (!type || !ALLOWED_MIME_TYPES.includes(type.mime)) throw new HTTPError("Invalid file type");
        if (ANIMATED_MIME_TYPES.includes(type.mime)) hash = `a_${hash}`; // animated icons have a_ infront of the hash

        const path = `${pathPrefix}/${guild_id}/${hash}`;
        const endpoint = Config.get().cdn.endpointPublic;

        await storage.set(path, buffer);

        return res.json({
            id: hash,
            content_type: type.mime,
            size,
            url: `${endpoint}${req.baseUrl}/${guild_id}/${hash}`,
        });
    }),
);

router.get("/:guild_id", setCacheControl, async (req: Request, res: Response) => {
    let { guild_id } = req.params as { [key: string]: string };
    guild_id = guild_id.split(".")[0]; // remove .file extension
    const path = `${pathPrefix}/${guild_id}`;

    const file = await storage.get(path);
    if (!file) return setCacheControlNotFound(req, res);
    const type = await fileTypeFromBuffer(file);

    res.set("Content-Type", type?.mime);

    return res.send(file);
});

const FOUND_TTL = 6 * 3_600_000;
const MISSING_TTL = 10 * 60_000;
const resolved = new Map<string, { path: string | null; expires: number }>();

function remember(key: string, path: string | null) {
    if (resolved.size >= 4096) resolved.delete(resolved.keys().next().value!);
    resolved.set(key, { path, expires: Date.now() + (path ? FOUND_TTL : MISSING_TTL) });
}

async function gameArt(id: string, hash: string) {
    const key = `${id}/${hash}`;
    const known = resolved.get(key);
    if (known && known.expires > Date.now()) return known.path ? await storage.get(known.path) : null;
    for (const candidate of await gameArtCandidates(id, hash)) {
        const path = `${pathPrefix}/${candidate.id}/${candidate.hash}`;
        const file = await fetchUpstreamAsset(path, `https://cdn.discordapp.com/app-icons/${candidate.id}/${candidate.hash}.png?size=1024`);
        if (!file) continue;
        remember(key, path);
        return file;
    }
    remember(key, null);
    return null;
}

export const getAvatar = async (req: Request, res: Response) => {
    const { guild_id } = req.params as { [key: string]: string };
    let { hash } = req.params as { [key: string]: string };
    hash = hash.split(".")[0];
    const path = `${pathPrefix}/${guild_id}/${hash}`;

    const valid = /^\d{16,20}$/.test(guild_id) && /^(a_)?[0-9a-f]{32}$/.test(hash);
    const file = (await storage.get(path)) ?? (valid ? await gameArt(guild_id, hash) : null) ?? (valid && hash === fallbackGameArtHash(guild_id) ? await rasterizeSvg(fallbackGameTile(guild_id), 256) : null);
    if (!file) return setCacheControlNotFound(req, res);
    const type = await fileTypeFromBuffer(file);

    res.set("Content-Type", type?.mime);

    return res.send(file);
};

router.get("/:guild_id/:hash", setCacheControl, getAvatar);

router.delete("/:guild_id/:id", async (req: Request, res: Response) => {
    if (req.headers.signature !== Config.get().security.requestSignature) throw new HTTPError("Invalid request signature");
    const { guild_id, id } = req.params as { [key: string]: string };
    const path = `${pathPrefix}/${guild_id}/${id}`;

    await storage.delete(path);

    return res.send({ success: true });
});

export default router;
