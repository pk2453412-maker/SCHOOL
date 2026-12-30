import { classifyImage, type ImageFacts } from "./image-support";

// Inspect dimensions before decoding. Only static PNG and baseline/progressive JPEG.
export function dimensions(bytes: ArrayBuffer, mime: string) {
  const v = new DataView(bytes);
  function check(w: number, h: number) {
    if (!w || !h || Math.max(w, h) > 8192 || w * h > 16_000_000) throw Error();
    return { w, h };
  }
  if (
    mime === "image/png" &&
    v.getUint32(0) === 0x89504e47 &&
    v.getUint32(4) === 0x0d0a1a0a &&
    v.getUint32(8) === 13 &&
    v.getUint32(12) === 0x49484452
  ) {
    for (let pos = 33; pos + 12 <= bytes.byteLength;) {
      const type = v.getUint32(pos + 4);
      if (type === 0x6163544c) throw Error(); // acTL
      if (type === 0x49444154) return check(v.getUint32(16), v.getUint32(20));
      pos += 12 + v.getUint32(pos);
    }
  }
  if (mime === "image/jpeg" && v.getUint16(0) === 0xffd8) {
    let pos = 2;
    while (pos < bytes.byteLength && v.getUint8(pos++) === 0xff) {
      while (v.getUint8(pos) === 0xff) pos++;
      const marker = v.getUint8(pos++);
      const length = v.getUint16(pos);
      if (length < 2 || pos + length > bytes.byteLength || marker === 0xda) break;
      if ([0xc0, 0xc1, 0xc2].includes(marker) && length >= 8)
        return check(v.getUint16(pos + 5), v.getUint16(pos + 3));
      pos += length;
    }
  }
  throw Error();
}

export async function previewScreenshot(
  file: File,
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
) {
  if (file.size > 5 * 1024 * 1024) throw Error();
  dimensions(await file.arrayBuffer(), file.type);
  signal.throwIfAborted();
  const bitmap = await createImageBitmap(file);
  try {
    signal.throwIfAborted();
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  } finally {
    bitmap.close();
  }
}

export function imageThumbnail(canvas: HTMLCanvasElement) {
  const thumb = document.createElement("canvas");
  const ratio = Math.min(1, 240 / Math.max(canvas.width, canvas.height));
  thumb.width = Math.max(1, Math.round(canvas.width * ratio));
  thumb.height = Math.max(1, Math.round(canvas.height * ratio));
  thumb.getContext("2d")!.drawImage(canvas, 0, 0, thumb.width, thumb.height);
  return thumb.toDataURL("image/jpeg", 0.84);
}

async function detectQr(canvas: HTMLCanvasElement, signal: AbortSignal): Promise<ImageFacts["qr"]> {
  if (!canvas.width || !canvas.height) return;
  try {
    const { QRCodeReader, BinaryBitmap, HybridBinarizer, RGBLuminanceSource, DecodeHintType } =
      await import("@zxing/library");
    signal.throwIfAborted();
    const { width, height } = canvas;
    const pixels = canvas.getContext("2d")!.getImageData(0, 0, width, height).data;
    const gray = new Uint8ClampedArray(width * height);
    for (let i = 0, j = 0; i < gray.length; i++, j += 4)
      gray[i] = (pixels[j]! + 2 * pixels[j + 1]! + pixels[j + 2]!) >> 2;
    const bitmap = new BinaryBitmap(
      new HybridBinarizer(new RGBLuminanceSource(gray, width, height)),
    );
    const reader = new QRCodeReader();
    let code;
    try {
      code = reader.decode(bitmap);
    } catch {
      // Exported QR images may have no surrounding scene for the finder to locate.
      code = reader.decode(bitmap, new Map([[DecodeHintType.PURE_BARCODE, true]]));
    }
    return /^upi:\/\//i.test(code.getText()) ? "upi" : "qr";
  } catch {
    signal.throwIfAborted();
    return;
  }
}

export async function scanScreenshot(
  canvas: HTMLCanvasElement,
  hindi: boolean,
  signal: AbortSignal,
): Promise<ImageFacts> {
  const qr = await detectQr(canvas, signal);
  signal.throwIfAborted();
  if (qr) {
    canvas.width = canvas.height = 0;
    return { qr, issues: [] };
  }
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(Error())), "image/png"),
  );
  canvas.width = canvas.height = 0;
  const png = await blob.arrayBuffer();
  signal.throwIfAborted();
  const worker = new Worker("/guide-ocr/scan.js");
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abort: () => void = () => {};
  try {
    return await new Promise<ImageFacts>((resolve, reject) => {
      abort = () => reject(Error());
      signal.addEventListener("abort", abort, { once: true });
      timer = setTimeout(abort, 45000);
      worker.onerror = worker.onmessageerror = () => reject(Error());
      worker.onmessage = ({ data }) =>
        typeof data === "string" ? resolve(classifyImage(data)) : reject(Error());
      worker.postMessage({ png, hindi }, [png]);
    });
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", abort);
    worker.terminate();
  }
}
