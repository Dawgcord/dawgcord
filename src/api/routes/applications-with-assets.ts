/* SPDX-License-Identifier: AGPL-3.0-only */
import { Request, Response, Router } from "express";
import { In } from "typeorm";
import { Application, TeamMember } from "@spacebar/database";
import { TeamMemberState } from "@spacebar/schemas";
import { route } from "@spacebar/api/middlewares";
import { toOwnedApplication } from "@spacebar/api/util/handlers/Application";

const router = Router({ mergeParams: true });

router.get(
    "/",
    route({
        description: "List applications owned by the current user, including their application assets.",
        query: {
            with_team_applications: { type: "boolean", required: false },
        },
    }),
    async (req: Request, res: Response) => {
        const includeTeamApplications = String(req.query.with_team_applications ?? "false").toLowerCase() === "true";
        let teamIds: string[] = [];

        if (includeTeamApplications) {
            const memberships = await TeamMember.find({
                where: { user_id: req.user_id, membership_state: TeamMemberState.ACCEPTED },
                select: { team_id: true },
            });
            teamIds = [...new Set(memberships.map((membership) => membership.team_id).filter((id): id is string => typeof id === "string" && id.length > 0))];
        }

        const where = [{ owner_id: req.user_id }, ...(teamIds.length ? [{ team: { id: In(teamIds) } }] : [])];
        const applications = await Application.find({
            where,
            relations: { owner: true, bot: true, team: true },
            order: { id: "ASC" },
        });

        res.json({
            applications: applications.map(toOwnedApplication),
            assets: Object.fromEntries(applications.map((application) => [application.id, application.assets ?? []])),
        });
    },
);

export default router;
