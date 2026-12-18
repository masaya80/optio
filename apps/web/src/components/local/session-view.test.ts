import { describe, expect, it } from "vitest";
import { canShowChat, resolveSessionView } from "./session-view";

describe("resolveSessionView", () => {
  it("honors an explicit choice", () => {
    expect(resolveSessionView("screen", { isDead: true, hasTranscript: true, loaded: true })).toBe(
      "screen",
    );
    expect(
      resolveSessionView("transcript", { isDead: false, hasTranscript: false, loaded: false }),
    ).toBe("transcript");
    expect(
      resolveSessionView("screen", {
        isDead: false,
        hasTranscript: true,
        loaded: true,
        chatAvailable: true,
      }),
    ).toBe("screen");
  });

  it("shows the screen for a live session before anything is known", () => {
    expect(resolveSessionView(null, { isDead: false, hasTranscript: false, loaded: false })).toBe(
      "screen",
    );
  });

  it("waits for the transcript fetch on a finished session", () => {
    expect(resolveSessionView(null, { isDead: true, hasTranscript: false, loaded: false })).toBe(
      null,
    );
  });

  it("prefers the conversation of a finished session, falling back to the screen", () => {
    expect(resolveSessionView(null, { isDead: true, hasTranscript: true, loaded: true })).toBe(
      "transcript",
    );
    expect(resolveSessionView(null, { isDead: true, hasTranscript: false, loaded: true })).toBe(
      "screen",
    );
  });

  it("opens live conversations on Chat at any width", () => {
    expect(resolveSessionView(null, { isDead: false, hasTranscript: true, loaded: true })).toBe(
      "transcript",
    );
  });

  it("opens Chat before the first message for supported agents only", () => {
    for (const agent of ["codex", "claude-code", "gemini"]) {
      const chatAvailable = canShowChat(
        { state: "running", spec: { kind: "agent", agent } },
        false,
      );
      expect(
        resolveSessionView(null, {
          isDead: false,
          hasTranscript: false,
          loaded: false,
          chatAvailable,
        }),
      ).toBe(agent === "gemini" ? "screen" : "transcript");
    }
  });
});

describe("canShowChat", () => {
  const agent = (agentType: string, state = "running") => ({
    state,
    spec: { kind: "agent", agent: agentType },
  });

  it("offers Chat once there is a conversation", () => {
    expect(canShowChat({ state: "exited", spec: { kind: "shell" } }, true)).toBe(true);
  });

  it("offers Chat to a live Claude Code or Codex session before its first entry", () => {
    expect(canShowChat(agent("claude-code"), false)).toBe(true);
    expect(canShowChat(agent("codex", "launching"), false)).toBe(true);
  });

  it("doesn't offer Chat to shells, other agents, or a finished empty session", () => {
    expect(canShowChat({ state: "running", spec: { kind: "shell" } }, false)).toBe(false);
    expect(canShowChat(agent("gemini"), false)).toBe(false);
    expect(canShowChat(agent("claude-code", "exited"), false)).toBe(false);
    expect(canShowChat({ state: "running", spec: null }, false)).toBe(false);
  });
});
