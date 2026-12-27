import type { EntityManager } from "typeorm";

/**
 * SQL helpers for the PostgreSQL database used by this application.
 * Keep query text parameterized at call sites; these functions do not
 * interpolate user-provided values into SQL.
 */
export const sqlReturning = (query: string): string => query;

export const sqlNow = (): string => "CURRENT_TIMESTAMP";

export const sqlLike = (column: string, parameter: string): string =>
    `${column} LIKE ${parameter}`;

/**
 * Serialize operations on a logical key until the current transaction ends.
 * PostgreSQL releases this advisory lock automatically on commit/rollback.
 */
export async function lockTransaction(manager: EntityManager, key: string): Promise<void> {
    await manager.query("SELECT pg_advisory_xact_lock(hashtext($1)::bigint)", [key]);
}

export const sqlJsonText = (column: string, key: string): string => `(${column}->>'${key}')`;
