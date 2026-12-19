import { codexQuestionReplyText } from "@optio/shared";
import { describe, expect, it } from "vitest";
import { splitSubmit } from "./terminal-input.js";

describe("splitSubmit", () => {
  it("separates a message from the Enter that submits it", () => {
    expect(splitSubmit("tell me a story\r")).toEqual(["tell me a story", "\r"]);
    expect(splitSubmit("ls\n")).toEqual(["ls", "\n"]);
    expect(splitSubmit("two\nlines\r\n")).toEqual(["two\nlines", "\r\n"]);
  });

  it("marks Codex answers as one atomic paste and submit", () => {
    const reply = codexQuestionReplyText(
      { id: "q", title: "続けますか？", options: [], answer: null },
      "はい",
    );
    expect(splitSubmit(reply + "\r")).toEqual(["\x1b[200~" + reply + "\x1b[201~\r"]);
    expect(splitSubmit(reply)).toEqual([reply]);
  });

  it("leaves a bare Enter and text without one alone", () => {
    expect(splitSubmit("\r")).toEqual(["\r"]);
    expect(splitSubmit("y")).toEqual(["y"]);
    expect(splitSubmit("")).toEqual([""]);
    expect(splitSubmit("\x1b[A")).toEqual(["\x1b[A"]);
  });
});
