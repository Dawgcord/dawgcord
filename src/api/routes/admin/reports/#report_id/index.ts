import { IsNull } from "typeorm";
import { Request, Response, Router } from "express";
import { HTTPError } from "lambert-server/HTTPError";
import { route } from "@spacebar/api/middlewares";
import { Attachment, Channel, getDatabase, Message, Report } from "@spacebar/database";
import { emitEvent, MessageDeleteEvent } from "@spacebar/util";
import { AdminReportUpdateSchema } from "@spacebar/schemas";
import { moderationRevision } from "../../../../util/utility/aiModeration";
import { assertCanActOnUser, describeReports } from "@spacebar/api/util";

const router = Router({ mergeParams: true });

const findReport = (req: Request) => Report.findOneOrFail({ where: { id: req.params.report_id as string } });

router.get(
    "/",
    route({
        right: "VIEW_MODERATION",
        spacebarOnly: true,
        description: "A single report with its reporter, target and snapshot",
    }),
    async (req: Request, res: Response) => {
        const [report] = await describeReports([await findReport(req)], {
            ip: req.ip,
            userAgent: req.headers["user-agent"],
        });
        res.json(report);
    },
);

router.patch(
    "/",
    route({
        right: "MODERATE_USERS",
        spacebarOnly: true,
        requestBody: "AdminReportUpdateSchema",
        description: "Resolve, dismiss or reopen a report, optionally deleting the reported message",
    }),
    async (req: Request, res: Response) => {
        const body = req.body as AdminReportUpdateSchema;
        const database = getDatabase();
        if (!database) throw new HTTPError("Database unavailable", 503);
        let deleted: { id: string; channel_id: string; guild_id?: string } | undefined;
        const report = await database.transaction(async (manager) => {
            const report = await manager.findOneOrFail(Report, { where: { id: req.params.report_id as string }, lock: { mode: "pessimistic_write" } });
            if (body.delete_message) {
                if (!req.rights.has("MANAGE_MESSAGES")) throw new HTTPError("Deleting the reported message needs the MANAGE_MESSAGES right", 403);
                if (!report.message_id || !report.channel_id) throw new HTTPError("This report isn't about a message", 400);
                if (report.reported_user_id) await assertCanActOnUser(req, report.reported_user_id);
                const message = await manager.findOne(Message, { where: { id: report.message_id, channel_id: report.channel_id }, lock: { mode: "pessimistic_write" } });
                if (message) {
                    message.attachments = await manager.find(Attachment, { where: { message_id: message.id, channel_id: report.channel_id } });
                    if (report.type === "ai_message" && report.elements.ai_revision !== moderationRevision(message))
                        throw new HTTPError("The message changed since this AI flag. Review the current message or its newer flag before removing it.", 409);
                    const channel = await manager.findOne(Channel, { where: { id: report.channel_id }, select: { id: true, guild_id: true } });
                    await manager.delete(Message, { id: message.id, channel_id: report.channel_id });
                    deleted = { id: message.id, channel_id: report.channel_id, guild_id: channel?.guild_id };
                }
            }
            if (body.resolution_note !== undefined) report.resolution_note = body.resolution_note?.trim() || null;
            if (body.status !== undefined && body.status !== report.status) {
                report.status = body.status;
                report.resolved_by = body.status === "open" ? null : req.user_id;
                report.resolved_at = body.status === "open" ? null : new Date();
            }
            const related =
                body.include_related && body.status && body.status !== "open" && (report.message_id || report.reported_user_id)
                    ? await manager.find(Report, {
                          where: report.message_id
                              ? { message_id: report.message_id, status: "open" }
                              : { reported_user_id: report.reported_user_id!, message_id: IsNull(), status: "open" },
                      })
                    : [];
            for (const entry of [report, ...related.filter((item) => item.id !== report.id)]) {
                if (body.resolution_note !== undefined) entry.resolution_note = body.resolution_note?.trim() || null;
                if (body.status !== undefined && body.status !== entry.status) {
                    entry.status = body.status;
                    entry.resolved_by = body.status === "open" ? null : req.user_id;
                    entry.resolved_at = body.status === "open" ? null : new Date();
                }
                await manager.save(entry);
            }
            return report;
        });
        if (deleted) {
            try {
                await emitEvent({ event: "MESSAGE_DELETE", channel_id: deleted.channel_id, data: deleted } satisfies MessageDeleteEvent);
            } catch {
                console.error(`[Admin/Reports] Notification failed after removing message ${deleted.id}`);
            }
            console.info(`[Admin/Reports] ${req.user_id} removed message ${deleted.id} from report ${report.id}`);
        }

        const [described] = await describeReports([report], {
            ip: req.ip,
            userAgent: req.headers["user-agent"],
        });
        res.json(described);
    },
);

export default router;
