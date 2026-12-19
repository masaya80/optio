import { randomBytes } from "node:crypto";
import type { ContainerHandle } from "@optio/shared";
import { getRedisClient } from "./event-bus.js";
import { getRuntime } from "./container-service.js";

// A workspace-scoped, unguessable reference, not an HTTP download URL.
// Redis bridges the upload and a later start on a different API replica.
function imageKey(workspaceId: string | null, path: string) {
  return `optio:chat-image:${workspaceId ?? "local"}:${path}`;
}

export async function storeChatImage(workspaceId: string | null, data: string) {
  const path = `/tmp/optio-chat-${randomBytes(32).toString("hex")}.jpg`;
  await getRedisClient().set(imageKey(workspaceId, path), data, "EX", 3600);
  return path;
}

// Keep bytes out of argv, the worktree, the prompt and the environment.
// Read exactly the advertised length: a Kubernetes exec may not forward EOF.
// Rename over a stale entry rather than following a pre-existing symlink.
const WRITE_IMAGE = `
set -eu
umask 077
tmp=$(mktemp /tmp/.optio-chat.XXXXXXXX)
trap 'rm -f "$tmp"' EXIT
head -c "$1" > "$tmp"
test "$(wc -c < "$tmp")" -eq "$1"
mv -Tf "$tmp" "$2"
echo READY
`;

async function writeImage(handle: ContainerHandle, path: string, bytes: Buffer) {
  const session = await getRuntime().exec(
    handle,
    ["bash", "-c", WRITE_IMAGE, "chat-image", String(bytes.length), path],
    { tty: false },
  );
  try {
    await new Promise<void>((resolve, reject) => {
      const fail = () => reject(new Error("Could not deliver image to the agent"));
      const timer = setTimeout(fail, 30000);
      timer.unref();
      let tail = "";
      for (const stream of [session.stdin, session.stdout, session.stderr]) {
        stream.on("error", () => {
          clearTimeout(timer);
          fail();
        });
      }
      session.stderr.resume();
      session.stdout.on("data", (chunk) => {
        tail = (tail + chunk.toString()).slice(-64);
      });
      session.stdout.once("end", () => {
        clearTimeout(timer);
        if (tail.trimEnd().endsWith("READY")) resolve();
        else fail();
      });
      for (let i = 0; i < bytes.length; i += 16384)
        session.stdin.write(bytes.subarray(i, i + 16384));
      session.stdin.end();
    });
  } finally {
    session.close();
  }
}

export async function deliverChatImages(
  workspaceId: string | null,
  handle: ContainerHandle,
  text: string,
) {
  const paths = new Set(text.match(/\/tmp\/optio-chat-[0-9a-f]{64}\.jpg/g));
  if (paths.size > 12) throw new Error("Too many chat images");
  for (const path of paths) {
    const data = await getRedisClient().get(imageKey(workspaceId, path));
    // A resume can include an expired reference from the original task.
    // It must not prevent subsequent turns or overwrite an existing image.
    if (data) await writeImage(handle, path, Buffer.from(data, "base64"));
  }
}
