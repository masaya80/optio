import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "../db/client.js";
import { localTerminals } from "../db/schema.js";
import { registerHost } from "./local-host-service.js";
import {
  createTerminal,
  getTerminal,
  handleTranscript,
  renameTerminal,
} from "./local-terminal-service.js";

describe("Local chat titles", () => {
  it.each(["auto", "explicit", "renamed"])(
    "keeps the first title for %s sessions",
    async (mode) => {
      const host = await registerHost({
        userId: null,
        workspaceId: null,
        hostname: "chat-" + mode,
        platform: "darwin",
        arch: "arm64",
        daemonVersion: "0.1.0",
        dirs: [{ path: "/example" }],
      });
      const t = await createTerminal({
        host,
        userId: null,
        workspaceId: null,
        dir: "/example",
        spec: { kind: "agent", agent: "codex" },
        title: "Terminal 1",
        autoTitle: mode !== "explicit",
      });
      await db.update(localTerminals).set({ state: "running" }).where(eq(localTerminals.id, t.id));
      if (mode === "renamed") await renameTerminal(t, "指定名");
      await handleTranscript(host.id, t.id, [
        { seq: 1, role: "assistant", kind: "text", text: "Hello" },
        { seq: 2, role: "user", kind: "text", text: "  CSV出力を追加\n詳細" },
      ]);
      await handleTranscript(host.id, t.id, [
        { seq: 3, role: "user", kind: "text", text: "次の依頼" },
      ]);
      expect((await getTerminal(t.id))?.title).toBe(
        mode === "auto" ? "CSV出力を追加" : mode === "renamed" ? "指定名" : "Terminal 1",
      );
    },
  );
});
