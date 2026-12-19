"use client";

import { useRef, useState, type ClipboardEvent } from "react";
import { ImagePlus, X } from "lucide-react";
import { api } from "@/lib/api-client";

const MAX_IMAGES = 4;
const TYPES = ["image/png", "image/jpeg", "image/webp"];

// Re-encode pixels to discard metadata and fit both HTTP and daemon frame limits.
async function prepareImage(file: File) {
  if (!TYPES.includes(file.type) || file.size > 20 * 1024 * 1024)
    throw new Error("20 MB 以下の PNG・JPEG・WebP を選んでください。");
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("画像を読み込めませんでした。");
    let scale = Math.min(1, 2560 / Math.max(image.width, image.height));
    for (let i = 0; i < 6; i++) {
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg", 0.9).split(",")[1];
      if (data && data.length <= 900000) return data;
      scale *= 0.78;
    }
    throw new Error("画像のサイズを小さくしてください。");
  } finally {
    image.close();
  }
}

// Keep pixels in this draft only. Upload on submission to the selected destination.
export function useChatImages(disabled = false) {
  const picker = useRef<HTMLInputElement>(null);
  const [images, setImages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const processing = useRef(false);
  async function add(files: File[]) {
    if (disabled || processing.current || !files.length) return;
    if (images.length + files.length > MAX_IMAGES) {
      setError("画像は4枚まで添付できます。");
      return;
    }
    processing.current = true;
    setBusy(true);
    setError("");
    try {
      const added: string[] = [];
      for (const file of files) added.push(await prepareImage(file));
      setImages([...images, ...added]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "画像を読み込めませんでした。");
    } finally {
      processing.current = false;
      setBusy(false);
    }
  }
  function onPaste(e: ClipboardEvent) {
    const files = Array.from(e.clipboardData.files ?? []).filter((f) =>
      f.type.startsWith("image/"),
    );
    if (!files.length) return;
    e.preventDefault();
    void add(files);
  }
  function clear() {
    setImages([]);
    setError("");
  }
  async function attach(text: string, hostId?: string | null) {
    if (!images.length) return text;
    if (hostId === null || hostId === "") throw new Error("画像の送信先マシンを選択してください。");
    const paths: string[] = [];
    for (const data of images) {
      const { path } = await api.uploadChatImage(data, hostId);
      if (!path || /[\r\n\x1b]/.test(path)) throw new Error("画像を送信できませんでした。");
      paths.push(path);
    }
    return [text, "添付画像を確認してください。", ...paths].filter(Boolean).join("\n");
  }
  const controls = (
    <div className="flex flex-wrap items-center gap-2">
      <input
        type="file"
        hidden
        multiple
        ref={picker}
        accept={TYPES.join(",")}
        onChange={(e) => {
          void add(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      <button
        type="button"
        disabled={disabled || busy || images.length >= MAX_IMAGES}
        onClick={() => picker.current?.click()}
        title="画像を添付（貼り付けも可）"
        aria-label="画像を添付"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-text-muted hover:bg-bg-hover hover:text-primary disabled:opacity-40"
      >
        <ImagePlus className="size-4" />
      </button>
      {images.map((data, i) => (
        <button
          key={i}
          disabled={disabled || busy}
          type="button"
          onClick={() => {
            setImages(images.filter((_, j) => i !== j));
            setError("");
          }}
          aria-label={`画像${i + 1}を削除`}
          className="relative rounded-lg border border-border"
        >
          <span
            style={{ backgroundImage: `url(data:image/jpeg;base64,${data})` }}
            className="block h-12 w-16 rounded-lg bg-contain bg-center bg-no-repeat"
          />
          <X className="absolute -right-1 -top-1 rounded-full bg-bg-card text-text size-4" />
        </button>
      ))}
      {busy && (
        <span role="status" className="text-xs">
          画像を準備中…
        </span>
      )}
      {error && (
        <span role="alert" className="text-xs text-error">
          {error}
        </span>
      )}
    </div>
  );
  return { controls, onPaste, attach, clear, busy, hasImages: images.length > 0 };
}
