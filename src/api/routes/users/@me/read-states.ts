import { Request, Response, Router } from "express";
import { In } from "typeorm";
import { route } from "@spacebar/api/middlewares";
import { ReadState } from "@spacebar/database";
import { FieldErrors } from "@spacebar/util";

const router: Router = Router({ mergeParams: true });

// Where you have read up to in some channels. The Android app asks before catching up on notifications it may have
// missed while offline, so it never notifies about something you already read on another device. Only your own read
// states are ever returned.
router.get("/", route({ responses: { 200: {} } }), async (req: Request, res: Response) => {
    const raw = typeof req.query.channel_ids === "string" ? req.query.channel_ids : "";
    const ids = [...new Set(raw.split(",").map((id) => id.trim()))].filter((id) => /^\d{1,20}$/.test(id));
    if (ids.length > 100) throw FieldErrors({ channel_ids: { code: "BASE_TYPE_MAX_LENGTH", message: "At most 100 channels." } });
    if (!ids.length) return res.json([]);
    const states = await ReadState.find({
        where: { user_id: req.user_id, channel_id: In(ids) },
        select: { channel_id: true, last_message_id: true, mention_count: true },
    });
    res.json(states.map((s) => ({ channel_id: s.channel_id, last_message_id: s.last_message_id ?? null, mention_count: s.mention_count ?? 0 })));
});

export default router;
