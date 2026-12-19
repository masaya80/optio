import { isChatJpeg } from "@optio/shared";
import { randomUUID } from "node:crypto";
import { mkdirSync, readdirSync, lstatSync, unlinkSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { chatImageDir } from "../config/paths.js";

const DAY = 24 * 60 * 60_000;
const MAX_FILES = 96; // At most 64.8 MB across pairings.

function sweep(dir: string): number {
  const root = lstatSync(dir);
  if (
    !root.isDirectory() ||
    (process.getuid && (root.uid !== process.getuid() || (root.mode & 0o077) !== 0))
  )
    throw new Error("Unsafe chat image directory");
  let count = 0;
  for (const file of readdirSync(dir)) {
    if (!/^[a-f0-9-]{36}\.jpg$/.test(file)) continue;
    const path = join(dir, file);
    const stat = lstatSync(path);
    if (stat.isFile() && stat.mtimeMs < Date.now() - DAY) unlinkSync(path);
    else count++;
  }
  return count;
}

export function pruneChatImages(): void {
  try {
    sweep(chatImageDir());
  } catch {
    /* No directory yet, or unavailable. Retry on next upload. */
  }
}

export function saveChatImage(data: string): string {
  // Validate at the filesystem boundary too. The deployment supplies no filename.
  if (!isChatJpeg(data)) throw new Error("Expected a JPEG");
  const bytes = Buffer.from(data, "base64");
  const dir = resolve(chatImageDir());
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (sweep(dir) >= MAX_FILES) throw new Error("Chat image storage full");
  const path = join(dir, randomUUID() + ".jpg");
  writeFileSync(path, bytes, { mode: 0o600, flag: "wx" });
  return path;
}
