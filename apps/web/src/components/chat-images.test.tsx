// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LocalChatComposer } from "./local/chat-composer";
import { useChatImages } from "./chat-images";
import { api } from "@/lib/api-client";
vi.mock("@/lib/api-client", () => ({
  api: { uploadChatImage: vi.fn(), sendLocalTerminalInput: vi.fn() },
}));
const file = new File(["test"], "screen.png", { type: "image/png" });
const paste = (field: HTMLElement, files: File[]) =>
  fireEvent.paste(field, { clipboardData: { files } });
beforeEach(() => {
  vi.stubGlobal(
    "createImageBitmap",
    vi.fn().mockResolvedValue({ width: 1200, height: 800, close: vi.fn() }),
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    fillRect: vi.fn(),
    drawImage: vi.fn(),
  } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/jpeg;base64,abc");
  vi.mocked(api.uploadChatImage).mockResolvedValue({ path: "/tmp/test.jpg" });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});
describe("chat images", () => {
  it("keeps the image and text on transfer failure, then sends the path to the right terminal", async () => {
    render(<LocalChatComposer terminalId="terminal" hostId="mac" working={false} />);
    const field = screen.getByRole("textbox");
    fireEvent.change(field, { target: { value: "見てください" } });
    expect(paste(field, [])).toBe(true);
    expect(paste(field, [file])).toBe(false);
    await screen.findByLabelText("画像1を削除");
    expect(api.uploadChatImage).not.toHaveBeenCalled();
    vi.mocked(api.uploadChatImage).mockRejectedValueOnce(new Error("offline"));
    fireEvent.keyDown(field, { key: "Enter" });
    await waitFor(() => expect(field.hasAttribute("disabled")).toBe(false));
    expect(api.sendLocalTerminalInput).not.toHaveBeenCalled();
    expect(screen.getByLabelText("画像1を削除")).toBeTruthy();
    fireEvent.keyDown(field, { key: "Enter" });
    await waitFor(() => expect(screen.queryByLabelText("画像1を削除")).toBeNull());
    expect(api.uploadChatImage).toHaveBeenCalledWith("abc", "mac");
    expect(api.sendLocalTerminalInput).toHaveBeenCalledWith(
      "terminal",
      "見てください\n添付画像を確認してください。\n/tmp/test.jpg\r",
    );
  });
  it("allows images alone and removes a selected file before submission", async () => {
    render(<LocalChatComposer terminalId="terminal" hostId="mac" working={false} />);
    const field = screen.getByRole("textbox");
    paste(field, [file, file]);
    fireEvent.click(await screen.findByLabelText("画像2を削除"));
    fireEvent.keyDown(field, { key: "Enter" });
    await waitFor(() => expect(api.sendLocalTerminalInput).toHaveBeenCalledTimes(1));
    expect(api.uploadChatImage).toHaveBeenCalledTimes(1);
  });
  it("blocks an oversized batch and stages a file for a pod only on submit", async () => {
    function Form() {
      const images = useChatImages();
      return (
        <div onPaste={images.onPaste}>
          {images.controls}
          <button onClick={() => void images.attach("")}>submit</button>
        </div>
      );
    }
    render(<Form />);
    const send = screen.getByText("submit");
    paste(send, Array(5).fill(file));
    expect(screen.getByRole("alert").textContent).toContain("4枚");
    paste(send, [file]);
    await screen.findByLabelText("画像1を削除");
    fireEvent.click(send);
    expect(api.uploadChatImage).toHaveBeenCalledWith("abc", undefined);
  });
});
