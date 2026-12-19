import { PassThrough } from "node:stream";
import { describe, it, expect, vi } from "vitest";
import { deliverChatImages, storeChatImage } from "./chat-images.js";

const images = new Map<string, string>();
const exec = vi.fn();
vi.mock("./container-service.js", () => ({ getRuntime: () => ({ exec }) }));
vi.mock("./event-bus.js", () => ({ getRedisClient: () => images }));

const handle = { id: "1", name: "pod" };
function pod(result: string) {
  const stdin = new PassThrough();
  const stdout = new PassThrough();
  const chunks: Buffer[] = [];
  stdin.on("data", (chunk) => chunks.push(chunk));
  stdin.on("end", () => stdout.end(result));
  const close = vi.fn();
  exec.mockResolvedValueOnce({ stdin, stdout, stderr: new PassThrough(), close });
  return { chunks, close };
}
describe("agent chat image delivery", () => {
  it("only forwards references in the selected workspace, once, in binary chunks", async () => {
    const bytes = Buffer.alloc(675000, 255);
    const path = await storeChatImage("a", bytes.toString("base64"));
    const target = pod("READY\n");
    await deliverChatImages("b", handle, path);
    await deliverChatImages("a", handle, "/tmp/optio-chat-../other.jpg");
    expect(exec).not.toHaveBeenCalled();
    await deliverChatImages("a", handle, path + "\n" + path);
    expect(exec).toHaveBeenCalledTimes(1);
    expect(exec.mock.calls[0][1].at(-1)).toBe(path);
    expect(Buffer.concat(target.chunks).equals(bytes)).toBe(true);
    expect(target.close).toHaveBeenCalled();
  });
  it("requires the pod to acknowledge a complete write", async () => {
    const path = await storeChatImage(null, "AQID");
    const target = pod("");
    await expect(deliverChatImages(null, handle, path)).rejects.toThrow("Could not deliver");
    expect(target.close).toHaveBeenCalled();
  });
});
