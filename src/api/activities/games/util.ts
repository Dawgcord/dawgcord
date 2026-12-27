/* SPDX-License-Identifier: AGPL-3.0-only */
import crypto from "node:crypto";
import { fail, Person } from "../rooms/engine";

export const randomInt = (max: number) => (max <= 1 ? 0 : crypto.randomInt(max));

export const shuffle = <T>(items: T[]) => {
    for (let i = items.length - 1; i > 0; i--) {
        const j = randomInt(i + 1);
        [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
};

export const pick = <T>(items: T[]) => items[randomInt(items.length)];

export const int = (value: unknown, min: number, max: number) => {
    if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) fail("invalid_action");
    return value as number;
};

export const oneOf = <T>(value: unknown, options: readonly T[]) => {
    if (!options.includes(value as T)) fail("invalid_action");
    return value as T;
};

export const str = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");

export const present = (people: Person[], userId: string | null | undefined) => !!userId && people.some((p) => p.id === userId);

export const hostOf = (people: Person[], host: string | null) => (present(people, host) ? host! : (people[0]?.id ?? null));

export const requireHost = (people: Person[], host: string | null, userId: string) => {
    if (hostOf(people, host) !== userId) fail("host_only");
};

export const requirePresent = (people: Person[], userId: string) => {
    if (!present(people, userId)) fail("not_in_activity");
};

export const normalize = (value: string) =>
    value
        .toLowerCase()
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/[^a-z0-9]+/g, " ")
        .trim();

export const editDistance = (a: string, b: string) => {
    if (Math.abs(a.length - b.length) > 2) return 3;
    const row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
        let previous = row[0];
        row[0] = i;
        for (let j = 1; j <= b.length; j++) {
            const current = row[j];
            row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
            previous = current;
        }
    }
    return row[b.length];
};

export interface Stroke {
    c: string;
    s: number;
    p: number[];
    f?: true;
    e?: true;
}

export const sanitizeStrokes = (raw: unknown, width: number, height: number, maxPoints: number): Stroke[] => {
    if (!Array.isArray(raw)) fail("invalid_drawing");
    const strokes: Stroke[] = [];
    let total = 0;
    for (const stroke of raw as unknown[]) {
        if (!stroke || typeof stroke !== "object") fail("invalid_drawing");
        const { c, s, p, f, e } = stroke as Record<string, unknown>;
        if (typeof c !== "string" || !/^#[0-9a-f]{6}$/i.test(c) || typeof s !== "number" || s < 1 || s > 80 || !Array.isArray(p) || p.length % 2 || !p.length)
            fail("invalid_drawing");
        total += (p as unknown[]).length / 2;
        if (total > maxPoints) fail("drawing_too_big");
        const points = (p as unknown[]).map((value, i) => {
            if (typeof value !== "number" || !Number.isFinite(value)) fail("invalid_drawing");
            return Math.round(Math.min(i % 2 ? height : width, Math.max(0, value as number)) * 10) / 10;
        });
        if (f === true && points.length !== 2) fail("invalid_drawing");
        const color = (c as string).toLowerCase();
        const size = Math.round(s as number);
        strokes.push(f === true ? { c: color, s: size, p: points, f: true } : e === true ? { c: color, s: size, p: points, e: true } : { c: color, s: size, p: points });
    }
    return strokes;
};
