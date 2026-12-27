import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { CloudAttachment } from "@spacebar/database";
import { Config } from "@spacebar/util";
import { HTTPError } from "lambert-server/HTTPError";

const router = Router({ mergeParams: true });

// The current web client deletes a pending upload at /attachments/<upload_filename>.
// Keep this top-level endpoint alongside the older channel-scoped endpoint.
router.delete(
    "/",
    route({}),
    async (req: Request, res: Response) => {
        const rawPath = req.params.cloud_attachment_url as string | string[];
        const uploadFilename = Array.isArray(rawPath) ? rawPath.join("/") : rawPath;
        const parts = uploadFilename.split("/");
        if (
            parts.length !== 4 ||
            !/^\d{1,19}$/.test(parts[0]) ||
            !/^CLOUD_\d{1,19}_[A-Za-z0-9]{1,256}$/.test(parts[1]) ||
            !/^[A-Za-z0-9_-]{1,64}$/.test(parts[2]) ||
            !/^[A-Za-z0-9._-]{1,255}$/.test(parts[3]) ||
            parts[3] === "." ||
            parts[3] === ".."
        ) {
            throw new HTTPError("Attachment not found", 404);
        }

        const attachment = await CloudAttachment.findOne({ where: { uploadFilename } });
        if (!attachment) throw new HTTPError("Attachment not found", 404);
        if (attachment.userId !== req.user_id) {
            return res.status(403).json({ code: 403, message: "You do not own this attachment." });
        }
        if (attachment.channelId !== parts[0]) {
            return res.status(400).json({ code: 400, message: "Attachment does not belong to this channel." });
        }

        const endpoint = Config.get().cdn.endpointPrivate?.replace(/\/+$/, "");
        if (!endpoint) throw new HTTPError("Attachment storage is unavailable", 503);
        const response = await fetch(`${endpoint}/attachments/${attachment.uploadFilename}`, {
            method: "DELETE",
            headers: { signature: Config.get().security.requestSignature },
        });

        // Cancellation should be idempotent: the temporary object may already have been
        // removed by an upload retry or another cleanup request.
        if (!response.ok && response.status !== 404) {
            throw new HTTPError(`Could not remove pending attachment (${response.status})`, 502);
        }
        await attachment.remove();
        return res.status(204).end();
    },
);

export default router;
