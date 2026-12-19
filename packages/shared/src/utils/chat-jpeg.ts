/** Check a browser JPEG envelope and frame dimensions without decompressing untrusted pixels. */
export function isChatJpeg(data: unknown): boolean {
  if (typeof data !== "string" || data.length > 900_000 || !data.startsWith("/9j/")) return false;
  let bytes: string;
  try {
    bytes = atob(data);
    if (btoa(bytes) !== data) return false;
  } catch {
    return false;
  }
  if (!bytes.endsWith("\xff\xd9")) return false;
  const word = (i: number) => bytes.charCodeAt(i) * 256 + bytes.charCodeAt(i + 1);
  let frame = false;
  for (let i = 2; i < bytes.length - 2;) {
    if (bytes.charCodeAt(i++) !== 255) return false;
    const marker = bytes.charCodeAt(i++);
    const length = word(i);
    if (length < 2 || i + length > bytes.length - 2) return false;
    if (marker === 0xc0 || marker === 0xc2) {
      if (frame || length < 11) return false;
      const height = word(i + 3);
      const width = word(i + 5);
      if (!height || !width || height * width > 32_000_000) return false;
      frame = true;
    }
    if (marker === 0xda) return frame && length >= 8 && i + length < bytes.length - 2;
    i += length;
  }
  return false;
}
