/* SPDX-License-Identifier: AGPL-3.0-only */
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const MAX_INPUT = 16 * 1024 * 1024;
const MAX_OUTPUT = 12 * 1024 * 1024;
const TIMEOUT_MS = 30_000;
const MAX_JOBS = 2;
const jobs = new Map<string, Promise<Buffer | null>>();
let running = 0;
const waiting: (() => void)[] = [];

const isWebm = (file: Buffer) => file.length > 4 && file[0] === 0x1a && file[1] === 0x45 && file[2] === 0xdf && file[3] === 0xa3;

async function slot<T>(task: () => Promise<T>) {
    if (running >= MAX_JOBS) await new Promise<void>((resolve) => waiting.push(resolve));
    running++;
    try {
        return await task();
    } finally {
        running--;
        waiting.shift()?.();
    }
}

function ffmpeg(input: string, width: number) {
    return new Promise<Buffer | null>((resolve) => {
        const child = spawn(
            process.env.FFMPEG_PATH || "ffmpeg",
            [
                "-loglevel",
                "error",
                "-format_whitelist",
                "matroska,webm",
                "-protocol_whitelist",
                "file,pipe",
                "-threads",
                "1",
                "-c:v",
                "libvpx-vp9",
                "-i",
                input,
                "-an",
                "-vf",
                `fps=20,scale='min(${width},iw)':-2:flags=lanczos`,
                "-c:v",
                "libwebp_anim",
                "-loop",
                "0",
                "-q:v",
                "75",
                "-pix_fmt",
                "yuva420p",
                "-f",
                "webp",
                "pipe:1",
            ],
            { stdio: ["ignore", "pipe", "ignore"] },
        );
        const chunks: Buffer[] = [];
        let bytes = 0;
        let stopped = false;
        const stop = () => {
            stopped = true;
            chunks.length = 0;
            child.kill("SIGKILL");
        };
        const timer = setTimeout(stop, TIMEOUT_MS);
        child.on("error", () => {
            clearTimeout(timer);
            resolve(null);
        });
        child.stdout.on("data", (chunk: Buffer) => {
            if (stopped) return;
            bytes += chunk.length;
            if (bytes > MAX_OUTPUT) return stop();
            chunks.push(chunk);
        });
        child.on("close", (code) => {
            clearTimeout(timer);
            resolve(!stopped && code === 0 && chunks.length ? Buffer.concat(chunks, bytes) : null);
        });
    });
}

export function webmToAnimatedWebp(webm: Buffer, key: string, width = 600): Promise<Buffer | null> {
    if (!isWebm(webm) || webm.length > MAX_INPUT) return Promise.resolve(null);
    const pending = jobs.get(key);
    if (pending) return pending;
    const job = slot(async () => {
        const file = path.join(tmpdir(), `nameplate-${randomBytes(8).toString("hex")}.webm`);
        try {
            await writeFile(file, webm);
            return await ffmpeg(file, width);
        } catch {
            return null;
        } finally {
            await rm(file, { force: true }).catch(() => undefined);
        }
    }).finally(() => jobs.delete(key));
    jobs.set(key, job);
    return job;
}

export { isWebm };
