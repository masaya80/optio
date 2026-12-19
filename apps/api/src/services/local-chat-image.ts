import type { LocalDaemonMessage } from "@optio/shared";
import { HostRequests } from "./local-host-requests.js";
import { hostCapabilities } from "./local-relay.js";

type ImageResult = Extract<LocalDaemonMessage, { type: "chat-image-result" }>;

export class ChatImageError extends Error {
  constructor(
    message: string,
    readonly status: 409 | 502 | 504,
  ) {
    super(message);
  }
}

const requests = new HostRequests<ImageResult>({
  timeoutMs: 15_000,
  timeoutError: () => new ChatImageError("Image transfer timed out", 504),
  offlineError: () => new ChatImageError("The machine is offline", 409),
});

export function deliverImageResult(hostId: string, msg: ImageResult): boolean {
  return requests.deliver(hostId, msg);
}

export async function sendChatImage(hostId: string, data: string): Promise<string> {
  const caps = await hostCapabilities(hostId);
  if (!caps) throw new ChatImageError("The machine is offline", 409);
  if (!caps.chatImages)
    throw new ChatImageError("Update Optio Local and enable local execution to attach images", 409);
  const { path, error } = await requests.ask(hostId, (requestId) => ({
    type: "chat-image",
    requestId,
    data,
  }));
  // Only a plain absolute image path can enter a chat prompt.
  if (
    error ||
    typeof path !== "string" ||
    path.length > 1024 ||
    !/^(?:\/|[A-Za-z]:[\\/])[\p{L}\p{M}\p{N} _.\\/-]+[\\/]chat-images[\\/][a-f0-9-]{36}\.jpg$/u.test(
      path,
    )
  ) {
    throw new ChatImageError("The machine could not save the image", 502);
  }
  return path;
}
