import {
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  existsSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { saveChatImage, pruneChatImages } from "../local/chat-image.js";
import { chatImageDir } from "../config/paths.js";

it("bounds chat image storage and removes only expired uploads", () => {
  const root = mkdtempSync(join(tmpdir(), "optio-test-"));
  vi.stubEnv("XDG_CONFIG_HOME", root);
  try {
    const bytes = Buffer.from("ffd8ffc0000b080001000101011100ffda0008010100003f0001ffd9", "hex");
    const data = bytes.toString("base64");
    expect(() => saveChatImage("not an image")).toThrow();
    expect(() => saveChatImage(data + "A".repeat(900000))).toThrow();
    const first = saveChatImage(data);
    expect(readFileSync(first)).toEqual(bytes);
    if (process.getuid) expect(statSync(first).mode & 0o777).toBe(0o600);
    const other = join(chatImageDir(), "keep.jpg");
    writeFileSync(other, "keep");
    for (let i = 1; i < 96; i++) saveChatImage(data);
    expect(() => saveChatImage(data)).toThrow("full");
    for (const path of [first, other]) utimesSync(path, 0, 0);
    pruneChatImages();
    expect(existsSync(first)).toBe(false);
    expect(existsSync(other)).toBe(true);
    expect(saveChatImage(data)).not.toEqual(first);
  } finally {
    vi.unstubAllEnvs();
    rmSync(root, { recursive: true, force: true });
  }
});
