/* SPDX-License-Identifier: AGPL-3.0-only */
import { In } from "typeorm";
import { AutomodAction, AutomodAppeal, type AutomodAppealRestriction, User } from "@spacebar/database";
import { AccountStandingState, UserFlags } from "@spacebar/schemas";
import { reverseAutomodAction } from "./instanceAutomod";

export const APPEAL_MESSAGE_LIMIT = 1000;
const RULE_REASONS: Record<string, string> = {
    hard_r: "a blocked slur", soft_a: "a blocked slur", word: "a term on a blocked word list",
    name_blocklist: "a blocked display name", ip_limit: "excessive registrations from one network",
};
const ACTIONS_FOR: Record<AutomodAppealRestriction, string[]> = {
    held: ["hold"], suspended: ["suspend", "federation_block"], disabled: ["disable", "federation_block"],
};
export interface AppealSubject {
    id: string;
    username?: string | null;
    join_status?: string | null;
    suspended_until?: Date | string | null;
    disabled?: boolean | null;
    flags?: number | string | bigint | null;
    account_standing?: number | null;
}
export const appealRestrictionOf = (user: AppealSubject, now = Date.now()): AutomodAppealRestriction | null => {
    if (user.join_status === "pending") return "held";
    if (user.suspended_until && new Date(user.suspended_until).getTime() > now) return "suspended";
    if (user.account_standing === AccountStandingState.SUSPENDED || (user.disabled && (BigInt(user.flags ?? 0) & UserFlags.FLAGS.DISABLED) !== 0n)) return "disabled";
    return null;
};
export const describeRestriction = (restriction: AutomodAppealRestriction, rule: string | null | undefined, at?: Date | null) => {
    const when = at ? ` on ${new Date(at).toUTCString()}` : "";
    if (rule && RULE_REASONS[rule]) return `Automod ${restriction === "held" ? "held" : restriction} the account${when} because of ${RULE_REASONS[rule]}.`;
    if (restriction === "held") return "Your account is awaiting moderator approval.";
    return `This account was ${restriction === "suspended" ? "suspended" : "disabled"} by moderation${when}.`;
};
export async function appealState(user: AppealSubject) {
    const restriction = appealRestrictionOf(user);
    if (!restriction) return { restricted: false as const };
    const action = await AutomodAction.findOne({
        where: { user_id: user.id, action: In(ACTIONS_FOR[restriction] as AutomodAction["action"][]), reversed: false },
        order: { created_at: "DESC" },
        select: { id: true, rule: true, created_at: true, action: true },
    });
    const untilKey = restriction === "suspended" && user.suspended_until ? new Date(user.suspended_until).getTime() : "manual";
    const restriction_key = `${restriction}:${action?.id ?? untilKey}`;
    const appeal = await AutomodAppeal.findOne({ where: { user_id: user.id, restriction_key } });
    return {
        restricted: true as const, restriction, restriction_key, action,
        reason: describeRestriction(restriction, action?.rule, action?.created_at),
        until: restriction === "suspended" && user.suspended_until ? new Date(user.suspended_until).toISOString() : null,
        appeal,
    };
}
export const publicAppealState = (state: Awaited<ReturnType<typeof appealState>>) => state.restricted
    ? { restricted: true, restriction: state.restriction, reason: state.reason, until: state.until,
        can_appeal: !state.appeal,
        appeal: state.appeal ? { status: state.appeal.status, created_at: state.appeal.created_at, message: state.appeal.message } : null }
    : { restricted: false, can_appeal: false, appeal: null };
export async function submitAppeal(user: AppealSubject, message: string) {
    const state = await appealState(user);
    if (!state.restricted || state.appeal) return { state, created: false };
    const appeal = AutomodAppeal.create({ user_id: user.id, username: user.username ?? null,
        restriction: state.restriction, restriction_key: state.restriction_key,
        action_id: state.action?.id ?? null, rule: state.action?.rule ?? null,
        reason: state.reason, message: message.trim().slice(0, APPEAL_MESSAGE_LIMIT) });
    const saved = await appeal.save().catch((error: unknown) => {
        // A duplicate unique key is expected during concurrent submits. Other DB errors must not be silenced.
        if (typeof error === "object" && error !== null && "code" in error && (["23505", "SQLITE_CONSTRAINT", "SQLITE_CONSTRAINT_UNIQUE"] as unknown[]).includes(error.code)) return null;
        throw error;
    });
    return { state: { ...state, appeal: saved ?? (await AutomodAppeal.findOne({ where: { user_id: user.id, restriction_key: state.restriction_key } })) }, created: !!saved };
}
export async function resolveAutomodAppeal(appeal: AutomodAppeal, accepted: boolean, staff_id: string) {
    // Claim the pending appeal once, even when two moderators click at the same time.
    const claimed = await AutomodAppeal.update({ id: appeal.id, status: "pending" }, {
        status: accepted ? "accepted" : "denied", resolved_at: new Date(), resolved_by: staff_id,
    });
    if (!claimed.affected) return false;
    if (!accepted) return true;
    try {
        const user = await User.findOne({ where: { id: appeal.user_id }, select: {
            id: true, join_status: true, suspended_until: true, disabled: true, flags: true, account_standing: true,
        } });
        if (!user || appealRestrictionOf(user) !== appeal.restriction) return true;
        const action = appeal.action_id ? await AutomodAction.findOne({ where: { id: appeal.action_id, user_id: appeal.user_id } }) : null;
        // A later active automod action may have replaced the restriction since the appeal was sent.
        const newest = await AutomodAction.findOne({
            where: { user_id: appeal.user_id, action: In(ACTIONS_FOR[appeal.restriction] as AutomodAction["action"][]), reversed: false },
            order: { created_at: "DESC" }, select: { id: true },
        });
        if (newest && newest.id !== appeal.action_id) return true;
        if (appeal.action_id && !action) return true;
        if (action && !action.reversed) await reverseAutomodAction(action, staff_id, "false_positive");
        if (appeal.restriction === "held") {
            await User.update({ id: appeal.user_id, join_status: "pending" }, { join_status: "approved" });
        } else if (appeal.restriction === "suspended") {
            const currentUntil = user.suspended_until ? new Date(user.suspended_until).getTime() : 0;
            if (!action?.suspended_until || currentUntil <= new Date(action.suspended_until).getTime() + 1000) {
                await User.update({ id: appeal.user_id }, { suspended_until: null });
            }
        } else if (appeal.restriction === "disabled") {
            const flags = BigInt(user.flags ?? 0) & ~UserFlags.FLAGS.DISABLED;
            await User.update({ id: appeal.user_id }, { disabled: false, account_standing: null, flags: Number(flags) });
        }
        return true;
    } catch (error) {
        // Avoid permanently claiming a failed review while the actual restriction still exists.
        await AutomodAppeal.update({ id: appeal.id, resolved_by: staff_id, status: "accepted" }, {
            status: "pending", resolved_at: null, resolved_by: null,
        }).catch(() => undefined);
        throw error;
    }
}
