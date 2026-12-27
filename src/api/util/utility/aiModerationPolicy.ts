/* SPDX-License-Identifier: AGPL-3.0-only */
// Pure policy helpers for AI moderation: settings validation, hiding member names from the classifier, and
// confidence thresholds. No database or network access, so it can be tested on its own.
import type { ModerationVerdict } from "./aiModerationProvider";

export interface AiModerationSettings {
    /** Accounts with an instance staff role or staff right are never scanned. */
    exemptStaff: boolean;
    exemptBots: boolean;
    /** Owners of the server the message is in. Off by default: owners aren't staff of the instance. */
    exemptServerOwners: boolean;
    exemptUserIds: string[];
    /** Member usernames, display names and nicknames found in a message are replaced by [name] before the classifier sees it. */
    maskMemberNames: boolean;
    /** Words staff decided are fine (names, game terms, in-jokes). Hidden from the classifier like member names. */
    safeTerms: string[];
    /** Flags below this confidence are dropped, unless the category has its own value in `categoryConfidence`. */
    minConfidence: number;
    categoryConfidence: Record<string, number>;
}

export const SAFE_TERM_LIMIT = 500;
export const EXEMPT_USER_LIMIT = 500;

/** Categories that always reach a human, whatever the confidence: they come from the pipeline, not from the model's judgement. */
export const ALWAYS_REVIEWED = ["unscanned_media", "provider_block"];

export const DEFAULT_AI_SETTINGS: AiModerationSettings = {
    exemptStaff: true,
    exemptBots: true,
    exemptServerOwners: false,
    exemptUserIds: [],
    maskMemberNames: true,
    safeTerms: [],
    minConfidence: 0.6,
    // Hate and harassment are where the model confuses names and slang with abuse, so they ask for more certainty.
    categoryConfidence: { hate: 0.8, harassment: 0.7, spam: 0.7, scam: 0.75, illegal_activity: 0.75 },
};

const ID = /^\d{1,20}$/;

function cleanList(value: unknown, limit: number, valid: (item: string) => boolean, map: (item: string) => string = (item) => item) {
    if (!Array.isArray(value)) return undefined;
    const seen = new Set<string>();
    for (const raw of value) {
        if (typeof raw !== "string") continue;
        const item = map(raw.trim());
        if (item && valid(item)) seen.add(item);
        if (seen.size >= limit) break;
    }
    return [...seen];
}

/** Settings from storage or from the admin API: anything missing or invalid falls back to the defaults. */
export function normalizeSettings(input: unknown, base: AiModerationSettings = DEFAULT_AI_SETTINGS): AiModerationSettings {
    const value = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
    const out: AiModerationSettings = { ...base, categoryConfidence: { ...base.categoryConfidence }, safeTerms: [...base.safeTerms], exemptUserIds: [...base.exemptUserIds] };
    for (const key of ["exemptStaff", "exemptBots", "exemptServerOwners", "maskMemberNames"] as const) if (typeof value[key] === "boolean") out[key] = value[key] as boolean;
    const ids = cleanList(value.exemptUserIds, EXEMPT_USER_LIMIT, (id) => ID.test(id));
    if (ids) out.exemptUserIds = ids;
    const terms = cleanList(value.safeTerms, SAFE_TERM_LIMIT, (term) => term.length >= 2 && term.length <= 64 && !/[\n\r]/.test(term), (term) => term.replace(/\s+/g, " "));
    if (terms) out.safeTerms = terms;
    if (typeof value.minConfidence === "number" && Number.isFinite(value.minConfidence)) out.minConfidence = Math.min(1, Math.max(0, value.minConfidence));
    if (value.categoryConfidence && typeof value.categoryConfidence === "object") {
        const next: Record<string, number> = {};
        for (const [category, confidence] of Object.entries(value.categoryConfidence as Record<string, unknown>))
            if (/^[a-z_]{2,40}$/.test(category) && !ALWAYS_REVIEWED.includes(category) && typeof confidence === "number" && Number.isFinite(confidence)) next[category] = Math.min(1, Math.max(0, confidence));
        out.categoryConfidence = next;
    }
    return out;
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Lower case text pieces of a message that could be a member's name: single words and neighbouring word pairs. */
export function nameCandidates(text: string, limit = 60): string[] {
    const words = (text.normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}_.\-]{2,}/gu) ?? []).map((word) => word.replace(/^[._-]+|[._-]+$/g, "")).filter((word) => word.length >= 2);
    const out = new Set<string>();
    for (let i = 0; i < words.length && out.size < limit; i++) {
        out.add(words[i]);
        if (i + 1 < words.length) out.add(`${words[i]} ${words[i + 1]}`);
    }
    return [...out].slice(0, limit);
}

export interface MaskResult {
    text: string;
    masked: string[];
}

/**
 * Replaces every whole-word occurrence of a name or safe term by "[name]", longest first. A name only matches as a
 * whole token, so "blackhu" is hidden but "blackhuman" isn't, and a name that is a short common word (under 3 letters)
 * is never masked.
 */
export function maskNames(text: string, names: readonly string[]): MaskResult {
    const unique = [...new Set(names.map((name) => name.trim()).filter((name) => Array.from(name).length >= 3))].sort((a, b) => b.length - a.length);
    const masked: string[] = [];
    let out = text;
    for (const name of unique) {
        const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(name).replace(/\\? /g, "\\s+")}(?![\\p{L}\\p{N}])`, "giu");
        if (!pattern.test(out)) continue;
        pattern.lastIndex = 0;
        out = out.replace(pattern, "[name]");
        masked.push(name);
    }
    return { text: out, masked };
}

/** Drops the categories that didn't reach their confidence threshold; a verdict with none left is clean. */
export function applyThresholds(verdict: ModerationVerdict, settings: AiModerationSettings): ModerationVerdict {
    if (!verdict.flagged) return verdict;
    const kept = verdict.categories.filter((category) => ALWAYS_REVIEWED.includes(category) || verdict.confidence >= (settings.categoryConfidence[category] ?? settings.minConfidence));
    if (kept.length === verdict.categories.length) return verdict;
    if (kept.length)
        return { ...verdict, categories: kept };
    return {
        ...verdict,
        flagged: false,
        categories: [],
        reason: `Below the confidence needed to flag it (${Math.round(verdict.confidence * 100)}%). ${verdict.reason}`.slice(0, 1000),
    };
}

export type ExemptionReason = "staff" | "bot" | "server_owner" | "allowed_user";

export interface ExemptionFacts {
    isStaff: boolean;
    isBot: boolean;
    isServerOwner: boolean;
    userId?: string | null;
}

export function exemptionReason(facts: ExemptionFacts, settings: AiModerationSettings): ExemptionReason | null {
    if (settings.exemptStaff && facts.isStaff) return "staff";
    if (settings.exemptBots && facts.isBot) return "bot";
    if (settings.exemptServerOwners && facts.isServerOwner) return "server_owner";
    if (facts.userId && settings.exemptUserIds.includes(String(facts.userId))) return "allowed_user";
    return null;
}
